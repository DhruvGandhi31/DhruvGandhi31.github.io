import { createLoop, reducedMotion } from '../loop';
import { Baseline } from './anomaly';

const NS = 'http://www.w3.org/2000/svg';
const MAX = 8;
const CYCLE = 2200; // ms between batches. The real agent sends every 5 seconds.
const TRAVEL = 900;
const BURST = 300;

interface Host { id: number; connections: number; clock: number; group: SVGGElement; path: SVGPathElement; batch: SVGRectElement; receipt: SVGCircleElement; baseline: Baseline; burst: number; alarm: number }

function make<K extends keyof SVGElementTagNameMap>(tag: K, className: string): SVGElementTagNameMap[K] {
  const element = document.createElementNS(NS, tag);
  element.setAttribute('class', className);
  return element;
}
const set = (el: Element, attributes: Record<string, string | number>) => Object.entries(attributes).forEach(([k, v]) => el.setAttribute(k, String(v)));

export function mountStreams(root: HTMLElement) {
  const find = <T extends Element>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const canvas = find<SVGSVGElement>('canvas');
  const line = find<SVGSVGElement>('chart').querySelector('polyline')!;
  const status = find<HTMLElement>('status');
  const add = find<HTMLButtonElement>('add');
  const remove = find<HTMLButtonElement>('remove');
  const pause = find<HTMLButtonElement>('pause');
  const spike = find<HTMLButtonElement>('spike');
  const collector = make('circle', 'collector');
  const collectorName = make('text', 'collector-name');
  collectorName.textContent = 'Collector';
  canvas.replaceChildren(collector, collectorName);

  let hosts: Host[] = [];
  let created = 0;
  let anomalies = 0;
  let batches = 0;
  let records = 0;
  let recent = 0;
  let sample = 0;
  const history: number[] = Array(24).fill(0);

  function place() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width) return;
    canvas.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const r = Math.min(58, width * 0.13);
    const cx = width - r - 4;
    const cy = height / 2;
    set(collector, { cx, cy, r });
    set(collectorName, { x: cx, y: cy + 5 });
    const thick = 16;
    hosts.forEach((host, i) => {
      const y = hosts.length === 1 ? cy : 20 + ((height - 40) * i) / (hosts.length - 1);
      const end = cy + (i - (hosts.length - 1) / 2) * Math.min(thick, (r * 1.6) / hosts.length);
      const start = 82;
      const mid = start + (cx - start) * 0.55;
      set(host.path, { d: `M${start} ${y}H${start + 14}C${mid} ${y} ${mid - 20} ${end} ${cx - r} ${end}H${cx}`, 'stroke-width': Math.min(thick, (height / hosts.length) * 0.5) });
      const [box, name] = host.group.children;
      set(box, { x: 0, y: y - 13, width: 14, height: 26, rx: 4 });
      set(name, { x: 21, y: y + 5 });
      host.path.classList.toggle('odd', i % 2 === 1);
    });
  }

  function addHost() {
    const id = ++created;
    const group = make('g', '');
    const name = make('text', 'host-name');
    name.textContent = `host-${id}`;
    group.append(make('rect', 'host'), name);
    const host: Host = { id, connections: 95 + Math.floor(Math.random() * 20), clock: 0, baseline: new Baseline(), burst: 0, alarm: 0, group, path: make('path', 'stream'), batch: make('rect', 'batch'), receipt: make('circle', 'receipt') };
    // As if it had been reporting for a while, so the detector already knows what's normal.
    for (let i = 0; i < 20; i++) host.baseline.observe(sizeOf(host));
    set(host.batch, { width: 22, height: 12, rx: 3, visibility: 'hidden' });
    set(host.receipt, { r: 5, visibility: 'hidden' });
    canvas.insertBefore(host.path, collector);
    canvas.insertBefore(host.batch, collector);
    canvas.insertBefore(host.receipt, collector);
    canvas.append(group);
    hosts.push(host);
    place();
    if (reducedMotion.matches) hosts.forEach(receive);
    render();
  }

  const sizeOf = (host: Host) => host.connections + host.burst + Math.floor(Math.random() * 5) - 2;

  function receive(host: Host) {
    const size = sizeOf(host);
    const { baseline, kind } = host.baseline.observe(size);
    if (kind) {
      anomalies++;
      host.alarm = 3000;
      host.path.classList.add('alarm');
      status.textContent = `Spike from host-${host.id}: ${size} connections, expected about ${Math.round(baseline)}. The real collector would raise an alert.`;
    }
    host.burst = 0;
    batches++;
    records += size;
    recent += size;
  }

  function render() {
    find('agents').textContent = String(hosts.length);
    find('anomalies').textContent = String(anomalies);
    find('batches').textContent = String(batches);
    find('records').textContent = records.toLocaleString('en-AU');
    add.disabled = hosts.length >= MAX;
    remove.disabled = hosts.length <= 1;
  }

  const loop = createLoop(root, (dt) => {
    for (const host of hosts) {
      const before = host.clock;
      host.clock += dt;
      const length = host.path.getTotalLength();
      const going = host.clock < TRAVEL;
      const returning = host.clock >= TRAVEL && host.clock < TRAVEL * 1.7;
      if (before < TRAVEL && !going) { receive(host); render(); }
      host.batch.setAttribute('visibility', going ? 'visible' : 'hidden');
      host.receipt.setAttribute('visibility', returning ? 'visible' : 'hidden');
      if (going) {
        const p = host.path.getPointAtLength((length * host.clock) / TRAVEL);
        set(host.batch, { x: p.x - 11, y: p.y - 6 });
      } else if (returning) {
        const p = host.path.getPointAtLength(length * (1 - (host.clock - TRAVEL) / (TRAVEL * 0.7)));
        set(host.receipt, { cx: p.x, cy: p.y });
      }
      if (host.alarm > 0 && (host.alarm -= dt) <= 0) host.path.classList.remove('alarm');
      if (host.clock > CYCLE) host.clock = 0;
    }
    sample += dt;
    if (sample > 550) {
      // Smoothed over the last few samples, like a Prometheus rate.
      const rate = (recent / sample) * 1000;
      history.push(history[history.length - 1] * 0.72 + rate * 0.28);
      history.shift();
      recent = 0;
      sample = 0;
      const top = Math.max(200, ...history) * 1.1;
      line.setAttribute('points', history.map((v, i) => `${(i / (history.length - 1)) * 240},${68 - (v / top) * 64}`).join(' '));
    }
  });

  add.addEventListener('click', () => {
    addHost();
    status.textContent = `host-${created} opened a stream. ${hosts.length} hosts are reporting to the same collector.`;
  });
  remove.addEventListener('click', () => {
    const host = hosts.pop()!;
    [host.group, host.path, host.batch, host.receipt].forEach((el) => el.remove());
    place();
    render();
    status.textContent = `host-${host.id} closed its stream, so "active agents" drops to ${hosts.length}.`;
  });
  spike.addEventListener('click', () => {
    const host = hosts[Math.floor(Math.random() * hosts.length)];
    host.burst = BURST;
    status.textContent = `host-${host.id} just opened ${BURST} connections. Its next batch will show them.`;
    if (reducedMotion.matches) { receive(host); render(); }
  });
  pause.hidden = reducedMotion.matches;
  pause.addEventListener('click', () => { pause.textContent = loop.toggle() ? 'Play' : 'Pause'; });

  for (let i = 0; i < 3; i++) {
    addHost();
    hosts[i].clock = i * 500; // so they don't all report at once
  }
  new ResizeObserver(place).observe(canvas);
}
