export const LIMITS = { minX: -24, maxX: 24, minZ: 1.8, maxZ: 4.7 };
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function makePlayer() {
  return {
    x: -21,
    z: 3.2,
    y: 0,
    vy: 0,
    direction: 1,
    distance: 0,
    moving: false,
  };
}
export function advancePlayer(p, axis, jump, dt) {
  dt = clamp(dt, 0, 0.05);
  const length = Math.hypot(axis.x, axis.z),
    normal = Math.max(1, length),
    speed = 3.45;
  const oldX = p.x,
    oldZ = p.z;
  p.x = clamp(p.x + (axis.x / normal) * speed * dt, LIMITS.minX, LIMITS.maxX);
  p.z = clamp(p.z + (axis.z / normal) * speed * dt, LIMITS.minZ, LIMITS.maxZ);
  const travel = Math.hypot(p.x - oldX, p.z - oldZ);
  p.distance += travel;
  p.moving = travel > 0.0001;
  if (axis.x) p.direction = Math.sign(axis.x);
  if (jump && p.y === 0) p.vy = 4.7;
  p.vy -= 13.8 * dt;
  p.y = Math.max(0, p.y + p.vy * dt);
  if (p.y === 0) p.vy = 0;
  return p;
}
export function demoPlayer(t) {
  const cycle = t % 30,
    forward = cycle < 15,
    u = (cycle % 15) / 15;
  return {
    x: forward ? -21 + 42 * u : 21 - 42 * u,
    z: 3.2,
    y: 0,
    vy: 0,
    direction: forward ? 1 : -1,
    distance: t * 2.8,
    moving: true,
  };
}
export function strideFrame(p) {
  return p.moving ? [1, 0, 2, 0][Math.floor(p.distance * 3) % 4] : 0;
}
