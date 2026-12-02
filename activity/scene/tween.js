// Every timed movement in the scene: run a function from 0 to 1 over some seconds.

const running = new Set();

// People who ask for less motion get every move as an instant change of state.
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const ease = {
  linear: (k) => k,
  out: (k) => 1 - (1 - k) ** 3,
  inOut: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2),
  gentle: (k) => k * k * (3 - 2 * k),
  // Overshoots a little past the end, then settles.
  back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
};

// Calls `update(k)` every frame as k eases from 0 to 1. Resolves when it gets there.
export function tween({ seconds, delay = 0, easing = ease.out, update }) {
  return new Promise((done) => running.add({ seconds: calm ? 0 : seconds, elapsed: calm ? 0 : -delay, easing, update, done }));
}

// The height of something thrown: one arc, then a small bounce where it lands.
export function hop(k, height) {
  if (k < 0.8) return Math.sin((k / 0.8) * Math.PI) * height;
  return Math.sin(((k - 0.8) / 0.2) * Math.PI) * height * 0.15;
}

export function wait(seconds) {
  return tween({ seconds, update: () => {} });
}

export function advanceTweens(dt) {
  for (const item of running) {
    item.elapsed += dt;
    if (item.elapsed < 0) continue;
    const k = item.seconds ? Math.min(1, item.elapsed / item.seconds) : 1;
    item.update(item.easing(k));
    if (k === 1) {
      running.delete(item);
      item.done();
    }
  }
}
