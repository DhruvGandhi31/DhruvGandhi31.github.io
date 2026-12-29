import { createLoop, reducedMotion } from './loop';
import { bandEnds, bandPath, flows, layout, linkBetween, links, nameOf, shortestPath, stations, type Flow, type Geometry } from './network';

const NS = 'http://www.w3.org/2000/svg';
const PACKET_SPEED = 0.13; // px per ms
const DRAW_TIME = 900;

interface Packet { element: SVGCircleElement; distance: number }
interface Band {
  flow: Flow;
  route: string[] | null;
  path: SVGPathElement;
  length: number;
  drawn: number; // 0 to 1 while the band grows from its source
  packets: Packet[];
  sinceLast: number;
  /** Where packets stop, once this band has been replaced because of a cut. */
  brokenAt: number;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number>): SVGElementTagNameMap[K] {
  const element = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

export function mountNetwork(stage: HTMLElement) {
  const find = <T extends Element>(selector: string) => stage.querySelector<T>(selector)!;
  const drawing = find<HTMLElement>('[data-drawing]');
  const canvas = find<SVGSVGElement>('[data-canvas]');
  const idleLayer = find<SVGGElement>('[data-idle]');
  const bandLayer = find<SVGGElement>('[data-bands]');
  const packetLayer = find<SVGGElement>('[data-packets]');
  const stationLayer = find<SVGGElement>('[data-stations]');
  const labelLayer = find<HTMLElement>('[data-labels]');
  const linkLayer = find<HTMLElement>('[data-links]');
  const status = find<HTMLElement>('[data-status]');
  const repair = find<HTMLButtonElement>('[data-repair]');
  const pause = find<HTMLButtonElement>('[data-pause]');

  const down = new Set<string>();
  let g: Geometry;
  let bands: Band[] = [];
  let leaving: Band[] = [];
  const idle = new Map<string, SVGPathElement>();
  const endDots = new Map(flows.map((flow) => [flow.id, [0, 1].map(() => svg('circle', { class: 'station end' }))]));
  const buttons = new Map<string, HTMLButtonElement>();

  for (const l of links) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `Link from ${nameOf(l.a)} to ${nameOf(l.b)}, cut`);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => toggle(l.id));
    linkLayer.append(button);
    buttons.set(l.id, button);
  }

  function makeBand(flow: Flow, route: string[] | null, drawn: number): Band {
    const path = svg('path', { class: `band band-${flow.id}`, d: route ? bandPath(route, flow.lane, g) : 'M0 0', 'stroke-width': g.band });
    if (!route) path.setAttribute('visibility', 'hidden');
    bandLayer.append(path);
    const ends = route ? bandEnds(route, flow.lane, g) : [g.at.get(flow.from)!, g.at.get(flow.to)!];
    endDots.get(flow.id)!.forEach((dot, i) => {
      dot.setAttribute('cx', String(ends[i].x));
      dot.setAttribute('cy', String(ends[i].y));
      dot.setAttribute('r', String(g.band * 0.85));
    });
    const length = route ? path.getTotalLength() : 0;
    const band: Band = { flow, route, path, length, drawn, packets: [], sinceLast: 0, brokenAt: Infinity };
    showDrawn(band);
    return band;
  }

  function showDrawn(band: Band) {
    if (band.drawn >= 1) band.path.removeAttribute('stroke-dasharray');
    else band.path.setAttribute('stroke-dasharray', `${band.length * band.drawn} ${band.length + 1}`);
  }

  function addPacket(band: Band, distance: number) {
    const element = svg('circle', { class: `packet-${band.flow.id}`, r: g.band * 0.3 });
    packetLayer.append(element);
    band.packets.push({ element, distance });
    place(band, band.packets[band.packets.length - 1]);
  }

  function place(band: Band, packet: Packet) {
    const p = band.path.getPointAtLength(packet.distance);
    packet.element.setAttribute('cx', String(p.x));
    packet.element.setAttribute('cy', String(p.y));
  }

  const spacing = () => g.band * 4.2;

  function fill(band: Band) {
    if (!band.route) return;
    for (let d = spacing() / 2; d < band.length; d += spacing()) addPacket(band, d);
  }

  function clear(band: Band) {
    band.path.remove();
    band.packets.forEach((p) => p.element.remove());
  }

  function draw() {
    const box = drawing.getBoundingClientRect();
    const overlay = getComputedStyle(drawing).position === 'absolute';
    const column = overlay ? find<HTMLElement>('.text').getBoundingClientRect().width + 60 : 0;
    g = layout(box.width, box.height, column);
    canvas.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);

    idleLayer.replaceChildren();
    stationLayer.replaceChildren();
    labelLayer.replaceChildren();
    for (const l of links) {
      const a = g.at.get(l.a)!;
      const b = g.at.get(l.b)!;
      const path = svg('path', { class: 'idle', d: `M${a.x} ${a.y}L${b.x} ${b.y}`, 'stroke-width': g.band * 0.6 });
      path.classList.toggle('cut', down.has(l.id));
      idleLayer.append(path);
      idle.set(l.id, path);

      const thick = Math.max(26, g.band * 3);
      const horizontal = a.y === b.y;
      const trim = g.band * 1.4;
      const button = buttons.get(l.id)!;
      Object.assign(button.style, {
        left: `${horizontal ? Math.min(a.x, b.x) + trim : a.x - thick / 2}px`,
        top: `${horizontal ? a.y - thick / 2 : Math.min(a.y, b.y) + trim}px`,
        width: `${horizontal ? Math.abs(a.x - b.x) - trim * 2 : thick}px`,
        height: `${horizontal ? thick : Math.abs(a.y - b.y) - trim * 2}px`,
      });
    }

    const ends = new Set(flows.flatMap((flow) => [flow.from, flow.to]));
    for (const s of stations) {
      const p = g.at.get(s.id)!;
      const end = ends.has(s.id);
      if (!end) stationLayer.append(svg('circle', { class: 'station', cx: p.x, cy: p.y, r: g.band * 0.62 }));
      if (g.compact && !end) continue;
      const label = document.createElement('span');
      label.textContent = s.name;
      labelLayer.append(label);
      const right = s.col >= 3;
      const x = g.compact
        ? Math.min(Math.max(p.x - label.offsetWidth / 2, 2), g.width - label.offsetWidth - 2)
        : s.col === 2 ? p.x - label.offsetWidth / 2
        : Math.min(Math.max(p.x + (right ? g.band * 1.1 : -label.offsetWidth - g.band * 1.1), 4), g.width - label.offsetWidth - 4);
      label.style.left = `${x}px`;
      label.style.top = `${p.y + g.band * (g.compact ? 1.6 : 1.3)}px`;
    }

    endDots.forEach((pair) => stationLayer.append(...pair));
    // Also clears the still picture that came with the page.
    bandLayer.replaceChildren();
    packetLayer.replaceChildren();
    leaving = [];
    bands = flows.map((flow) => {
      const band = makeBand(flow, shortestPath(flow.from, flow.to, down), 1);
      fill(band);
      return band;
    });
  }

  /** How far along a band the given link starts, found by walking to its nearer station. */
  function distanceTo(band: Band, linkId: string): number {
    const route = band.route!;
    const i = route.findIndex((id, n) => n + 1 < route.length && linkBetween(id, route[n + 1]).id === linkId);
    if (i < 0) return Infinity;
    const a = g.at.get(route[i])!;
    const b = g.at.get(route[i + 1])!;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    let best = 0;
    let closest = Infinity;
    for (let d = 0; d <= band.length; d += 6) {
      const p = band.path.getPointAtLength(d);
      const gap = Math.hypot(p.x - mid.x, p.y - mid.y);
      if (gap < closest) { closest = gap; best = d; }
    }
    return best;
  }

  function toggle(id: string) {
    const cutting = !down.has(id);
    if (cutting) down.add(id); else down.delete(id);
    buttons.get(id)!.setAttribute('aria-pressed', String(cutting));
    idle.get(id)!.classList.toggle('cut', cutting);
    const l = links.find((item) => item.id === id)!;
    reroute(`${nameOf(l.a)} to ${nameOf(l.b)} is ${cutting ? 'down' : 'back'}.`, cutting ? id : null);
  }

  function reroute(event: string, cut: string | null) {
    let moved = 0;
    let stranded = 0;
    bands = bands.map((band) => {
      const route = shortestPath(band.flow.from, band.flow.to, down);
      if (route?.join() === band.route?.join()) {
        if (!route) stranded++;
        return band;
      }
      if (route) moved++; else stranded++;
      if (reducedMotion.matches || loop.paused) {
        clear(band);
        const next = makeBand(band.flow, route, 1);
        fill(next);
        return next;
      }
      if (band.route) {
        band.brokenAt = cut ? distanceTo(band, cut) : 0;
        leaving.push(band);
      } else clear(band);
      return makeBand(band.flow, route, route ? 0 : 1);
    });
    const routes = (n: number) => `${n} ${n === 1 ? 'route' : 'routes'}`;
    const parts = [event];
    if (moved) parts.push(`${routes(moved)} moved to the next shortest path.`);
    if (stranded) parts.push(`${routes(stranded)} can't get through.`);
    if (!moved && !stranded) parts.push('No traffic was using it.');
    status.textContent = parts.join(' ');
    repair.hidden = down.size === 0;
  }

  const loop = createLoop(drawing, (dt) => {
    for (const band of bands) {
      if (!band.route) continue;
      if (band.drawn < 1) {
        band.drawn = Math.min(1, band.drawn + dt / DRAW_TIME);
        showDrawn(band);
      }
      band.sinceLast += dt * PACKET_SPEED;
      if (band.sinceLast >= spacing()) {
        band.sinceLast -= spacing();
        addPacket(band, 0);
      }
      advance(band, dt, band.drawn * band.length);
    }
    // Packets past the break finish their trip. The rest are lost, as they would be on a real link.
    leaving = leaving.filter((band) => {
      advance(band, dt, band.length, band.brokenAt);
      band.drawn -= dt / DRAW_TIME;
      band.path.style.opacity = String(Math.max(0, band.drawn));
      if (band.drawn > 0 || band.packets.length) return true;
      clear(band);
      return false;
    });
  });

  function advance(band: Band, dt: number, end: number, stopAt = Infinity) {
    band.packets = band.packets.filter((packet) => {
      const before = packet.distance;
      packet.distance += dt * PACKET_SPEED;
      const lost = before <= stopAt && packet.distance > stopAt;
      if (packet.distance >= end || lost) {
        packet.element.remove();
        return false;
      }
      place(band, packet);
      return true;
    });
  }

  repair.addEventListener('click', () => {
    down.clear();
    buttons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
    idle.forEach((path) => path.classList.remove('cut'));
    reroute('All links are back.', null);
    pause.focus();
  });
  pause.addEventListener('click', () => {
    pause.textContent = loop.toggle() ? 'Play' : 'Pause';
  });
  if (reducedMotion.matches) pause.hidden = true;

  let width = 0;
  let height = 0;
  new ResizeObserver(() => {
    const box = drawing.getBoundingClientRect();
    if (Math.abs(box.width - width) < 1 && Math.abs(box.height - height) < 1) return;
    width = box.width;
    height = box.height;
    draw();
  }).observe(drawing);
  document.fonts?.ready.then(draw);
}
