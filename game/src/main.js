// Dawn Catch — startup and the frame loop. Builds the world, renderer,
// audio and input, routes simulation events to synthesised sounds, and
// advances the game at a clamped delta so a background tab never
// fast-forwards the morning. ?seed=N replays a fixed morning;
// ?shot=reel|cast|catch|log stages a screenshot state (see shots.js).

import { STAGE } from './config.js';
import { makeRng } from './random.js';
import { DawnCatchWorld } from './world.js';
import { DawnRenderer } from './render.js';
import { DawnAudio } from './audio.js';
import { DawnInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 2147483647);
const rng = makeRng(seed);

const canvas = document.getElementById('lake');
canvas.width = STAGE.w;
canvas.height = STAGE.h;

const world = new DawnCatchWorld(rng);
const renderer = new DawnRenderer(canvas);
const audio = new DawnAudio();
const input = new DawnInput(canvas, world, renderer, audio);

const shot = params.get('shot');
if (shot) stageShot(world, shot);

// Simulation events -> sounds. The world never touches WebAudio itself.
function playEvents() {
  for (const event of world.events) {
    switch (event.type) {
      case 'cast': audio.castWhoosh(); break;
      case 'splash': audio.splash(); break;
      case 'plip': audio.plip(); break;
      case 'bite': audio.biteAlarm(); break;
      case 'hook': audio.hookSet(event.perfect); break;
      case 'reel': audio.reelClick(); break;
      case 'creak': audio.creak(event.tension); break;
      case 'snap': audio.snap(); break;
      case 'escape': audio.escape(); break;
      case 'catch': audio.catchJingle(event.rarity); break;
      case 'coins': audio.coins(); break;
      case 'quest': audio.questDone(); break;
      case 'denied': audio.denied(); break;
      case 'ui': audio.uiClick(); break;
      default: break;
    }
  }
  world.events.length = 0;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  world.update(dt);
  playEvents();
  audio.update(dt, rng);
  renderer.draw(world, audio.muted);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A handle for automated playtests: the same objects the player uses.
window.__dawnCatch = { world, renderer, audio, input };
