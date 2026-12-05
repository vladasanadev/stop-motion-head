import test from "node:test";
import assert from "node:assert/strict";
import {
  makePlayer,
  advancePlayer,
  demoPlayer,
  strideFrame,
  LIMITS,
} from "../web/atelier/movement.js";

test("diagonal movement has the same speed as straight movement", () => {
  const straight = makePlayer(),
    diagonal = makePlayer(),
    start = makePlayer();
  for (let i = 0; i < 10; i++) {
    advancePlayer(straight, { x: 1, z: 0 }, false, 1 / 60);
    advancePlayer(diagonal, { x: 1, z: 1 }, false, 1 / 60);
  }
  assert.ok(
    Math.abs(
      Math.hypot(diagonal.x - start.x, diagonal.z - start.z) -
        (straight.x - start.x),
    ) < 1e-9,
  );
});
test("every edge keeps the player on the course", () => {
  const p = makePlayer();
  for (let i = 0; i < 2000; i++)
    advancePlayer(p, { x: 1, z: 1 }, false, 1 / 60);
  assert.equal(p.x, LIMITS.maxX);
  assert.equal(p.z, LIMITS.maxZ);
  for (let i = 0; i < 2000; i++)
    advancePlayer(p, { x: -1, z: -1 }, false, 1 / 60);
  assert.equal(p.x, LIMITS.minX);
  assert.equal(p.z, LIMITS.minZ);
});
test("a jump is modest, cannot restart in the air and lands exactly on the path", () => {
  const p = makePlayer();
  advancePlayer(p, { x: 0, z: 0 }, true, 1 / 60);
  const before = p.vy;
  advancePlayer(p, { x: 0, z: 0 }, true, 1 / 60);
  assert.ok(p.vy < before);
  let peak = p.y;
  for (let i = 0; i < 120; i++) {
    advancePlayer(p, { x: 0, z: 0 }, false, 1 / 60);
    peak = Math.max(peak, p.y);
  }
  assert.ok(peak > 0.5 && peak < 0.85);
  assert.equal(p.y, 0);
  assert.equal(p.vy, 0);
});
test("stopping returns to idle and reversing changes facing direction", () => {
  const p = makePlayer();
  advancePlayer(p, { x: 1, z: 0 }, false, 0.05);
  assert.equal(p.direction, 1);
  advancePlayer(p, { x: -1, z: 0 }, false, 0.05);
  assert.equal(p.direction, -1);
  advancePlayer(p, { x: 0, z: 0 }, false, 0.05);
  assert.equal(p.moving, false);
  assert.equal(strideFrame(p), 0);
});
test("the deterministic demo remains on the course in both directions", () => {
  for (let i = 0; i <= 900; i++) {
    const t = i / 30,
      p = demoPlayer(t);
    assert.deepEqual(p, demoPlayer(t));
    assert.ok(p.x >= LIMITS.minX && p.x <= LIMITS.maxX);
    assert.ok(p.z >= LIMITS.minZ && p.z <= LIMITS.maxZ);
    assert.ok([0, 1, 2].includes(strideFrame(p)));
  }
  assert.equal(demoPlayer(5).direction, 1);
  assert.equal(demoPlayer(20).direction, -1);
});
