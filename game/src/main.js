// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the world layout. ?shot=start|play|night|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_BUILD,
  EVENT_CHOP,
  EVENT_COOK,
  EVENT_DAY,
  EVENT_DAWN,
  EVENT_DUSK,
  EVENT_EAT,
  EVENT_HIT,
  EVENT_HUNGER,
  EVENT_OVER,
  EVENT_PICKUP,
  EVENT_SWING,
  EVENT_WOLF,
  EVENT_WOLF_DIE,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { setMuted, sfx } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    input.takeUsePoint();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone, build a campfire before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.day > best) {
      best = world.state.day;
      saveBest(best);
    }
    sfx.gameover();
    announce(`Game over. You survived ${world.state.day} day${world.state.day === 1 ? '' : 's'}. Score ${world.state.score}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_HIT) {
      sfx.hurt();
      announce(`A wolf bit you! Health ${Math.ceil(world.state.player.hp)}.`);
    }
    if (events & EVENT_CHOP) sfx.chop();
    if (events & EVENT_PICKUP) sfx.pickup();
    if (events & EVENT_SWING) sfx.swing();
    if (events & EVENT_EAT) sfx.eat();
    if (events & EVENT_BUILD) sfx.build();
    if (events & EVENT_COOK) sfx.cook();
    if (events & EVENT_WOLF_DIE) sfx.wolfDie();
    if (events & EVENT_WOLF) sfx.howl();
    if (events & EVENT_DUSK) {
      sfx.dusk();
      announce('Night falls soon. Get to your campfire.');
    }
    if (events & EVENT_DAWN) {
      sfx.dawn();
      announce(`Day ${world.state.day}. You survived the night.`);
    }
    if (events & EVENT_DAY) announce(`Day ${world.state.day}.`);
    if (events & EVENT_HUNGER) announce('You are starving! Eat something.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, use: null, useKey: false, eat: false, cook: false, build: 0 });
      // The title backdrop stays a calm morning: restart it before night or death.
      if (world.state.over || world.state.time > 0.5) world.reset();
      return;
    }
    if (input.takeMute()) {
      muted = !muted;
      setMuted(muted);
    }
    const move = input.move();
    // A click is a "use" aimed at a world point: convert the click's canvas pixels to field
    // coordinates with the renderer's view, then to world coordinates with the camera.
    let use = null;
    const point = input.takeUsePoint();
    if (point !== null) {
      const view = renderer.view();
      const fx = (point.x * (window.devicePixelRatio || 1) - view.x) / view.scale;
      const fy = (point.y * (window.devicePixelRatio || 1) - view.y) / view.scale;
      use = { x: fx + world.state.camera.x, y: fy + world.state.camera.y };
    }
    const events = world.step(STEP, {
      mx: move.x,
      my: move.y,
      use,
      useKey: input.takeUseKey(),
      eat: input.takeEat(),
      cook: input.takeCook(),
      build: input.takeBuild(),
    });
    handleEvents(events);
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, muted);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwild. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
