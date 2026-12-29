/** An animation loop that only runs while its element is on screen, the tab is visible,
 *  the visitor hasn't paused it, and reduced motion is off. */
export interface Loop {
  toggle(): boolean;
  readonly paused: boolean;
}

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export function createLoop(element: Element, tick: (dt: number, now: number) => void): Loop {
  let frame = 0;
  let last = 0;
  let onScreen = false;
  let paused = false;

  const step = (now: number) => {
    const dt = Math.min(now - last, 60);
    last = now;
    tick(dt, now);
    frame = requestAnimationFrame(step);
  };
  const update = () => {
    const shouldRun = onScreen && !document.hidden && !paused && !reducedMotion.matches;
    if (shouldRun && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    } else if (!shouldRun && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    update();
  }).observe(element);
  document.addEventListener('visibilitychange', update);
  reducedMotion.addEventListener('change', update);

  return {
    toggle() {
      paused = !paused;
      update();
      return paused;
    },
    get paused() {
      return paused;
    },
  };
}
