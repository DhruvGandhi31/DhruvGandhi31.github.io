import { reducedMotion } from '../loop';
import { MAX_CALLS, MAX_SECONDS, runJob, type Behaviour, type Frame } from './limits-model';

export function mountLimits(root: HTMLElement) {
  const find = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const cards = [...root.querySelectorAll<HTMLElement>('[data-step]')];
  const selects = [...root.querySelectorAll('select')];
  const edited = find<HTMLInputElement>('edited');
  const start = find<HTMLButtonElement>('run');
  let running = false;

  function show(frame: Frame) {
    cards.forEach((card, i) => {
      card.dataset.state = frame.states[i];
      card.querySelector('[data-name]')!.textContent = frame.states[i];
    });
    find('calls').textContent = `${frame.calls} of ${MAX_CALLS}`;
    find('seconds').textContent = `${frame.seconds} of ${MAX_SECONDS} s`;
    find('calls-bar').style.setProperty('--full', String(frame.calls / MAX_CALLS));
    find('seconds-bar').style.setProperty('--full', String(frame.seconds / MAX_SECONDS));
    find('result').textContent = frame.result ?? 'running';
    find('result').dataset.done = frame.result ?? '';
  }

  start.addEventListener('click', async () => {
    if (running) return;
    running = true;
    start.setAttribute('aria-disabled', 'true');
    find('status').textContent = 'The job is running.';
    const behaviours = selects.map((s) => s.value as Behaviour);
    let last: Frame | undefined;
    for (const frame of runJob(behaviours, edited.checked)) {
      last = frame;
      if (reducedMotion.matches) continue;
      show(frame);
      await new Promise((done) => setTimeout(done, 300));
    }
    show(last!);
    find('status').textContent = last!.text;
    running = false;
    start.removeAttribute('aria-disabled');
  });
}
