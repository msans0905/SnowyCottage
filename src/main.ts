import { rivalry } from './game/rivals.ts';   // RIVALS
import { ROSTER, type CharacterName } from './game/characters.ts';
import { MAP, MAPS, MAP_IDS, START, groundAt, type MapId } from './maps/level.ts';
import { DT, NO_INPUT, type Input } from './game/physics.ts';
import { Music } from './audio/music.ts';
import { PLOPPED, TALLIED, Scene } from './screen/scene.ts';
import { dogWeather } from './game/dog.ts';
import { ANNOUNCED, CLOSING, announcement, FINALE, newFinale, stepFinale, type Finale } from './game/finale.ts';
import { noTally, onFire, scoreRace, type Tally, type Wins } from './game/tally.ts';
import { Party } from './net/party.ts';
import { cardUnder, mapUnder, moveToFree, onBack, type Direction } from './screen/select.ts';
import { Speakers } from './audio/speakers.ts';
import { TIMES, WEATHERS, skyOf } from './game/weather.ts';
import { createWorld, stepWorld } from './game/world.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const status = document.querySelector<HTMLElement>('#status')!;
const out = canvas.getContext('2d', { alpha: false })!;

// ---- Input ---------------------------------------------------------------

const KEYS: Record<string, keyof Input> = {
  ArrowLeft: 'left', ArrowRight: 'right', KeyD: 'dash', ArrowDown: 'down', KeyS: 'down',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'punch', ShiftLeft: 'ult', ShiftRight: 'ult',
};
const CHOICE_KEYS: Record<string, Direction> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'up', KeyW: 'up',
};
const held = new Set<string>();
/** Pressed since the last step, so a tap shorter than one step still counts. */
const fresh = new Set<string>();
const hold = (code: string) => { held.add(code); fresh.add(code); };
const read = (): Input => {
  const input: Input = { ...NO_INPUT };
  for (const code of [...held, ...fresh]) input[KEYS[code]] = true;
  fresh.clear();
  return input;
};
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyH' && !e.repeat) boxes = !boxes;
  if (e.code === 'KeyN' && !e.repeat) speakers.toggle();
  if (e.code === 'KeyM') { if (!e.repeat) switchMusic(); return; }
  if (choosing) {
    const dir = CHOICE_KEYS[e.code];
    if (e.code === 'Escape' && picking === 'map') { if (!e.repeat) backToRacers(); }
    else if (dir) move(dir);
    else if (e.code === 'Space' || e.code === 'Enter') { if (!e.repeat) begin(); }
    else return;
    e.preventDefault();
    return;
  }
  if (party) partyKey(e);
  else if (e.code === 'KeyR') restart();
  else if (e.code === 'Escape' || (over > SKIP && !e.repeat && (e.code === 'Space' || e.code === 'Enter'))) { e.preventDefault(); openSelect(); return; }
  if (!KEYS[e.code]) return;
  e.preventDefault();
  // Ignoring repeats keeps the Space that picked a racer from also making them punch.
  if (!e.repeat) hold(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());

const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', touch);
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-key]')) {
  const code = b.dataset.key!;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); hold(code); });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(end, () => held.delete(code));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
canvas.addEventListener('pointerdown', (e) => {
  if (choosing) {
    const x = e.offsetX * canvas.width / canvas.clientWidth, y = e.offsetY * canvas.height / canvas.clientHeight;
    if (picking === 'map') {
      const at = MAP_IDS[mapUnder(x, y, scene.w, scene.h)];
      if (onBack(x, y)) backToRacers(); else if (at === map) begin(); else if (at) chooseMap(at);
      return;
    }
    const i = cardUnder(x, y, scene.w, scene.h);
    if (i < 0) return;
    if (ROSTER[i] === racer) begin(); else choose(i);
  } else if (party) { if (party.lobby?.host && party.lobby.phase === 'over' && over > SKIP) party.send({ t: 'lobby' }); }
  else if (over > SKIP) openSelect();
});

// ---- Music ---------------------------------------------------------------

const speakers = new Speakers();
const music = new Music(), musicButton = document.querySelector<HTMLButtonElement>('#music')!;
const showMusic = () => musicButton.setAttribute('aria-pressed', String(music.on));
function switchMusic() { music.toggle(); showMusic(); }
musicButton.addEventListener('pointerdown', (e) => e.preventDefault());   // keep the keys on the game
musicButton.addEventListener('click', switchMusic);
showMusic();

// ---- Game ----------------------------------------------------------------

const scene = new Scene();
let racer: CharacterName = ROSTER[0];
let world = createWorld([racer], false);
let boxes = false;
let choosing = true;
/** A racer first, then where to race. In a party only the host gets to the maps. */
let picking: 'racer' | 'map' = 'racer';
/** ?map=cuba starts with that one chosen. */
let map: MapId = MAP_IDS.find((id) => id === new URLSearchParams(location.search).get('map')) ?? 'cottage';
let racing: Party['race'] = null;
let started = false;
let time = 0;

// ---- Party ---------------------------------------------------------------
// Pages served by `npm run party` carry a version number. Without one, this is a solo game.

let endAsked = 0;
const party = document.body.dataset.party ? new Party(document.body.dataset.party, partyChanged) : null;

/** Steps since the race was over, and, playing alone, steps of the 3, 2, 1 before that. A party's host counts its own. */
let over = 0, closing = 0;
const ending = () => (party ? racing?.end ?? 0 : !choosing && !over && world.fighters[0].finished ? CLOSING - closing : 0);
/** The winner going into the cottage, then the scoreboard in front of it. */
let finale: Finale | null = null;
const BOARD = FINALE.result + FINALE.enter, SKIP = BOARD + PLOPPED + 30;
/** The tally while playing alone, for as long as the tab is open. A party's is kept by the host. */
const saved = (key: string): Wins => JSON.parse(sessionStorage.getItem(key) ?? '{}');
let solo: Tally = { wins: saved('wins'), streaks: saved('streaks'), losses: {} };   // nobody to lose to
const tally = (): Tally => (party ? party.lobby ?? noTally() : solo);

/** What follows a race, one step at a time. A party's host moves everyone on to choosing again. */
function afterRace() {
  const done = !choosing && (party ? !!racing && party.lobby?.phase === 'over' : world.fighters[0].finished);
  if (!done) { over = 0; return; }
  if (!party && closing < CLOSING) { closing++; return; }
  over++;
  if (over === 1 && !party) {
    solo = scoreRace(solo, [{ racer, won: world.fighters[0].place === 1 }]);   // only the bots can beat you here
    for (const key of ['wins', 'streaks'] as const) sessionStorage.setItem(key, JSON.stringify(solo[key]));
  }
  if (over === FINALE.result) {
    finale = newFinale(world, tally().losses);
    scene.me = 0; scene.look = MAP.finale; scene.snap(finale.world); speakers.reset();
    document.body.classList.add('finale');
  }
  if (!finale) return;
  const { winners, open } = finale;
  if (over > FINALE.result) stepFinale(finale);
  if (finale.open !== open) speakers.play('race/door');
  if (finale.age === ANNOUNCED && dogWeather(finale.world.sky)) speakers.play('race/woof');
  if (finale.age === ANNOUNCED && winners.length) status.textContent = announcement(finale).join(' ');
  if (over === BOARD + TALLIED) speakers.play(winners.some((n) => onFire(tally().streaks[n as CharacterName])) ? 'race/streak' : 'race/tally');
  if (over === BOARD + PLOPPED) {
    const last = finale.world.fighters.filter((f) => f.losses).map((f) => f.character);
    if (last.length) { speakers.play('race/plop'); status.textContent = `${last.join(' and ')} came last.`; }
  }
  if (!party && over > BOARD + FINALE.board) openSelect();
}

/** The lobby changed, or a race began or ended. */
function partyChanged() {
  if (!party) return;
  const { lobby, race } = party;
  if (race) {
    if (!choosing && race === racing) return;
    racing = race; choosing = false; picking = 'racer'; endAsked = 0;
    held.clear(); fresh.clear();
    scene.me = race.me; world = race.view();
    show();
    status.textContent = 'The race is starting.';
  } else {
    choosing = true; racing = null;
    if (lobby) { racer = lobby.me; map = lobby.map; }
    if (!lobby?.host || lobby.phase !== 'lobby' || lobby.ready.length < lobby.racers.length) picking = 'racer';
    // everyone who has joined waits in the street, you at the front
    scene.me = 0;
    world = createWorld([racer, ...(lobby?.racers ?? []).filter((r) => r !== racer)], false, 1, tally(), undefined, map);
    show();
    status.textContent = notes().join('. ');
  }
  document.body.classList.toggle('choosing', choosing);
}

function partyKey(e: KeyboardEvent) {
  const l = party!.lobby;
  if (!l?.host || e.repeat) return;
  if (l.phase === 'over' && (over > SKIP && (e.code === 'Space' || e.code === 'Enter') || e.code === 'Escape')) party!.send({ t: 'lobby' });
  else if (e.code === 'Escape') {
    // twice, so one slip does not end everybody's race
    if (performance.now() - endAsked < 3000) party!.send({ t: 'lobby' }); else endAsked = performance.now();
  }
}

/** What the player should do next. */
function notes(): string[] {
  const skip = touch ? 'Tap to choose your next BSTL member' : 'Space to choose your next BSTL member';
  if (picking === 'map') return [touch ? 'Tap a map, tap it again to start' : 'Arrows to choose, Space to start, Esc to go back'];
  if (!party) return over ? (over > SKIP ? [skip] : []) : [touch ? 'Tap a racer, tap again to go on' : 'Arrows to choose, Space to go on'];
  const l = party.lobby;
  if (!l) return [party.trouble];
  if (over) return over > SKIP && l.host ? [skip] : [];
  if (!choosing) return ['Waiting for the others'];
  if (l.phase !== 'lobby') return ['A race is on, you are in the next one'];
  const slow = l.racers.filter((r) => !l.ready.includes(r)), n = l.racers.length;
  const next = slow.includes(l.me) ? (touch ? `Tap ${l.me} again to lock in` : `Arrows to choose, Space to lock in ${l.me}`)
    : slow.length ? `Waiting for ${slow.length > 3 ? `${slow.length} more` : slow.join(', ')} to lock in`
    : l.host ? `Everyone is ready, ${touch ? 'tap your racer' : 'Space'} to choose a map` : 'Everyone is ready, waiting for the host';
  return [...(l.host ? [`Friends open ${l.address}`] : []), `${n - slow.length} of ${n} ready. ${next}`];
}

/** Racers this player cannot pick. */
const taken = (): CharacterName[] => [...(party?.lobby?.racers ?? []), ...(party && !party.lobby?.host ? ['Dev' as const] : [])];   // DEV

function move(dir: Direction) {
  if (picking === 'map') { chooseMap(MAP_IDS[(MAP_IDS.indexOf(map) + (dir === 'left' || dir === 'up' ? MAP_IDS.length - 1 : 1)) % MAP_IDS.length]); return; }
  const i = ROSTER.indexOf(racer), to = moveToFree(i, dir, taken());
  if (to !== i) choose(to);
}

// ---- Solo ----------------------------------------------------------------

/** Cut to the world as it is now. */
function show() {
  over = closing = 0; finale = null; scene.look = null; document.body.classList.remove('finale');
  scene.snap(world); speakers.reset();
}

function choose(i: number) {
  speakers.play('menu/move');
  if (party) { party.pick(ROSTER[i]); return; }
  racer = ROSTER[i];
  Object.assign(world.fighters[scene.me], { character: racer, streak: solo.streaks[racer] ?? 0 });
  status.textContent = `${racer} selected.`;
}

/** Everyone here, waiting where the race will start. */
function wait() {
  world = createWorld([racer, ...(party?.lobby?.racers ?? []).filter((r) => r !== racer)], false, 1, tally(), undefined, map);
  scene.me = 0;
  show();
}

function openMaps() {
  picking = 'map';
  speakers.play('menu/ready');
  wait();
  status.textContent = `Choose a map. ${MAPS[map].name} selected.`;
}

function chooseMap(to: MapId) {
  speakers.play('menu/move');
  map = to;
  if (party) party.send({ t: 'map', map });
  wait();
  status.textContent = `${MAPS[map].name} selected.`;
}

function backToRacers() {
  picking = 'racer';
  speakers.play('menu/move');
}

function openSelect() {
  choosing = true; picking = 'racer';
  document.body.classList.add('choosing');
  held.clear(); fresh.clear();
  wait();
  status.textContent = `Choose BSTL member. ${racer} selected.`;
}

function begin() {
  if (party) {
    const l = party.lobby;
    if (!l) return;
    // first to lock in, then, for the host, to start once everyone has
    if (!l.ready.includes(l.me)) { speakers.play('menu/ready'); party.send({ t: 'ready' }); }
    else if (!l.host || l.phase !== 'lobby' || l.ready.length < l.racers.length) return;
    else if (picking === 'racer') openMaps();
    else { speakers.play('menu/start'); party.send({ t: 'start' }); }
    return;
  }
  if (picking === 'racer') { openMaps(); return; }
  speakers.play('menu/start');
  choosing = false; picking = 'racer';
  document.body.classList.remove('choosing');
  restart();
}

function restart() {
  const seed = Math.floor(Math.random() * 2 ** 31), sky = skyOf(seed, map), asked = new URLSearchParams(location.search);
  // ?time=night and ?weather=storm choose what is otherwise luck, except that it never snows in Cuba
  world = createWorld([racer], true, seed, solo, { time: TIMES.find((t) => t === asked.get('time')) ?? sky.time, weather: WEATHERS.find((w) => w === asked.get('weather') && !(w === 'snow' && MAPS[map].tropical)) ?? sky.weather }, map);
  scene.me = 0;
  const player = world.fighters[scene.me];
  time = 0; started = false; status.textContent = '';
  // Handy while building: open the page with ?x=3000 to start further along.
  // ?losses=1 is how it feels to have come last, which cannot happen alone.
  const x = Number(asked.get('x'));
  player.losses = Number(asked.get('losses')) || 0;
  if (x > 0) { player.x = Math.max(START.x, x); player.y = groundAt(player.x); }
  show();
}

/** Whole-number scaling keeps every art pixel the same size. */
function resize() {
  const ratio = devicePixelRatio || 1, w = innerWidth * ratio, h = innerHeight * ratio;
  const scale = Math.max(1, Math.floor(Math.min(w / 380, h / 236)));
  scene.resize(Math.ceil(w / scale), Math.ceil(h / scale));
  canvas.width = scene.w; canvas.height = scene.h;
  canvas.style.width = `${(scene.w * scale) / ratio}px`;
  canvas.style.height = `${(scene.h * scale) / ratio}px`;
  scene.snap(finale?.world ?? world);
}
addEventListener('resize', resize);
if (party) partyChanged(); else openSelect();
resize();

let last = performance.now(), owed = 0;
function loop(now: number) {
  owed = Math.min(owed + (now - last) / 1000, 0.1);
  last = now;
  while (owed >= DT) {
    owed -= DT;
    if (finale) {
      read(); afterRace();
      const w = finale?.world ?? world;
      scene.update(w); speakers.follow(w, scene.me);
      continue;
    }
    if (party) {
      const input = read();
      if (racing) {
        const m = racing.step(input), before = world.fighters[scene.me].finished;
        if (m) party.send(m);
        world = racing.view();
        const p = world.fighters[scene.me];
        if (p.finished && !before) status.textContent = `You finished in place ${p.place}.`;
      } else stepWorld(world, []);
      scene.update(world); speakers.follow(world, scene.me, racing?.count, ending()); afterRace();
      continue;
    }
    const input = read(), player = world.fighters[scene.me], done = player.finished;
    if (Object.values(input).some(Boolean)) started = true;
    stepWorld(world, [input]);
    if (started && !player.finished) time += DT;
    const bots = rivalry(world);   // RIVALS
    if (player.finished && !done) status.textContent = bots?.on ? `You finished in place ${player.place}.` : `${MAP.words.reached} ${Math.floor(time)} seconds.`;
    scene.update(world); speakers.follow(world, scene.me, Math.max(0, bots?.left ?? 0), ending()); afterRace();
  }
  speakers.rumble(!choosing && world.sky.weather === 'storm');
  speakers.ambience(choosing ? null : world.sky.weather === 'clear' ? null : world.sky.weather === 'snow' ? 'weather/wind' : 'weather/rain');
  scene.render(out, finale?.world ?? world, {
    time, started: started || !!party, touch, choosing, boxes, notes: notes(), maps: picking === 'map' ? { at: map } : undefined,
    streaks: tally().streaks, losses: tally().losses, finale: finale ?? undefined,
    board: over > BOARD ? { ...tally(), age: over - BOARD } : undefined,
    party: party ? { taken: taken(), ready: party.lobby?.ready ?? [], count: racing?.count ?? 0, notice: performance.now() - endAsked < 3000 && endAsked ? 'Esc again to end the race for everyone' : '' } : undefined,
  });
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
