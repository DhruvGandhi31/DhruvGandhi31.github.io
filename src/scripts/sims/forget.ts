import { reducedMotion } from '../loop';
import { gaps, runs, signed, x, y } from './forget-model';

const STEP = 620; // ms per stage

export function mountForget(root: HTMLElement) {
  const find = <T extends Element>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const line = find<SVGPolylineElement>('line');
  const past = find<SVGGElement>('past');
  const head = find<HTMLElement>('head');
  const start = find<HTMLButtonElement>('start');
  const status = find<HTMLElement>('status');
  const labels = [...root.querySelectorAll<HTMLElement>('[data-stage]')];
  let frame = 0;

  const chosen = () => root.querySelector<HTMLInputElement>('input:checked')!.value;

  /** Draws the run as far as `at`, where 0 is the first stage and 6 is the last. */
  function show(points: number[], at: number) {
    const i = Math.min(Math.floor(at), points.length - 1);
    const next = points[Math.min(i + 1, points.length - 1)];
    const gap = points[i] + (next - points[i]) * (at - i);
    const drawn = points.slice(0, i + 1).map((g, n) => `${x(n)},${y(g)}`);
    line.setAttribute('points', [...drawn, `${x(at)},${y(gap)}`].join(' '));
    head.style.left = `${x(at)}%`;
    head.style.top = `${y(gap)}%`;
    head.firstElementChild!.textContent = signed(points[i]);
    labels.forEach((label, n) => label.toggleAttribute('data-now', n === i));
  }

  function reset() {
    cancelAnimationFrame(frame);
    show(gaps(runs[chosen()]), 0);
    status.textContent = 'The computer has asked to leave. Make the model forget it.';
  }

  function finish(id: string) {
    const points = gaps(runs[id]);
    show(points, points.length - 1);
    status.textContent = runs[id].summary;
    find(`score="${id}"`).textContent = signed(points[points.length - 1]);
    if (past.querySelector(`[data-run="${id}"]`)) return;
    const copy = line.cloneNode() as SVGPolylineElement;
    copy.removeAttribute('data-line');
    copy.setAttribute('class', 'past');
    copy.dataset.run = id;
    past.append(copy);
  }

  start.addEventListener('click', () => {
    reset();
    const id = chosen();
    const points = gaps(runs[id]);
    if (reducedMotion.matches) return finish(id);
    const began = performance.now();
    let told = false;
    const step = (now: number) => {
      const at = Math.max(0, (now - began) / STEP);
      if (at >= points.length - 1) return finish(id);
      show(points, at);
      if (at >= 1 && !told) {
        told = true;
        status.textContent = `Right after forgetting, it’s ${Math.abs(points[1])} points worse at airplanes than a model that never met the computer. Now the clean-up.`;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  });
  root.querySelectorAll('input').forEach((input) => input.addEventListener('change', reset));
  reset();
}
