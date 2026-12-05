export const DURATION = 15;
export const WIDTH = 1600;
export const HEIGHT = 900;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export function timeline(seconds) {
  const t = ((seconds % DURATION) + DURATION) % DURATION;
  return {
    t,
    scene: Math.min(2, Math.floor(t / 5)),
    local: t % 5,
    travel: t * 112,
  };
}
export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
