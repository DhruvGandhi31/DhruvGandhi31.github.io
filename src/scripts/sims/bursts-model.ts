/** The three algorithms from the Rate Limiter repo, following its Lua scripts (internal/store/scripts).
 *  The limit, the window and the two bursts are made up. */
export const LIMIT = 10;
export const WINDOW = 60;
export const BURST = 10;
/** Two windows are shown, with the boundary in the middle. */
export const SPAN = WINDOW * 2;
/** Bursts any closer than this would be drawn on top of each other. */
export const GAP = 8;

type Limiter = () => (now: number) => boolean;

const fixed: Limiter = () => {
  const counts = new Map<number, number>();
  return (now) => {
    const bucket = Math.floor(now / WINDOW);
    const count = counts.get(bucket) ?? 0;
    if (count >= LIMIT) return false;
    counts.set(bucket, count + 1);
    return true;
  };
};

const sliding: Limiter = () => {
  let log: number[] = [];
  return (now) => {
    log = log.filter((t) => t >= now - WINDOW);
    if (log.length >= LIMIT) return false;
    log.push(now);
    return true;
  };
};

const bucket: Limiter = () => {
  let tokens = LIMIT;
  let last = 0;
  return (now) => {
    tokens = Math.min(LIMIT, tokens + ((now - last) * LIMIT) / WINDOW);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
};

export const algorithms = [
  { id: 'fixed', name: 'Fixed window', note: 'Counts to ten, then starts again when the minute turns over.', make: fixed },
  { id: 'sliding', name: 'Sliding window', note: 'Remembers when each request arrived, and looks back sixty seconds.', make: sliding },
  { id: 'bucket', name: 'Token bucket', note: 'Holds ten tokens and gets a new one every six seconds.', make: bucket },
];

export interface Outcome {
  id: string;
  /** How many of each burst got through. */
  through: [number, number];
  total: number;
}

export function run(first: number, second: number): Outcome[] {
  return algorithms.map(({ id, make }) => {
    const allow = make();
    const send = (at: number) => Array.from({ length: BURST }, () => allow(at)).filter(Boolean).length;
    const through: [number, number] = [send(first), send(second)];
    return { id, through, total: through[0] + through[1] };
  });
}

export function explain(first: number, second: number): string {
  const [fixedWindow, , tokens] = run(first, second);
  const gap = second - first;
  if (gap > WINDOW) return `The bursts are ${gap} seconds apart. That’s more than a minute, so letting all 20 through is fair.`;
  if (fixedWindow.total > LIMIT) return `Found it. The fixed window let ${fixedWindow.total} requests through in ${gap} seconds, because the minute turned over between the bursts. The limit is ${LIMIT} a minute.`;
  const refilled = tokens.through[1];
  return `Both bursts land in the same minute, so the fixed window ${fixedWindow.through[1] ? 'lets some of' : 'refuses'} the second one. The token bucket has refilled enough for ${refilled} more.`;
}

/** Moves the other burst out of the way when one is dragged into it. */
export function spread(first: number, second: number, moved: 'first' | 'second'): [number, number] {
  if (second - first >= GAP) return [first, second];
  if (moved === 'first') {
    const f = Math.min(first, SPAN - GAP);
    return [f, f + GAP];
  }
  const s = Math.max(second, GAP);
  return [s - GAP, s];
}
