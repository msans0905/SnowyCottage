import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { ROSTER } from '../src/game/characters.ts';
import { createPlayer } from '../src/game/physics.ts';
import { CARD_H, CARD_W, cardAt, cardUnder, moveChoice, moveToFree } from '../src/screen/select.ts';

test('there is one racer for each reference picture, named after the file', (t) => {
  let files: string[];
  try { files = readdirSync(new URL('../References/Character reference/', import.meta.url)); } catch { return t.skip('pictures are not in this copy'); }
  const names = files.filter((f) => /\.(png|jpe?g)$/i.test(f)).map((f) => f.replace(/\.[^.]+$/, '')).filter((n) => !n.endsWith('Buddy'));   // Sienna comes with Jonathan and cannot be chosen
  assert.deepEqual(ROSTER.filter((n) => n !== 'Dev').sort(), names.sort());   // DEV
});

test('every card fits on the smallest screen and can be clicked', () => {
  for (const [w, h] of [[380, 236], [800, 360]]) ROSTER.forEach((_, i) => {
    const c = cardAt(i, w, h);
    assert.ok(c.x >= 0 && c.x + CARD_W <= w && c.y >= 0 && c.y + CARD_H <= h);
    assert.equal(cardUnder(c.x + CARD_W / 2, c.y + CARD_H / 2, w, h), i);
  });
  assert.equal(cardUnder(0, 0, 380, 236), -1);
});

test('the choice wraps round, and up and down always change row', () => {
  assert.equal(moveChoice(0, 'left'), ROSTER.length - 1);
  ROSTER.forEach((_, i) => {
    assert.equal(moveChoice(moveChoice(i, 'left'), 'right'), i);
    assert.notEqual(moveChoice(i, 'up'), i);
    assert.equal(cardAt(moveChoice(i, 'down'), 380, 236).y === cardAt(i, 380, 236).y, false);
  });
});

test('with one racer left free, every direction finds it, and with none the choice stays', () => {
  ROSTER.forEach((_, me) => ROSTER.forEach((_, free) => {
    if (me === free) return;
    for (const dir of ['left', 'right', 'up', 'down'] as const) {
      assert.equal(moveToFree(me, dir, ROSTER.filter((_, i) => i !== free)), free);
      assert.equal(moveToFree(me, dir, ROSTER), me);
    }
  }));
});

test('a racer keeps the chosen character', () => assert.equal(createPlayer('Seb').character, 'Seb'));

test('every racer is in the rules', () => {
  const rules = readFileSync(new URL('../Rules and lore.md', import.meta.url), 'utf8');
  for (const name of ROSTER) if (name !== 'Dev') assert.ok(rules.includes(`### ${name}\n`), name);
});
