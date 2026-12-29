/** A small Raft: elections, log replication and catch-up, with the timings of the real project.
 *  Kept free of the DOM so the rules can be checked on their own. Times are simulated milliseconds. */
export type Role = 'follower' | 'candidate' | 'leader';
export interface Entry { term: number; value: number | null } // null is the empty entry a new leader writes
export interface Server {
  id: number; role: Role; term: number; votedFor: number | null; log: Entry[]; commit: number;
  timeout: number; waited: number; votes: Set<number>; match: number[]; cut: boolean;
}
type Body =
  | { kind: 'ask-vote'; lastIndex: number; lastTerm: number }
  | { kind: 'vote'; granted: boolean }
  | { kind: 'append'; log: Entry[]; commit: number }
  | { kind: 'stored'; length: number; ok: boolean };
export type Message = Body & { from: number; to: number; term: number; age: number };

const HEARTBEAT = 50;
export const LATENCY = 22;
const MAJORITY = 2;

export class Cluster {
  servers: Server[];
  messages: Message[] = [];
  onEvent: (text: string) => void = () => {};
  private next = 1;
  private random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
    this.servers = [0, 1, 2].map((id) => ({
      id, role: 'follower', term: 1, votedFor: 0, log: [{ term: 1, value: null }], commit: 1,
      timeout: this.pickTimeout(), waited: 0, votes: new Set<number>(), match: [1, 1, 1], cut: false,
    }));
    this.servers[0].role = 'leader';
  }

  private pickTimeout() { return 300 + this.random() * 300; }

  /** The leader a client would find: one that can still reach a majority. */
  get leader(): Server | undefined {
    return this.servers.filter((s) => s.role === 'leader' && !s.cut).sort((a, b) => b.term - a.term)[0];
  }

  toggleCut(id: number): boolean {
    const server = this.servers[id];
    server.cut = !server.cut;
    this.messages = this.messages.filter((m) => m.from !== id && m.to !== id);
    return server.cut;
  }

  /** Returns the value written, or null if there's no leader to take it. */
  write(): number | null {
    const leader = this.leader;
    if (!leader) return null;
    const value = this.next++;
    leader.log.push({ term: leader.term, value });
    leader.match[leader.id] = leader.log.length;
    this.replicate(leader);
    return value;
  }

  tick(dt: number) {
    for (const m of this.messages) m.age += dt;
    const arrived = this.messages.filter((m) => m.age >= LATENCY);
    this.messages = this.messages.filter((m) => m.age < LATENCY);
    arrived.forEach((m) => this.receive(this.servers[m.to], m));

    for (const s of this.servers) {
      s.waited += dt;
      if (s.role === 'leader') {
        if (s.waited >= HEARTBEAT) this.replicate(s);
      } else if (s.waited >= s.timeout) this.stand(s);
    }
  }

  private send(from: Server, to: number, body: Body) {
    if (from.cut || this.servers[to].cut) return;
    this.messages.push({ ...body, from: from.id, to, term: from.term, age: 0 });
  }

  private others(s: Server) { return this.servers.filter((o) => o.id !== s.id); }

  private stand(s: Server) {
    s.role = 'candidate';
    s.term++;
    s.votedFor = s.id;
    s.votes = new Set([s.id]);
    s.waited = 0;
    s.timeout = this.pickTimeout();
    if (!s.cut) this.onEvent(`Server ${s.id + 1} hasn't heard from a leader, so it asks for votes in term ${s.term}.`);
    const lastTerm = s.log.at(-1)?.term ?? 0;
    this.others(s).forEach((o) => this.send(s, o.id, { kind: 'ask-vote', lastIndex: s.log.length, lastTerm }));
  }

  private lead(s: Server) {
    s.role = 'leader';
    s.log.push({ term: s.term, value: null });
    s.match = [0, 0, 0];
    s.match[s.id] = s.log.length;
    this.onEvent(`Server ${s.id + 1} is the leader for term ${s.term}, with ${s.votes.size} of 3 votes.`);
    this.replicate(s);
  }

  private replicate(s: Server) {
    s.waited = 0;
    this.others(s).forEach((o) => this.send(s, o.id, { kind: 'append', log: s.log.slice(), commit: s.commit }));
  }

  private receive(s: Server, m: Message) {
    if (m.term > s.term) {
      if (s.role === 'leader') this.onEvent(`Server ${s.id + 1} sees a newer term, steps down and catches up.`);
      if (s.role === 'leader') s.waited = 0;
      s.term = m.term;
      s.role = 'follower';
      s.votedFor = null;
    }
    if (m.kind === 'ask-vote') {
      const lastTerm = s.log.at(-1)?.term ?? 0;
      const upToDate = m.lastTerm > lastTerm || (m.lastTerm === lastTerm && m.lastIndex >= s.log.length);
      const granted = m.term === s.term && upToDate && (s.votedFor === null || s.votedFor === m.from);
      if (granted) { s.votedFor = m.from; s.waited = 0; }
      this.send(s, m.from, { kind: 'vote', granted });
    } else if (m.kind === 'vote') {
      if (s.role !== 'candidate' || m.term !== s.term || !m.granted) return;
      s.votes.add(m.from);
      if (s.votes.size >= MAJORITY) this.lead(s);
    } else if (m.kind === 'append') {
      const current = m.term === s.term;
      if (current) {
        s.role = 'follower';
        s.waited = 0;
        // The real thing sends only what's missing. The result is the same. An older message
        // from the same leader is never allowed to shorten the log.
        const stale = m.log.length < s.log.length && s.log[m.log.length - 1]?.term === m.log.at(-1)?.term && s.log.at(-1)?.term === m.term;
        if (!stale) s.log = m.log.slice();
        s.commit = Math.max(s.commit, Math.min(m.commit, s.log.length));
      }
      this.send(s, m.from, { kind: 'stored', length: m.log.length, ok: current });
    } else if (s.role === 'leader' && m.term === s.term && m.ok) {
      s.match[m.from] = Math.max(s.match[m.from], m.length);
      const reached = s.match.slice().sort((a, b) => b - a)[MAJORITY - 1];
      // A leader only commits entries from its own term directly. Older ones come along underneath.
      if (reached > s.commit && s.log[reached - 1].term === s.term) {
        const fresh = s.log.slice(s.commit, reached).filter((e) => e.value !== null);
        s.commit = reached;
        if (fresh.length) this.onEvent(`Write ${fresh.at(-1)!.value} is saved on a majority, so it counts.`);
      }
    }
  }
}
