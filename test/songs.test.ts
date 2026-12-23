import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SONGS } from '../src/audio/songs.ts';

test('there are three songs, each about a minute or more', () => {
  assert.equal(SONGS.length, 3);
  for (const s of SONGS) assert.ok(s.seconds > 60 && s.seconds < 100, `${s.name} ${s.seconds}`);
});

test('every note is in order, inside its song and can be heard', () => {
  for (const s of SONGS) s.notes.forEach((n, i) => {
    assert.ok(n.at >= (s.notes[i - 1]?.at ?? 0) && n.at < s.seconds, `${s.name} ${i}`);
    assert.ok(n.long > 0 && n.loud > 0 && n.loud <= 1.5 && Number.isInteger(n.pitch) && n.pitch >= 24 && n.pitch <= 108, `${s.name} ${JSON.stringify(n)}`);
  });
});

test('no song falls silent part way', () => {
  for (const s of SONGS) for (let i = 1; i < s.notes.length; i++) assert.ok(s.notes[i].at - s.notes[i - 1].at < 1, `${s.name} at ${s.notes[i].at}`);
});
