import { reducedMotion } from '../loop';

type Step = { buyer: 0 | 1; text: string; result?: boolean };

export function mountSeats(root: HTMLElement) {
  const find = <T extends Element>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const seats = [...root.querySelectorAll<HTMLElement>('[data-seat]')];
  const initial = seats.map((s) => s.dataset.state!);
  const lists = [...root.querySelectorAll<HTMLElement>('[data-steps]')];
  const race = find<HTMLButtonElement>('race');
  const naive = find<HTMLInputElement>('naive');
  const status = find<HTMLElement>('status');
  const count = { races: 0, refused: 0, double: 0 };
  let target = seats[0];
  let running = false;

  function want(seat: HTMLElement) {
    target = seat;
    seat.dataset.state = 'wanted';
  }

  function nextSeat() {
    let free = seats.find((s) => s.dataset.state === 'free');
    if (!free) {
      seats.forEach((s, i) => { s.dataset.state = initial[i] === 'wanted' ? 'free' : initial[i]; });
      free = seats.find((s) => s.dataset.state === 'free')!;
    }
    want(free);
  }

  const show = ({ buyer, text, result }: Step) => {
    const item = document.createElement('li');
    item.textContent = text;
    if (result) item.className = 'result';
    lists[buyer].append(item);
  };

  race.addEventListener('click', async () => {
    if (running) return;
    running = true;
    race.setAttribute('aria-disabled', 'true');
    if (target.dataset.state !== 'wanted') nextSeat();
    lists.forEach((l) => l.replaceChildren());
    const seat = target.dataset.seat!;
    const first = Math.random() < 0.5 ? 0 : 1;
    const second = first === 0 ? 1 : 0;
    const broken = naive.checked;

    const steps: Step[] = broken
      ? [
          { buyer: first, text: `Is ${seat} available? Yes.` },
          { buyer: second, text: `Is ${seat} available? Yes.` },
          { buyer: first, text: 'Mark it as held.' },
          { buyer: second, text: 'Mark it as held.' },
          { buyer: first, text: `Told they have ${seat}`, result: true },
          { buyer: second, text: `Told they have ${seat}`, result: true },
        ]
      : [
          { buyer: first, text: `Hold ${seat} if it's still available.` },
          { buyer: second, text: `Hold ${seat} if it's still available.` },
          { buyer: first, text: 'Database: 1 row changed.' },
          { buyer: second, text: 'Database: 0 rows changed.' },
          { buyer: first, text: `200 OK. ${seat} is theirs for ten minutes`, result: true },
          { buyer: second, text: '409 Conflict. Refused', result: true },
        ];

    for (const step of steps) {
      show(step);
      if (step.text.startsWith('Mark') || step.text.includes('1 row')) target.dataset.state = 'held';
      if (!reducedMotion.matches) await new Promise((done) => setTimeout(done, 420));
    }

    count.races++;
    if (broken) {
      count.double++;
      target.dataset.state = 'double';
      status.textContent = `Seat ${seat} was sold twice. Both checks passed before either write landed.`;
    } else {
      count.refused++;
      status.textContent = `Buyer ${first + 1} got seat ${seat}. Buyer ${second + 1}'s update found nothing left to change.`;
    }
    find('races').textContent = String(count.races);
    find('refused').textContent = String(count.refused);
    find('double').textContent = String(count.double);
    running = false;
    race.removeAttribute('aria-disabled');
  });

  want(seats.find((s) => s.dataset.state === 'free')!);
}
