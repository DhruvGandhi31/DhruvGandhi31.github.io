/** The timeline's line: a route that comes in from the edge of the screen and draws itself as you scroll.
 *  Entries never wait for it. Only the line and the dots change. */
const NS = 'http://www.w3.org/2000/svg';

export function mountRoute(root: HTMLElement) {
  const svg = root.querySelector<SVGSVGElement>('[data-line]')!;
  const dots = [...root.querySelectorAll<HTMLElement>('[data-dot]')];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const make = (name: string) => {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('class', name);
    svg.append(path);
    return path;
  };
  const bed = make('bed');
  const lanes = [make('l1'), make('l2'), make('l3')];
  let samples: { y: number; at: number }[] = [];
  let lengths: number[] = [];
  let stops: number[] = [];

  function build() {
    const box = root.getBoundingClientRect();
    const small = innerWidth < 640;
    const band = small ? 5 : 8;
    const points = dots.map((dot) => {
      const b = dot.getBoundingClientRect();
      return { x: b.x + b.width / 2 - box.x, y: b.y + b.height / 2 - box.y };
    });
    stops = points.map((p) => p.y);
    const edge = document.documentElement.clientWidth - box.x + 20;
    const top = small ? 26 : 34;
    const last = points[points.length - 1];

    const draw = (offset: number) => {
      const start = points[0];
      const R = 34;
      let d = `M${edge} ${top + offset}H${start.x + R + offset}A${R} ${R} 0 0 0 ${start.x + offset} ${top + R + offset}`;
      // Swap lanes with an S-bend halfway between two stops.
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        if (Math.abs(a.x - b.x) < 1) continue;
        const middle = b.y - 62;
        const h = 26;
        d += `V${middle - h}C${a.x + offset} ${middle} ${b.x + offset} ${middle} ${b.x + offset} ${middle + h}`;
      }
      return `${d}V${last.y}`;
    };
    lanes.forEach((path, i) => {
      path.setAttribute('d', draw((i - 1) * band));
      path.setAttribute('stroke-width', String(band + 0.5));
    });
    bed.setAttribute('d', draw(0));
    bed.setAttribute('stroke-width', String(band * 3));
    lengths = lanes.map((path) => path.getTotalLength());

    samples = [];
    for (let at = 0; at <= lengths[1]; at += 8) samples.push({ y: lanes[1].getPointAtLength(at).y, at });
    update();
  }

  function update() {
    const box = root.getBoundingClientRect();
    const end = stops[stops.length - 1];
    const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const head = still.matches || atBottom ? end + 1 : innerHeight * 0.72 - box.top;
    const reached = samples.findLast((s) => s.y <= head)?.at ?? 0;
    const share = head >= end ? 1 : reached / lengths[1];
    lanes.forEach((path, i) => path.setAttribute('stroke-dasharray', `${lengths[i] * share} ${lengths[i] + 1}`));
    dots.forEach((dot, i) => dot.toggleAttribute('data-lit', stops[i] <= head + 2));
  }

  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }, { passive: true });
  still.addEventListener('change', update);
  new ResizeObserver(build).observe(root);
  document.fonts?.ready.then(build);
}
