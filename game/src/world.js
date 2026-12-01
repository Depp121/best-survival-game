// The game's rules and state, with no drawing and no browser in it: the player, the day/night
// cycle, hunger and health, gathering (trees, rocks, berry bushes), building (campfire, wall,
// workbench), cooking, wolves that hunt at night, and the score. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns, except
// short-lived particles and floating texts.
import { BUILD, DAY, DAY_LENGTH, FIRE, FOOD, HARVEST, PLAYER, WORLD, WORLD_GEN, WOLF } from './config.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;

export const EVENT_HIT = 1;
export const EVENT_EAT = 2;
export const EVENT_OVER = 4;
export const EVENT_CHOP = 8;
export const EVENT_PICKUP = 16;
export const EVENT_BUILD = 32;
export const EVENT_DAY = 64;
export const EVENT_COOK = 128;
export const EVENT_WOLF = 256;
export const EVENT_HUNGER = 512;
export const EVENT_DUSK = 1024;
export const EVENT_DAWN = 2048;
export const EVENT_WOLF_DIE = 4096;
export const EVENT_SWING = 8192;

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/** 0..1 brightness of the world at time-of-day `t` (0 = dawn, 1 = next dawn). */
export function daylightAt(t) {
  if (t < DAY.duskStart) return 1;
  if (t < DAY.nightStart) return 1 - (0.85 * (t - DAY.duskStart)) / (DAY.nightStart - DAY.duskStart);
  if (t < DAY.dawnStart) return 0.15;
  return 0.15 + (0.85 * (t - DAY.dawnStart)) / (1 - DAY.dawnStart);
}

export function isNight(t) {
  return t >= DAY.nightStart && t < DAY.dawnStart;
}

/** Clock text for a time-of-day: the day starts at 06:00. */
export function clockText(t) {
  const minutes = Math.floor(((6 + t * 24) % 24) * 60);
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function createWorld(random) {
  const state = {
    player: { x: WORLD.width / 2, y: WORLD.height / 2, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger, facing: Math.PI / 2, swing: 0, hurt: 0, invulnerable: 0, moving: false },
    camera: { x: WORLD.width / 2 - 640, y: WORLD.height / 2 - 360 },
    time: 0.06,
    day: 1,
    elapsed: 0,
    inv: { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0 },
    gathered: 0,
    built: 0,
    kills: 0,
    cookedCount: 0,
    score: 0,
    trees: [],
    rocks: [],
    bushes: [],
    fires: [],
    walls: [],
    benches: [],
    wolves: [],
    particles: [],
    floats: [],
    tufts: [],
    flowers: [],
    stars: [],
    respawns: [],
    message: '',
    messageT: 0,
    hungerWarned: false,
    over: false,
    overReason: '',
    wolvesSpawnedNight: false,
  };

  function scatter(count, minPlayerDist) {
    const pts = [];
    for (let i = 0; i < count; i++) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 20; tries++) {
        x = 70 + random() * (WORLD.width - 140);
        y = 70 + random() * (WORLD.height - 140);
        if (dist2(x, y, WORLD.width / 2, WORLD.height / 2) > minPlayerDist * minPlayerDist) break;
      }
      pts.push({ x, y });
    }
    return pts;
  }

  function gen() {
    state.trees = scatter(WORLD_GEN.trees, 220).map((p) => ({ kind: KIND_TREE, x: p.x, y: p.y, hp: HARVEST.treeHits, maxHp: HARVEST.treeHits, shake: 0, size: 0.85 + random() * 0.4 }));
    state.rocks = scatter(WORLD_GEN.rocks, 220).map((p) => ({ kind: KIND_ROCK, x: p.x, y: p.y, hp: HARVEST.rockHits, maxHp: HARVEST.rockHits, shake: 0, size: 0.8 + random() * 0.5 }));
    state.bushes = scatter(WORLD_GEN.bushes, 200).map((p) => ({ kind: KIND_BUSH, x: p.x, y: p.y, berries: HARVEST.berriesPerBush, maxBerries: HARVEST.berriesPerBush, regrow: 0, shake: 0, size: 0.9 + random() * 0.3 }));
    state.tufts = scatter(WORLD_GEN.grassTufts, 0).map((p) => ({ x: p.x, y: p.y, s: 0.7 + random() * 0.8, a: random() * TAU }));
    state.flowers = scatter(WORLD_GEN.flowers, 0).map((p) => ({ x: p.x, y: p.y, c: random() < 0.5 ? '#e86a8a' : '#f2e06a' }));
    state.stars = [];
    for (let i = 0; i < WORLD_GEN.stars; i++) state.stars.push({ x: random() * 1280, y: random() * 720, r: 0.6 + random() * 1.4, tw: random() * TAU });
  }

  function reset() {
    const p = state.player;
    p.x = WORLD.width / 2;
    p.y = WORLD.height / 2;
    p.hp = PLAYER.maxHp;
    p.hunger = PLAYER.maxHunger;
    p.facing = Math.PI / 2;
    p.swing = 0;
    p.hurt = 0;
    p.invulnerable = 0;
    p.moving = false;
    state.camera.x = WORLD.width / 2 - 640;
    state.camera.y = WORLD.height / 2 - 360;
    state.time = 0.06;
    state.day = 1;
    state.elapsed = 0;
    state.inv = { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0 };
    state.gathered = 0;
    state.built = 0;
    state.kills = 0;
    state.cookedCount = 0;
    state.score = 0;
    state.fires = [];
    state.walls = [];
    state.benches = [];
    state.wolves = [];
    state.particles = [];
    state.floats = [];
    state.respawns = [];
    state.message = '';
    state.messageT = 0;
    state.hungerWarned = false;
    state.over = false;
    state.overReason = '';
    state.wolvesSpawnedNight = false;
    gen();
  }

  function say(text) {
    state.message = text;
    state.messageT = 3.2;
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = random() * TAU;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.5 + random() * 0.4, maxLife: 0.9, color, size: 2 + random() * 3 });
    }
  }

  function float(x, y, text, color) {
    state.floats.push({ x, y, text, life: 1.2, color });
  }

  function nearBench(x, y) {
    for (const b of state.benches) if (dist2(x, y, b.x, b.y) < 120 * 120) return true;
    return false;
  }

  function nearestFire(x, y, radius) {
    let best = null;
    let bestD = radius * radius;
    for (const f of state.fires) {
      if (!f.lit) continue;
      const d = dist2(x, y, f.x, f.y);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return best;
  }

  function harvest(node, kind) {
    const p = state.player;
    const bonus = nearBench(p.x, p.y) ? 1 : 0;
    node.shake = 0.25;
    node.hp -= 1;
    if (kind === KIND_TREE) {
      const gain = HARVEST.woodPerHit + bonus;
      state.inv.wood += gain;
      state.gathered += gain;
      burst(node.x, node.y - 20, '#4da34d', 8, 90);
      float(node.x, node.y - 46, `+${gain} wood`, '#cfe8a8');
      if (node.hp <= 0) {
        state.inv.wood += HARVEST.treeBonus;
        state.gathered += HARVEST.treeBonus;
        burst(node.x, node.y - 30, '#2f7a33', 16, 130);
        float(node.x, node.y - 60, `Tree down! +${HARVEST.treeBonus} wood`, '#cfe8a8');
        state.respawns.push({ kind: KIND_TREE, t: HARVEST.treeRespawnSeconds });
        return 'gone';
      }
      return 'hit';
    }
    if (kind === KIND_ROCK) {
      const gain = HARVEST.stonePerHit + bonus;
      state.inv.stone += gain;
      state.gathered += gain;
      burst(node.x, node.y - 10, '#b9bec6', 8, 90);
      float(node.x, node.y - 36, `+${gain} stone`, '#dfe3e8');
      if (node.hp <= 0) {
        state.inv.stone += HARVEST.rockBonus;
        state.gathered += HARVEST.rockBonus;
        burst(node.x, node.y - 14, '#8d9299', 16, 130);
        float(node.x, node.y - 50, `Rock mined! +${HARVEST.rockBonus} stone`, '#dfe3e8');
        state.respawns.push({ kind: KIND_ROCK, t: HARVEST.rockRespawnSeconds });
        return 'gone';
      }
      return 'hit';
    }
    // Berry bush: one pick takes all ripe berries, then it regrows.
    const gain = node.berries;
    state.inv.berry += gain;
    state.gathered += gain;
    node.berries = 0;
    node.regrow = HARVEST.bushRegrowSeconds;
    burst(node.x, node.y - 10, '#d43d5e', 8, 70);
    float(node.x, node.y - 36, `+${gain} berries`, '#f2a0b5');
    return 'picked';
  }

  function tryUse(target) {
    const p = state.player;
    let events = 0;
    // A wolf in axe range is the priority target.
    let wolf = null;
    let wolfD = PLAYER.axeRange * PLAYER.axeRange;
    for (const w of state.wolves) {
      const d = dist2(p.x, p.y, w.x, w.y);
      if (d < wolfD) {
        wolfD = d;
        wolf = w;
      }
    }
    if (wolf !== null) {
      p.swing = 0.28;
      p.facing = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      wolf.hp -= PLAYER.axeDamage;
      const d = Math.max(1, Math.sqrt(wolfD));
      wolf.x += ((wolf.x - p.x) / d) * 26;
      wolf.y += ((wolf.y - p.y) / d) * 26;
      burst(wolf.x, wolf.y, '#c8ccd2', 6, 100);
      events |= EVENT_SWING;
      if (wolf.hp <= 0) {
        state.wolves.splice(state.wolves.indexOf(wolf), 1);
        state.kills += 1;
        state.inv.meat += WOLF.meatDrop;
        burst(wolf.x, wolf.y, '#8a5a3b', 14, 120);
        float(wolf.x, wolf.y - 20, `Wolf down! +${WOLF.meatDrop} meat`, '#f2c94c');
        events |= EVENT_WOLF_DIE;
      }
      return events;
    }
    // Otherwise the nearest harvestable node in range (nearest to the aim point when given).
    const aim = target ?? { x: p.x + Math.cos(p.facing) * 60, y: p.y + Math.sin(p.facing) * 60 };
    let node = null;
    let nodeKind = -1;
    let bestD = Infinity;
    const consider = (list, kind) => {
      for (const n of list) {
        if (kind === KIND_BUSH && n.berries === 0) continue;
        const dp = dist2(p.x, p.y, n.x, n.y);
        if (dp > PLAYER.harvestRange * PLAYER.harvestRange) continue;
        const da = dist2(aim.x, aim.y, n.x, n.y);
        if (da < bestD) {
          bestD = da;
          node = n;
          nodeKind = kind;
        }
      }
    };
    consider(state.trees, KIND_TREE);
    consider(state.rocks, KIND_ROCK);
    consider(state.bushes, KIND_BUSH);
    if (node === null) {
      p.swing = 0.2;
      p.facing = Math.atan2(aim.y - p.y, aim.x - p.x);
      events |= EVENT_SWING;
      return events;
    }
    p.swing = 0.28;
    p.facing = Math.atan2(node.y - p.y, node.x - p.x);
    const result = harvest(node, nodeKind);
    if (result === 'gone') {
      if (nodeKind === KIND_TREE) state.trees.splice(state.trees.indexOf(node), 1);
      else state.rocks.splice(state.rocks.indexOf(node), 1);
    }
    events |= result === 'picked' ? EVENT_PICKUP : EVENT_CHOP;
    return events;
  }

  function tryBuild(which) {
    const p = state.player;
    const recipe = which === 1 ? BUILD.fire : which === 2 ? BUILD.wall : BUILD.bench;
    const inv = state.inv;
    if (inv.wood < recipe.wood || inv.stone < recipe.stone) {
      const missing = [];
      if (inv.wood < recipe.wood) missing.push(`${recipe.wood - inv.wood} more wood`);
      if (inv.stone < recipe.stone) missing.push(`${recipe.stone - inv.stone} more stone`);
      say(`${recipe.label} needs ${missing.join(' and ')}`);
      return 0;
    }
    const px = p.x + Math.cos(p.facing) * 58;
    const py = p.y + Math.sin(p.facing) * 58;
    inv.wood -= recipe.wood;
    inv.stone -= recipe.stone;
    if (which === 1) state.fires.push({ x: px, y: py, fuel: FIRE.fuelSeconds, lit: true });
    else if (which === 2) state.walls.push({ x: px, y: py, hp: 40 });
    else state.benches.push({ x: px, y: py });
    state.built += 1;
    burst(px, py, '#f2c94c', 12, 90);
    float(px, py - 24, `${recipe.label} built!`, '#f2c94c');
    say(`${recipe.label} built — ${which === 1 ? 'wolves keep their distance, and you can cook here (C)' : which === 2 ? 'it blocks wolves' : 'harvest +1 near it'}`);
    return EVENT_BUILD;
  }

  function tryEat() {
    const p = state.player;
    if (state.inv.cooked > 0) {
      state.inv.cooked -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.cookedHunger);
      p.hp = Math.min(PLAYER.maxHp, p.hp + FOOD.cookedHeal);
      float(p.x, p.y - 34, 'Ate cooked meat +42', '#f2c94c');
      return EVENT_EAT;
    }
    if (state.inv.berry > 0) {
      state.inv.berry -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berryHunger);
      float(p.x, p.y - 34, 'Ate a berry +14', '#f2a0b5');
      return EVENT_EAT;
    }
    say('Nothing to eat — pick berries from a bush (E nearby)');
    return 0;
  }

  function tryCook() {
    const p = state.player;
    const fire = nearestFire(p.x, p.y, FIRE.warmthRadius + 40);
    if (fire === null) {
      say('No campfire nearby — build one first (press 1)');
      return 0;
    }
    if (state.inv.meat === 0) {
      say('No raw meat — hunt wolves at night, then cook here');
      return 0;
    }
    const n = state.inv.meat;
    state.inv.meat = 0;
    state.inv.cooked += n;
    state.cookedCount += n;
    burst(fire.x, fire.y - 10, '#ff8c2e', 12, 80);
    float(fire.x, fire.y - 34, `Cooked ${n} meat!`, '#f2c94c');
    return EVENT_COOK;
  }

  function spawnWolves() {
    const count = Math.min(WOLF.perNightMax, WOLF.perNightBase + Math.floor((state.day - 1) / 2));
    const p = state.player;
    for (let i = 0; i < count; i++) {
      const a = random() * TAU;
      const d = 520 + random() * 220;
      const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(a) * d));
      const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(a) * d));
      state.wolves.push({ x, y, hp: WOLF.hp, attackCd: 0, flee: false, phase: random() * TAU });
    }
    say(`Night ${state.day} — ${count === 1 ? 'a wolf' : `${count} wolves`} prowl the dark...`);
  }

  function endGame(reason) {
    state.over = true;
    state.overReason = reason;
    state.score = (state.day - 1) * 100 + state.gathered * 2 + state.kills * 25 + state.built * 15;
  }

  /**
   * One fixed step. `input` is { mx, my, use (world point or null), useKey, eat, cook, build }.
   * Returns event bit flags.
   */
  function step(dt, input) {
    let events = 0;
    state.elapsed += dt;
    const p = state.player;

    // Day/night cycle and its transitions.
    const prevTime = state.time;
    state.time += dt / DAY_LENGTH;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      events |= EVENT_DAY;
      say(`Day ${state.day} — the wilds are hungry too`);
    }
    if (prevTime < DAY.duskStart && state.time >= DAY.duskStart) events |= EVENT_DUSK;
    if (!isNight(prevTime) && isNight(state.time)) {
      spawnWolves();
      events |= EVENT_WOLF;
    }
    if (isNight(prevTime) && !isNight(state.time)) {
      for (const w of state.wolves) w.flee = true;
      events |= EVENT_DAWN;
    }

    if (state.over) {
      updateFx(dt);
      return events;
    }

    // Movement.
    const len = Math.hypot(input.mx, input.my);
    p.moving = len > 0;
    if (len > 0) {
      const nx = input.mx / len;
      const ny = input.my / len;
      p.x = Math.max(30, Math.min(WORLD.width - 30, p.x + nx * PLAYER.speed * dt));
      p.y = Math.max(30, Math.min(WORLD.height - 30, p.y + ny * PLAYER.speed * dt));
      p.facing = Math.atan2(ny, nx);
    }
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);
    if (p.hurt > 0) p.hurt = Math.max(0, p.hurt - dt);
    if (p.invulnerable > 0) p.invulnerable = Math.max(0, p.invulnerable - dt);

    // Actions.
    if (input.use !== null) events |= tryUse(input.use);
    else if (input.useKey) events |= tryUse(null);
    if (input.build) events |= tryBuild(input.build);
    if (input.eat) events |= tryEat();
    if (input.cook) events |= tryCook();

    // Hunger and starvation.
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    if (p.hunger <= 0) {
      p.hp -= PLAYER.starveDps * dt;
      if (!state.hungerWarned) {
        state.hungerWarned = true;
        say('You are starving! Eat something (Q)');
        events |= EVENT_HUNGER;
      }
    } else if (p.hunger > 30) {
      state.hungerWarned = false;
    }

    // Warmth: a lit campfire heals at night.
    if (isNight(state.time)) {
      const fire = nearestFire(p.x, p.y, FIRE.warmthRadius);
      if (fire !== null) p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.firesideRegen * dt);
    }

    // Campfire fuel.
    for (const f of state.fires) {
      if (!f.lit) continue;
      f.fuel -= dt;
      if (f.fuel <= 0) {
        f.lit = false;
        say('Your campfire burned out');
      }
    }

    // Berry regrowth and resource respawns.
    for (const b of state.bushes) {
      if (b.berries < b.maxBerries) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.berries = b.maxBerries;
      }
    }
    for (let i = state.respawns.length - 1; i >= 0; i--) {
      const r = state.respawns[i];
      r.t -= dt;
      if (r.t <= 0) {
        state.respawns.splice(i, 1);
        const pts = scatter(1, 200);
        if (r.kind === KIND_TREE) state.trees.push({ kind: KIND_TREE, x: pts[0].x, y: pts[0].y, hp: HARVEST.treeHits, maxHp: HARVEST.treeHits, shake: 0, size: 0.9 + random() * 0.3 });
        else state.rocks.push({ kind: KIND_ROCK, x: pts[0].x, y: pts[0].y, hp: HARVEST.rockHits, maxHp: HARVEST.rockHits, shake: 0, size: 0.9 + random() * 0.4 });
      }
    }

    // Wolves.
    for (let i = state.wolves.length - 1; i >= 0; i--) {
      const w = state.wolves[i];
      if (w.attackCd > 0) w.attackCd -= dt;
      const dPlayer = Math.sqrt(dist2(w.x, w.y, p.x, p.y));
      if (w.flee) {
        const d = Math.max(1, dPlayer);
        w.x += ((w.x - p.x) / d) * WOLF.speed * dt;
        w.y += ((w.y - p.y) / d) * WOLF.speed * dt;
        if (dPlayer > 800) {
          state.wolves.splice(i, 1);
          continue;
        }
      } else {
        // Keep away from lit campfires.
        const fire = nearestFire(w.x, w.y, FIRE.wolfKeepAway + 60);
        if (fire !== null && dist2(w.x, w.y, fire.x, fire.y) < FIRE.wolfKeepAway * FIRE.wolfKeepAway) {
          const d = Math.max(1, Math.sqrt(dist2(w.x, w.y, fire.x, fire.y)));
          const away = { x: (w.x - fire.x) / d, y: (w.y - fire.y) / d };
          const tangent = { x: -away.y, y: away.x };
          const s = Math.sin(state.elapsed * 1.5 + w.phase) > 0 ? 1 : -1;
          w.x += (away.x * 0.7 + tangent.x * 0.7 * s) * WOLF.speed * 0.6 * dt;
          w.y += (away.y * 0.7 + tangent.y * 0.7 * s) * WOLF.speed * 0.6 * dt;
        } else if (dPlayer > WOLF.attackRange) {
          const d = Math.max(1, dPlayer);
          w.x += ((p.x - w.x) / d) * WOLF.speed * dt;
          w.y += ((p.y - w.y) / d) * WOLF.speed * dt;
        } else if (w.attackCd <= 0 && p.invulnerable === 0) {
          w.attackCd = WOLF.attackCooldown;
          p.hp -= WOLF.damage;
          p.hurt = 0.5;
          p.invulnerable = PLAYER.invulnerable;
          const d = Math.max(1, dPlayer);
          p.x = Math.max(30, Math.min(WORLD.width - 30, p.x + ((p.x - w.x) / d) * 22));
          p.y = Math.max(30, Math.min(WORLD.height - 30, p.y + ((p.y - w.y) / d) * 22));
          burst(p.x, p.y, '#e8485a', 8, 110);
          events |= EVENT_HIT;
        }
      }
      // Walls block wolves (and the player is pushed out too, below).
      for (const wall of state.walls) {
        const d = Math.sqrt(dist2(w.x, w.y, wall.x, wall.y));
        if (d < 34 && d > 0.01) {
          w.x += ((w.x - wall.x) / d) * (34 - d);
          w.y += ((w.y - wall.y) / d) * (34 - d);
        }
      }
      w.x = Math.max(20, Math.min(WORLD.width - 20, w.x));
      w.y = Math.max(20, Math.min(WORLD.height - 20, w.y));
    }
    // Wolf separation.
    for (let i = 0; i < state.wolves.length; i++) {
      for (let j = i + 1; j < state.wolves.length; j++) {
        const a = state.wolves[i];
        const b = state.wolves[j];
        const d = Math.sqrt(dist2(a.x, a.y, b.x, b.y));
        if (d < 36 && d > 0.01) {
          const push = (36 - d) / 2;
          const ux = (b.x - a.x) / d;
          const uy = (b.y - a.y) / d;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
        }
      }
    }
    // Player pushed out of walls.
    for (const wall of state.walls) {
      const d = Math.sqrt(dist2(p.x, p.y, wall.x, wall.y));
      if (d < 36 && d > 0.01) {
        p.x += ((p.x - wall.x) / d) * (36 - d);
        p.y += ((p.y - wall.y) / d) * (36 - d);
      }
    }

    // Death.
    if (p.hp <= 0) {
      p.hp = 0;
      endGame(p.hunger <= 0 ? 'starved' : 'wolves');
      events |= EVENT_OVER;
    }

    state.score = (state.day - 1) * 100 + state.gathered * 2 + state.kills * 25 + state.built * 15;

    // Camera follows the player.
    const tx = Math.max(0, Math.min(WORLD.width - 1280, p.x - 640));
    const ty = Math.max(0, Math.min(WORLD.height - 720, p.y - 360));
    const k = Math.min(1, 8 * dt);
    state.camera.x += (tx - state.camera.x) * k;
    state.camera.y += (ty - state.camera.y) * k;

    updateFx(dt);
    return events;
  }

  function updateFx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 120 * dt;
    }
    for (let i = state.floats.length - 1; i >= 0; i--) {
      const f = state.floats[i];
      f.life -= dt;
      f.y -= 26 * dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    for (const t of state.trees) if (t.shake > 0) t.shake = Math.max(0, t.shake - dt);
    for (const r of state.rocks) if (r.shake > 0) r.shake = Math.max(0, r.shake - dt);
    for (const b of state.bushes) if (b.shake > 0) b.shake = Math.max(0, b.shake - dt);
    if (state.messageT > 0) {
      state.messageT -= dt;
      if (state.messageT <= 0) state.message = '';
    }
  }

  reset();
  return { state, reset, step };
}
