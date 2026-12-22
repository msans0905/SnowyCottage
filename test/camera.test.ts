import assert from 'node:assert/strict';
import { test } from 'node:test';
import { followY, restingY } from '../src/camera.ts';
import { PLATFORMS, groundAt } from '../src/level.ts';

const settle = (feet: number, x: number, h: number) => {
  let y = restingY(groundAt(x), x, h);
  for (let i = 0; i < 300; i++) y = followY(y, feet, x, h);
  return y;
};

test('a double jump from the ground does not move the camera', () => {
  for (let x = 200; x < 8200; x += 50) for (const h of [236, 360]) {
    assert.ok(Math.abs(settle(groundAt(x) - 90, x, h) - restingY(groundAt(x), x, h)) < 0.01, `x=${x}`);
  }
});

test('standing on any platform keeps the player on screen and lifts the view only a little', () => {
  for (const f of PLATFORMS) for (const h of [236, 360]) {
    const x = f.x + f.w / 2, y = settle(f.y, x, h);
    assert.ok(f.y - y >= 40 && f.y - y <= h, `${f.kind} at x=${f.x}`);
    assert.ok(restingY(groundAt(x), x, h) - y <= 60, `${f.kind} at x=${f.x} lifts too far`);
  }
});

test('the ground under the player stays in view', () => {
  for (let x = 200; x < 8200; x += 10) assert.ok(groundAt(x) - restingY(groundAt(x), x, 236) < 236 - 20, `x=${x}`);
});
