// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the real rules
// forward from a fresh world for a fixed amount of game time, steered by a simple autopilot
// (gather the nearest resource, build a campfire as soon as it can afford one, cook meat and
// eat when hungry, stand by the fire and fight wolves at night), so the frame is what a real
// game looks like and the same seed always gives the same frame.
import { DAY_LENGTH, PLAYER, STEP } from './config.js';
import { EVENT_OVER, isNight } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 45;
const NIGHT_EXTRA_SECONDS = 12;
const END_LIMIT_SECONDS = 900;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestLitFire(state, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  for (const f of state.fires) {
    if (!f.lit) continue;
    const d = dist(x, y, f.x, f.y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

function nearestWolf(state, maxD) {
  const p = state.player;
  let best = null;
  let bestD = maxD;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

function nearestNode(state) {
  const p = state.player;
  const inv = state.inv;
  // Only target resources the pilot still needs: once a stock is full it is left alone.
  const pool = [];
  if (inv.wood < 16) pool.push(...state.trees);
  if (inv.stone < 12) pool.push(...state.rocks);
  if (inv.berry < 9) pool.push(...state.bushes.filter((b) => b.berries > 0));
  let best = null;
  let bestD = Infinity;
  for (const n of pool) {
    const d = dist(p.x, p.y, n.x, n.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

function moveToward(input, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  input.mx = dx / len;
  input.my = dy / len;
}

/** The autopilot's one step of input for the current state. */
function pilot(state) {
  const p = state.player;
  const input = { mx: 0, my: 0, use: null, useKey: false, eat: false, cook: false, build: 0 };
  if (p.hunger < 45 && (state.inv.berry > 0 || state.inv.cooked > 0)) input.eat = true;
  const fire = nearestLitFire(state, p.x, p.y, 240);
  if (fire !== null && state.inv.meat > 0) input.cook = true;
  const night = isNight(state.time);
  if (night) {
    if (fire !== null) {
      if (dist(p.x, p.y, fire.x, fire.y) > 130) {
        moveToward(input, p, fire);
        return input;
      }
      // By the fire: only swing at a wolf that comes right up to the player, so the
      // wolves stay visible circling the light instead of being hunted down.
      const w = nearestWolf(state, 70);
      if (w !== null) input.use = { x: w.x, y: w.y };
      return input;
    }
    // No fire at night: fight the nearest wolf, else keep gathering.
    const w = nearestWolf(state, 140);
    if (w !== null) {
      input.use = { x: w.x, y: w.y };
      moveToward(input, p, w);
      return input;
    }
  }
  if (fire === null && state.inv.wood >= 5 && state.inv.stone >= 3 && state.fires.length === 0) {
    input.build = 1;
    return input;
  }
  const w = nearestWolf(state, 140);
  if (w !== null) {
    input.use = { x: w.x, y: w.y };
    moveToward(input, p, w);
    return input;
  }
  // Stocked up: head back to the fire and wait there (chopping a nearby tree if one is close).
  const stocked = state.inv.wood >= 16 && state.inv.stone >= 12 && state.inv.berry >= 9;
  if (stocked && fire !== null) {
    if (dist(p.x, p.y, fire.x, fire.y) > 110) {
      moveToward(input, p, fire);
      return input;
    }
    const node = nearestNode(state);
    if (node !== null && dist(p.x, p.y, node.x, node.y) < 100) input.use = { x: node.x, y: node.y };
    return input;
  }
  const node = nearestNode(state);
  if (node !== null) {
    if (dist(p.x, p.y, node.x, node.y) < 100) input.use = { x: node.x, y: node.y };
    else moveToward(input, p, node);
  }
  return input;
}

/** No input at all: stand still, eat nothing, build nothing. */
function idle() {
  return { mx: 0, my: 0, use: null, useKey: false, eat: false, cook: false, build: 0 };
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) world.step(STEP, pilot(world.state));
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'night') {
    // Play the day, then keep playing into the night so wolves arrive for real.
    let steps = 0;
    const maxSteps = Math.ceil(((0.7 - 0.06) * DAY_LENGTH + NIGHT_EXTRA_SECONDS) / STEP);
    while (steps < maxSteps) {
      world.step(STEP, pilot(world.state));
      steps += 1;
      if (world.state.over) break;
      if (world.state.time >= 0.7 && world.state.elapsed > (0.7 - 0.06) * DAY_LENGTH + NIGHT_EXTRA_SECONDS - 1) break;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, idle()) & EVENT_OVER) break;
    }
    const over = world.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, idle());
  return { screen: SCREEN_TITLE, best: 0 };
}
