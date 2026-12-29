import { createLoop, reducedMotion } from '../loop';
import { Cluster, LATENCY } from './raft-engine';

const SLOWDOWN = 10;
const NS = 'http://www.w3.org/2000/svg';
const names = { leader: 'Leader', follower: 'Follower', candidate: 'Candidate' };
const pairs: [number, number][] = [[0, 1], [1, 2], [0, 2]];

export function mountRaft(root: HTMLElement) {
  const find = <T extends Element>(selector: string, from: Element = root) => from.querySelector<T>(selector)!;
  const cluster = new Cluster();
  const status = find<HTMLElement>('[data-status]');
  const wires = find<SVGSVGElement>('[data-wires]');
  const cards = [...root.querySelectorAll<HTMLElement>('[data-server]')].map((card) => ({
    card,
    disc: find<HTMLElement>('.disc', card),
    role: find<HTMLElement>('[data-role-name]', card),
    term: find<HTMLElement>('[data-term]', card),
    log: find<HTMLElement>('[data-log]', card),
    patience: find<SVGCircleElement>('[data-patience]', card),
    button: find<HTMLButtonElement>('[data-cut]', card),
    drawn: '',
  }));
  cluster.onEvent = (text) => { status.textContent = text; };

  const lines = pairs.map(() => wires.appendChild(document.createElementNS(NS, 'path')));
  const dots: SVGCircleElement[] = [];

  function measure() {
    const box = wires.getBoundingClientRect();
    const centres = cards.map(({ disc }) => {
      const b = disc.getBoundingClientRect();
      return { x: b.x + b.width / 2 - box.x, y: b.y + b.height / 2 - box.y, r: b.width / 2 };
    });
    pairs.forEach(([a, b], i) => {
      const p = centres[a];
      const q = centres[b];
      const lift = i === 2 ? p.r * 2 + 46 : 0; // servers 1 and 3 talk over the top of server 2
      lines[i].setAttribute('d', `M${p.x} ${p.y}C${p.x + (q.x - p.x) * 0.12} ${p.y - lift} ${q.x - (q.x - p.x) * 0.12} ${q.y - lift} ${q.x} ${q.y}`);
    });
  }

  function render() {
    cluster.servers.forEach((s, i) => {
      const c = cards[i];
      const key = [s.role, s.term, s.cut, s.commit, s.log.length, s.log.at(-1)?.term].join();
      if (key !== c.drawn) {
        c.drawn = key;
        c.card.dataset.role = s.role;
        c.card.toggleAttribute('data-cut-off', s.cut);
        c.role.textContent = names[s.role];
        c.term.textContent = String(s.term);
        const shown = s.log.slice(-10);
        const first = s.log.length - shown.length;
        c.log.replaceChildren(...shown.map((entry, n) => {
          const mark = document.createElement('i');
          mark.classList.toggle('saved', first + n < s.commit);
          mark.classList.toggle('empty', entry.value === null);
          return mark;
        }));
        c.log.setAttribute('aria-label', `${s.log.length} entries, ${s.commit} committed`);
        c.button.setAttribute('aria-pressed', String(s.cut));
        c.button.firstChild!.textContent = s.cut ? 'Reconnect' : 'Cut off';
      }
      const left = s.role === 'leader' ? 0 : Math.max(0, 100 * (1 - s.waited / s.timeout));
      c.patience.setAttribute('stroke-dasharray', `${left} 100`);
    });
    pairs.forEach(([a, b], i) => lines[i].classList.toggle('cut', cluster.servers[a].cut || cluster.servers[b].cut));

    while (dots.length < cluster.messages.length) dots.push(wires.appendChild(document.createElementNS(NS, 'circle')));
    dots.forEach((dot, i) => {
      const m = cluster.messages[i];
      dot.setAttribute('visibility', m ? 'visible' : 'hidden');
      if (!m) return;
      const n = pairs.findIndex(([a, b]) => (a === m.from && b === m.to) || (a === m.to && b === m.from));
      const progress = Math.min(1, m.age / LATENCY);
      const path = lines[n];
      const p = path.getPointAtLength(path.getTotalLength() * (pairs[n][0] === m.from ? progress : 1 - progress));
      const election = m.kind === 'vote' || m.kind === 'ask-vote';
      dot.setAttribute('class', election ? 'vote' : '');
      dot.setAttribute('r', election || (m.kind === 'append' && m.log.length > cluster.servers[m.to].log.length) ? '9' : '4.5');
      dot.setAttribute('cx', String(p.x));
      dot.setAttribute('cy', String(p.y));
    });
  }

  const loop = createLoop(root, (dt) => {
    cluster.tick(dt / SLOWDOWN);
    render();
  });

  /** With reduced motion there's no animation, so jump to how things turn out. */
  function settle() {
    if (!reducedMotion.matches) return;
    for (let t = 0; t < 1600; t += 2) cluster.tick(2);
    cluster.messages = [];
    render();
  }

  cards.forEach(({ button }, id) => button.addEventListener('click', () => {
    const wasLeader = cluster.leader?.id === id;
    const cut = cluster.toggleCut(id);
    const connected = cluster.servers.filter((s) => !s.cut).length;
    if (cut) {
      status.textContent = connected < 2
        ? 'Only one server can be reached. That isn\'t a majority, so nothing new can be saved.'
        : `Server ${id + 1} is cut off. ${wasLeader ? 'The others are waiting to hear from it.' : 'The other two still make a majority.'}`;
    } else status.textContent = `Server ${id + 1} is back, and learns what it missed.`;
    render();
    settle();
  }));

  find('[data-write]').addEventListener('click', () => {
    const value = cluster.write();
    status.textContent = value === null
      ? 'There\'s no leader right now, so the write has to wait. Try again in a moment.'
      : `Write ${value} went to server ${cluster.leader!.id + 1}, which is copying it to the others.`;
    render();
    settle();
  });
  const pause = find<HTMLButtonElement>('[data-pause]');
  pause.hidden = reducedMotion.matches;
  pause.addEventListener('click', () => { pause.textContent = loop.toggle() ? 'Play' : 'Pause'; });

  new ResizeObserver(() => { measure(); render(); }).observe(wires);
  document.fonts?.ready.then(measure);
}
