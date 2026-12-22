import { START, groundAt } from './level.ts';
import { DT, createPlayer, step, type Input } from './physics.ts';
import { Scene } from './scene.ts';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const status = document.querySelector<HTMLElement>('#status')!;
const out = canvas.getContext('2d', { alpha: false })!;

// ---- Input ---------------------------------------------------------------

const KEYS: Record<string, keyof Input> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
};
const held = new Set<string>();
const read = (): Input => {
  const input: Input = { left: false, right: false, down: false, jump: false };
  for (const code of held) input[KEYS[code]] = true;
  return input;
};
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyR') restart();
  if (!KEYS[e.code]) return;
  e.preventDefault();
  held.add(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());

const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', touch);
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-key]')) {
  const code = b.dataset.key!;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); held.add(code); });
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(end, () => held.delete(code));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
canvas.addEventListener('pointerdown', () => { if (player.finished) restart(); });

// ---- Game ----------------------------------------------------------------

const scene = new Scene();
let player = createPlayer();
let started = false;
let time = 0;

function restart() {
  player = createPlayer();
  time = 0; started = false; status.textContent = '';
  // Handy while building: open the page with ?x=3000 to start further along.
  const x = Number(new URLSearchParams(location.search).get('x'));
  if (x > 0) { player.x = Math.max(START.x, x); player.y = groundAt(player.x); }
  scene.snap(player);
}

/** Whole-number scaling keeps every art pixel the same size. */
function resize() {
  const ratio = devicePixelRatio || 1, w = innerWidth * ratio, h = innerHeight * ratio;
  const scale = Math.max(1, Math.floor(Math.min(w / 380, h / 236)));
  scene.resize(Math.ceil(w / scale), Math.ceil(h / scale));
  canvas.width = scene.w; canvas.height = scene.h;
  canvas.style.width = `${(scene.w * scale) / ratio}px`;
  canvas.style.height = `${(scene.h * scale) / ratio}px`;
  scene.snap(player);
}
addEventListener('resize', resize);
restart();
resize();

let last = performance.now(), owed = 0;
function loop(now: number) {
  owed = Math.min(owed + (now - last) / 1000, 0.1);
  last = now;
  while (owed >= DT) {
    owed -= DT;
    const input = read(), done = player.finished;
    if (input.left || input.right || input.jump) started = true;
    step(player, input);
    if (started && !player.finished) time += DT;
    if (player.finished && !done) status.textContent = `You reached the lodge in ${Math.floor(time)} seconds.`;
    scene.update(player);
  }
  scene.render(out, player, { time, started, touch });
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
