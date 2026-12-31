import { SPAN, explain, run, spread } from './bursts-model';

export function mountBursts(root: HTMLElement) {
  const inputs = ['first', 'second'].map((name) => root.querySelector<HTMLInputElement>(`[data-${name}]`)!);
  const status = root.querySelector<HTMLElement>('[data-status]')!;

  function update(moved: 'first' | 'second') {
    const at = spread(Number(inputs[0].value), Number(inputs[1].value), moved);
    inputs.forEach((input, i) => {
      input.value = String(at[i]);
      input.setAttribute('aria-valuetext', `${at[i]} seconds`);
      root.querySelector(`[data-at="${i}"]`)!.textContent = `${at[i]} s`;
      root.style.setProperty(`--t${i}`, String(at[i] / SPAN));
    });
    for (const { id, through, total } of run(...at)) {
      const lane = root.querySelector<HTMLElement>(`[data-lane="${id}"]`)!;
      lane.querySelector('[data-total]')!.textContent = String(total);
      through.forEach((n, burst) => {
        lane.querySelectorAll(`[data-burst="${burst}"] i`).forEach((dot, i) => dot.toggleAttribute('data-through', i < n));
      });
    }
    const text = explain(...at);
    root.toggleAttribute('data-found', text.startsWith('Found'));
    if (status.textContent !== text) status.textContent = text;
  }

  inputs.forEach((input, i) => input.addEventListener('input', () => update(i ? 'second' : 'first')));
  // A reload can keep the old slider positions.
  update('second');
}
