import test from "node:test";
import assert from "node:assert/strict";
import { timeline, random, smooth } from "../web/timeline.js";
test("the three five-second acts cover a 15-second loop", () => {
  for (const [t, scene, local] of [
    [0, 0, 0],
    [4.9, 0, 4.9],
    [5, 1, 0],
    [9.9, 1, 4.9],
    [10, 2, 0],
    [14.9, 2, 4.9],
    [15, 0, 0],
    [-1, 2, 4],
  ]) {
    const v = timeline(t);
    assert.equal(v.scene, scene);
    assert.ok(Math.abs(v.local - local) < 1e-10);
  }
});
test("procedural scenery is repeatable across export and playback", () => {
  const a = random(42),
    b = random(42),
    c = random(43);
  const aa = Array.from({ length: 50 }, a),
    bb = Array.from({ length: 50 }, b);
  assert.deepEqual(aa, bb);
  assert.notEqual(aa[0], c());
  assert.ok(aa.every((v) => v >= 0 && v < 1));
});
test("paper unfolding stays bounded outside its transition interval", () => {
  assert.equal(smooth(-3), 0);
  assert.equal(smooth(2), 1);
  assert.equal(smooth(0.5), 0.5);
});
