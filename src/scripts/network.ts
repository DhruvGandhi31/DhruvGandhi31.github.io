/** The network on Home: topology, shortest paths and geometry.
 *  Pure functions, so the page can draw the same picture at build time and in the browser. */

export interface Station { id: string; name: string; col: number; row: number }
export interface Link { id: string; a: string; b: string; cost: number }
export interface Flow { id: number; from: string; to: string; lane: number }
export interface Point { x: number; y: number }

// Every station is a real process or node from one of Dhruv's projects. The wiring is invented.
export const stations: Station[] = [
  { id: 'p101', name: 'probe 101', col: 0, row: 0 },
  { id: 'relay', name: 'relay 20', col: 1, row: 0 },
  { id: 'gateway', name: 'gateway', col: 2, row: 0 },
  { id: 'kv0', name: 'kvstore-0', col: 3, row: 0 },
  { id: 'ground', name: 'ground 30', col: 4, row: 0 },
  { id: 'agent', name: 'agent', col: 0, row: 1 },
  { id: 'collector', name: 'collector', col: 1, row: 1 },
  { id: 'kv1', name: 'kvstore-1', col: 3, row: 1 },
  { id: 'seats', name: 'seats-api', col: 4, row: 1 },
  { id: 'p102', name: 'probe 102', col: 0, row: 2 },
  { id: 'relay21', name: 'relay 21', col: 1, row: 2 },
  { id: 'events', name: 'events-api', col: 3, row: 2 },
  { id: 'prom', name: 'prometheus', col: 4, row: 2 },
  { id: 'kvctl', name: 'kvctl', col: 0, row: 3 },
  { id: 'launcher', name: 'launcher', col: 1, row: 3 },
  { id: 'postgres', name: 'postgres', col: 2, row: 3 },
  { id: 'kv2', name: 'kvstore-2', col: 3, row: 3 },
  { id: 'grafana', name: 'grafana', col: 4, row: 3 },
];

const link = (a: string, b: string, cost = 2): Link => ({ id: `${a}-${b}`, a, b, cost });
export const links: Link[] = [
  link('p101', 'relay'), link('relay', 'gateway'), link('gateway', 'kv0'), link('kv0', 'ground'),
  link('agent', 'collector'), link('kv1', 'seats'),
  link('p102', 'relay21'), link('events', 'prom'),
  link('kvctl', 'launcher'), link('launcher', 'postgres'), link('postgres', 'kv2'), link('kv2', 'grafana'),
  link('p101', 'agent', 3), link('agent', 'p102', 3), link('p102', 'kvctl', 3),
  link('relay', 'collector'), link('collector', 'relay21'), link('relay21', 'launcher'),
  link('kv0', 'kv1'), link('kv1', 'events'), link('events', 'kv2'),
  link('ground', 'seats', 3), link('seats', 'prom', 3), link('prom', 'grafana', 3),
];

// A band sits `lane` widths to the left of its direction of travel. With lanes 0, 1 and 2 no two
// bands ever land on the same strip, whichever way they run along a link.
export const flows: Flow[] = [
  { id: 1, from: 'agent', to: 'seats', lane: 0 },
  { id: 2, from: 'kvctl', to: 'ground', lane: 1 },
  { id: 3, from: 'p102', to: 'prom', lane: 2 },
];

/** Dijkstra. Returns station ids from source to destination, or null if there is no route. */
export function shortestPath(from: string, to: string, down: ReadonlySet<string>): string[] | null {
  const distance = new Map<string, number>([[from, 0]]);
  const previous = new Map<string, string>();
  const open = new Set([from]);
  while (open.size) {
    let here = '';
    for (const id of open) if (!here || distance.get(id)! < distance.get(here)!) here = id;
    if (here === to) break;
    open.delete(here);
    for (const { id, a, b, cost } of links) {
      if (down.has(id) || (a !== here && b !== here)) continue;
      const next = a === here ? b : a;
      const total = distance.get(here)! + cost;
      if (total < (distance.get(next) ?? Infinity)) {
        distance.set(next, total);
        previous.set(next, here);
        open.add(next);
      }
    }
  }
  if (!distance.has(to)) return null;
  const path = [to];
  while (path[0] !== from) path.unshift(previous.get(path[0])!);
  return path;
}

export const linkBetween = (a: string, b: string) =>
  links.find((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))!;

export interface Geometry {
  width: number;
  height: number;
  band: number;
  radius: number;
  compact: boolean;
  at: Map<string, Point>;
}

/** Places stations. `column` is the width kept clear for the text; 0 means the network has its own box. */
export function layout(width: number, height: number, column: number): Geometry {
  const compact = column === 0;
  const margin = (width - column) / 2;
  const cols = compact
    ? [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => f * width)
    : [margin * 0.22, margin * 0.72, width / 2, width - margin * 0.72, width - margin * 0.22];
  const top = compact ? 34 : 56;
  const bottom = compact ? height - 40 : height - 118;
  const rows = [0, 1, 2, 3].map((r) => top + ((bottom - top) * r) / 3);
  const at = new Map(stations.map((s) => [s.id, { x: cols[s.col], y: rows[s.row] }]));
  const gap = Math.min(cols[1] - cols[0], rows[1] - rows[0]);
  const band = compact ? Math.max(6, Math.min(9, gap / 9)) : Math.min(17, gap / 9);
  return { width, height, band, compact, at, radius: Math.min(gap / 2 - band * 2, 64) };
}

/** An SVG path along the stations, shifted left of travel by the flow's lane, with concentric corners. */
export function bandPath(route: string[], lane: number, g: Geometry): string {
  const raw = route.map((id) => g.at.get(id)!);
  const points = raw.filter((p, i) => {
    const before = raw[i - 1];
    const after = raw[i + 1];
    return !before || !after || !((before.x === p.x && p.x === after.x) || (before.y === p.y && p.y === after.y));
  });
  const dir = points.slice(1).map((p, i) => ({ x: Math.sign(p.x - points[i].x), y: Math.sign(p.y - points[i].y) }));
  const offset = lane * g.band;
  const left = (d: Point): Point => ({ x: d.y * offset, y: -d.x * offset });
  const f = (n: number) => Math.round(n * 10) / 10;

  let path = '';
  points.forEach((p, i) => {
    const before = dir[i - 1];
    const after = dir[i];
    if (!before || !after) {
      const n = left(before ?? after);
      path += `${i ? 'L' : 'M'}${f(p.x + n.x)} ${f(p.y + n.y)}`;
      return;
    }
    const a = left(before);
    const b = left(after);
    const corner = { x: p.x + a.x + b.x, y: p.y + a.y + b.y };
    const turnsLeft = before.x * after.y - before.y * after.x < 0;
    const r = Math.max(2, g.radius + (turnsLeft ? -offset : offset));
    path += `L${f(corner.x - before.x * r)} ${f(corner.y - before.y * r)}`;
    path += `A${f(r)} ${f(r)} 0 0 ${turnsLeft ? 0 : 1} ${f(corner.x + after.x * r)} ${f(corner.y + after.y * r)}`;
  });
  return path;
}

/** Where a band starts and stops, so its end stations can sit exactly on it. */
export function bandEnds(route: string[], lane: number, g: Geometry): [Point, Point] {
  const offset = lane * g.band;
  const shift = (from: Point, to: Point, at: Point) => ({
    x: at.x + Math.sign(to.y - from.y) * offset,
    y: at.y - Math.sign(to.x - from.x) * offset,
  });
  const p = route.map((id) => g.at.get(id)!);
  const n = p.length;
  return [shift(p[0], p[1], p[0]), shift(p[n - 2], p[n - 1], p[n - 1])];
}

export const nameOf = (id: string) => stations.find((s) => s.id === id)!.name;
