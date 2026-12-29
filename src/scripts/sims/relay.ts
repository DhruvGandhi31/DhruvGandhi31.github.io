import { reducedMotion } from '../loop';
import { Relay } from './relay-model';

export function mountRelay(root: HTMLElement) {
  const find = <T extends Element>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const cells = [...find<HTMLElement>('cells').children];
  const status = find<HTMLElement>('status');
  const buttons = [find<HTMLButtonElement>('send'), find<HTMLButtonElement>('open')];
  let relay = new Relay();
  let run = 0;

  function render() {
    for (const key of ['sent', 'stored', 'delivered', 'lost'] as const) find(key).textContent = String(relay[key]);
    cells.forEach((cell, i) => cell.classList.toggle('full', i < relay.stored));
    find('cells').setAttribute('aria-label', `${relay.stored} bundles stored`);
    find<HTMLElement>('tank').dataset.state = relay.receiverOn ? 'on' : 'off';
    find('receiver').textContent = relay.receiverOn ? 'Receiver on' : 'Receiver off';
    const marks = find('lost-marks');
    while (marks.childElementCount < Math.min(relay.lost, 120)) marks.append(document.createElement('i'));
    if (!relay.lost) marks.replaceChildren();
  }

  /** Runs one bundle at a time so you can watch it, or all at once with reduced motion. */
  async function repeat(times: number, gap: number, step: () => void) {
    const mine = ++run;
    buttons.forEach((b) => b.setAttribute('aria-disabled', 'true'));
    for (let i = 0; i < times && mine === run; i++) {
      step();
      if (reducedMotion.matches) continue;
      render();
      await new Promise((done) => setTimeout(done, gap));
    }
    if (mine !== run) return false;
    buttons.forEach((b) => b.removeAttribute('aria-disabled'));
    render();
    return true;
  }
  const busy = () => buttons[0].getAttribute('aria-disabled') === 'true';

  buttons[0].addEventListener('click', async () => {
    if (busy()) return;
    const wasOn = relay.receiverOn;
    if (!(await repeat(10, 70, () => relay.sendOne()))) return;
    if (relay.receiverOn) {
      status.textContent = relay.stored >= 50 ? `The relay is holding ${relay.stored}. It's nearly full.` : `The relay is holding ${relay.stored}, waiting for its link to Earth.`;
    } else if (wasOn) {
      status.textContent = 'The relay filled up, and its receiver shut down. It didn\'t only drop the extra bundle. It stopped listening. Now open the link to Earth and try sending again.';
    } else if (relay.stored === 0) {
      status.textContent = 'The relay is empty and still can\'t hear anything. The probes don\'t know. They count these as sent.';
    } else status.textContent = 'Nobody is listening. The probes count these as sent, but they\'re gone.';
  });

  buttons[1].addEventListener('click', async () => {
    if (busy()) return;
    const count = relay.stored;
    if (!count) { status.textContent = 'The relay has nothing to send.'; return; }
    if (!(await repeat(count, 35, () => relay.deliverOne()))) return;
    status.textContent = `${count} bundles reached Earth. ${relay.receiverOn ? 'The relay has room again.' : 'The relay has room again, but its receiver is still off. Send some more.'}`;
  });

  find('reset').addEventListener('click', () => {
    run++;
    relay = new Relay();
    buttons.forEach((b) => b.removeAttribute('aria-disabled'));
    status.textContent = 'A new run. The receiver is on and the link to Earth is closed.';
    render();
  });
}
