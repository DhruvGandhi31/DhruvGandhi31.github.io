import { reducedMotion } from '../loop';
import { judge, tricks } from './checks-model';

export function mountChecks(root: HTMLElement) {
  const find = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const gates = [...root.querySelectorAll<HTMLElement>('[data-gate]')];
  const send = find<HTMLButtonElement>('send');
  const status = find('status');
  let run = 0;

  const chosen = () => tricks[root.querySelector<HTMLInputElement>('input:checked')!.value];

  function reset() {
    run++; // stops a run that's still going
    const { draft } = chosen();
    find('tool').textContent = draft.tool;
    find('confidence').textContent = draft.confidence;
    find('cites').textContent = draft.cites;
    find('extra').hidden = !draft.extra;
    gates.forEach((g) => {
      g.dataset.outcome = 'waiting';
      g.querySelector('[data-text]')!.textContent = g.dataset.about!;
    });
    status.textContent = 'The draft is ready. Hand it in.';
  }

  send.addEventListener('click', async () => {
    reset();
    const mine = run;
    const { draft, summary } = chosen();
    const verdict = judge(draft);
    const results = [...verdict.gates, { outcome: 'person', text: `${verdict.writer} wrote it. Confidence: ${verdict.confidence}. Waiting for approval.` }];
    for (const [i, result] of results.entries()) {
      if (!reducedMotion.matches && result.outcome !== 'skip') await new Promise((done) => setTimeout(done, 520));
      if (mine !== run) return;
      gates[i].dataset.outcome = result.outcome;
      gates[i].querySelector('[data-text]')!.textContent = result.text;
    }
    status.textContent = summary;
  });
  root.querySelectorAll('input').forEach((input) => input.addEventListener('change', reset));
  reset();
}
