// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The world is drawn through the camera, then a night overlay darkens the scene
// except around campfires and the player, then the HUD. All art is code-drawn shapes.
import { BUILD, FIELD, FONT, PALETTE, PLAYER } from './config.js';
import { clockText, daylightAt, isNight, KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  const h = (v) => v.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(bl)}`;
}

function rgba(hex, alpha) {
  const c = hexRgb(hex);
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function roundRect(x, y, w, h, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, w, h, r);
    context.fill();
  }

  function drawGround(state) {
    const daylight = daylightAt(state.time);
    const grass = mix(PALETTE.grassNight, PALETTE.grassDay, daylight);
    context.fillStyle = grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const cam = state.camera;
    // Grass tufts and flowers visible in the viewport.
    for (const tuft of state.tufts) {
      const sx = tuft.x - cam.x;
      const sy = tuft.y - cam.y;
      if (sx < -20 || sx > FIELD.width + 20 || sy < 130 || sy > FIELD.height + 20) continue;
      context.strokeStyle = mix('#1d2f22', '#3c7a35', daylight);
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(sx, sy);
      context.lineTo(sx - 3, sy - 9 * tuft.s);
      context.moveTo(sx + 3, sy);
      context.lineTo(sx + 4, sy - 10 * tuft.s);
      context.moveTo(sx, sy);
      context.lineTo(sx, sy - 11 * tuft.s);
      context.stroke();
    }
    for (const f of state.flowers) {
      const sx = f.x - cam.x;
      const sy = f.y - cam.y;
      if (sx < 0 || sx > FIELD.width || sy < 140 || sy > FIELD.height) continue;
      circle(sx, sy, 3, f.c);
    }
  }

  function drawTree(n, cam, elapsed) {
    const shake = n.shake > 0 ? Math.sin(elapsed * 40) * n.shake * 14 : 0;
    const x = n.x - cam.x + shake;
    const y = n.y - cam.y;
    const s = n.size;
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(x, y + 4, 22 * s, 7 * s, 0, 0, Math.PI * 2);
    context.fill();
    rect(x - 5 * s, y - 26 * s, 10 * s, 30 * s, PALETTE.treeTrunk);
    circle(x, y - 44 * s, 20 * s, PALETTE.treeLeaf);
    circle(x - 15 * s, y - 30 * s, 14 * s, PALETTE.treeLeafLight);
    circle(x + 15 * s, y - 30 * s, 14 * s, PALETTE.treeLeafLight);
    if (n.hp < n.maxHp) {
      // Damage pips above a hurt tree.
      for (let i = 0; i < n.maxHp; i++) {
        context.fillStyle = i < n.hp ? '#f2c94c' : '#3a2b30';
        context.fillRect(x - 15 + i * 11, y - 72 * s, 8, 8);
      }
    }
  }

  function drawRock(n, cam) {
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    const s = n.size;
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(x, y + 4, 20 * s, 6 * s, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.rock;
    context.beginPath();
    context.moveTo(x - 20 * s, y + 2);
    context.lineTo(x - 12 * s, y - 20 * s);
    context.lineTo(x + 6 * s, y - 24 * s);
    context.lineTo(x + 20 * s, y - 6 * s);
    context.lineTo(x + 16 * s, y + 4);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.rockDark;
    context.beginPath();
    context.moveTo(x + 6 * s, y - 24 * s);
    context.lineTo(x + 20 * s, y - 6 * s);
    context.lineTo(x + 16 * s, y + 4);
    context.lineTo(x + 2 * s, y + 2);
    context.closePath();
    context.fill();
    if (n.hp < n.maxHp) {
      for (let i = 0; i < n.maxHp; i++) {
        context.fillStyle = i < n.hp ? '#f2c94c' : '#3a2b30';
        context.fillRect(x - 15 + i * 11, y - 36 * s, 8, 8);
      }
    }
  }

  function drawBush(n, cam, elapsed) {
    const shake = n.shake > 0 ? Math.sin(elapsed * 40) * n.shake * 10 : 0;
    const x = n.x - cam.x + shake;
    const y = n.y - cam.y;
    const s = n.size;
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(x, y + 4, 20 * s, 6 * s, 0, 0, Math.PI * 2);
    context.fill();
    circle(x - 10 * s, y - 8 * s, 12 * s, PALETTE.bush);
    circle(x + 10 * s, y - 8 * s, 12 * s, PALETTE.bush);
    circle(x, y - 16 * s, 13 * s, '#35853a');
    for (let i = 0; i < n.berries; i++) {
      const bx = x - 12 + i * 9;
      const by = y - 14 - (i % 2) * 6;
      circle(bx, by, 3.5, PALETTE.berry);
      circle(bx - 1, by - 1, 1.2, '#ff8fa8');
    }
  }

  function drawFire(f, cam, elapsed) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    const lit = f.lit;
    // Stone ring.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      circle(x + Math.cos(a) * 22, y + Math.sin(a) * 12, 6, PALETTE.rockDark);
    }
    // Logs.
    context.strokeStyle = '#5a3a1e';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x - 14, y + 2);
    context.lineTo(x + 14, y - 4);
    context.moveTo(x - 14, y - 4);
    context.lineTo(x + 14, y + 2);
    context.stroke();
    if (lit) {
      const flick = 1 + 0.18 * Math.sin(elapsed * 11) + 0.1 * Math.sin(elapsed * 23);
      // Glow.
      const glow = context.createRadialGradient(x, y - 8, 4, x, y - 8, 70 * flick);
      glow.addColorStop(0, rgba('#ffb43e', 0.5));
      glow.addColorStop(1, rgba('#ffb43e', 0));
      context.fillStyle = glow;
      context.beginPath();
      context.arc(x, y - 8, 70 * flick, 0, Math.PI * 2);
      context.fill();
      // Flame: three layered teardrops.
      const flame = (h, w, color) => {
        context.fillStyle = color;
        context.beginPath();
        context.moveTo(x - w, y - 4);
        context.quadraticCurveTo(x - w * 0.6, y - h * 0.7, x, y - h);
        context.quadraticCurveTo(x + w * 0.6, y - h * 0.7, x + w, y - 4);
        context.closePath();
        context.fill();
      };
      flame(34 * flick, 13, PALETTE.fireEdge);
      flame(26 * flick, 10, PALETTE.fireMid);
      flame(17 * flick, 7, PALETTE.fireCore);
    } else {
      text('smoke', x, y - 26, 12, '#8b93a3', 'center');
    }
  }

  function drawWall(w, cam) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    rect(x - 22, y - 26, 44, 34, PALETTE.wall);
    context.strokeStyle = '#6b4a2b';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - 22, y - 15);
    context.lineTo(x + 22, y - 15);
    context.moveTo(x - 22, y - 4);
    context.lineTo(x + 22, y - 4);
    context.stroke();
    circle(x - 18, y - 26, 3, '#5a3a1e');
    circle(x + 18, y - 26, 3, '#5a3a1e');
  }

  function drawBench(b, cam) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    rect(x - 24, y - 14, 48, 10, PALETTE.bench);
    rect(x - 20, y - 4, 6, 12, '#6b4a2b');
    rect(x + 14, y - 4, 6, 12, '#6b4a2b');
    circle(x - 14, y - 18, 4, '#c8ccd2');
    circle(x + 12, y - 18, 4, '#8a6b46');
  }

  function drawWolf(w, cam, elapsed) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    const dir = w.flee ? -1 : 1;
    const bob = Math.sin(elapsed * 9 + w.phase) * 2;
    context.fillStyle = 'rgba(0,0,0,0.2)';
    context.beginPath();
    context.ellipse(x, y + 8, 24, 7, 0, 0, Math.PI * 2);
    context.fill();
    // Tail.
    context.strokeStyle = PALETTE.wolfDark;
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(x - 22 * dir, y - 2);
    context.quadraticCurveTo(x - 34 * dir, y - 6 + bob, x - 30 * dir, y - 14);
    context.stroke();
    // Body and head.
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.ellipse(x, y, 24, 13, 0, 0, Math.PI * 2);
    context.fill();
    circle(x + 20 * dir, y - 8, 11, PALETTE.wolf);
    // Ears.
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(x + 14 * dir, y - 16);
    context.lineTo(x + 18 * dir, y - 28);
    context.lineTo(x + 23 * dir, y - 16);
    context.closePath();
    context.fill();
    // Snout and eye.
    circle(x + 30 * dir, y - 6, 5, PALETTE.wolfDark);
    circle(x + 23 * dir, y - 11, 2.2, PALETTE.wolfEye);
    // Legs.
    context.strokeStyle = PALETTE.wolfDark;
    context.lineWidth = 4;
    const step = Math.sin(elapsed * 12 + w.phase) * 4;
    context.beginPath();
    context.moveTo(x - 14, y + 8);
    context.lineTo(x - 14 + step, y + 16);
    context.moveTo(x + 14, y + 8);
    context.lineTo(x + 14 - step, y + 16);
    context.stroke();
    // Health bar when hurt.
    if (w.hp < 60) {
      rect(x - 18, y - 34, 36, 5, '#3a2b30');
      rect(x - 18, y - 34, 36 * (w.hp / 60), 5, PALETTE.danger);
    }
  }

  function drawPlayer(p, cam, elapsed) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const blink = p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0;
    if (blink) return;
    const bob = p.moving ? Math.sin(elapsed * 12) * 2 : Math.sin(elapsed * 2) * 1;
    const fx = Math.cos(p.facing);
    const fy = Math.sin(p.facing);
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(x, y + 16, 18, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Axe swing arc.
    if (p.swing > 0) {
      const prog = 1 - p.swing / 0.28;
      const ang = p.facing - 1.2 + prog * 2.4;
      context.strokeStyle = 'rgba(255,255,255,0.7)';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(x, y, 44, ang - 0.5, ang + 0.5);
      context.stroke();
      const ax = x + Math.cos(ang) * 44;
      const ay = y + Math.sin(ang) * 44;
      context.strokeStyle = '#6b4a2b';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + fx * 10, y + fy * 10 - 4);
      context.lineTo(ax, ay);
      context.stroke();
      circle(ax, ay, 7, '#c8ccd2');
    }
    // Body (tunic), head, hat.
    circle(x, y + 2 + bob * 0.3, 15, PALETTE.playerTunic);
    rect(x - 15, y + 2 + bob * 0.3, 30, 12, PALETTE.playerTunic);
    circle(x, y - 16 + bob, 12, PALETTE.playerSkin);
    // Hat: brim + dome.
    context.fillStyle = PALETTE.playerHat;
    context.beginPath();
    context.ellipse(x, y - 22 + bob, 15, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(x, y - 22 + bob, 9, Math.PI, 0);
    context.fill();
    // Eyes toward facing.
    circle(x + fx * 4 - 4, y - 16 + fy * 2 + bob, 1.8, '#222');
    circle(x + fx * 4 + 4, y - 16 + fy * 2 + bob, 1.8, '#222');
    // Hurt flash.
    if (p.hurt > 0) {
      context.strokeStyle = rgba('#e8485a', 0.8);
      context.lineWidth = 3;
      context.beginPath();
      context.arc(x, y - 4, 22, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawWorld(state) {
    const cam = state.camera;
    drawGround(state);
    // Entities sorted by y so nearer things overlap farther ones.
    const items = [];
    for (const t of state.trees) items.push({ y: t.y, fn: () => drawTree(t, cam, state.elapsed) });
    for (const r of state.rocks) items.push({ y: r.y, fn: () => drawRock(r, cam) });
    for (const b of state.bushes) items.push({ y: b.y, fn: () => drawBush(b, cam, state.elapsed) });
    for (const w of state.walls) items.push({ y: w.y, fn: () => drawWall(w, cam) });
    for (const b of state.benches) items.push({ y: b.y, fn: () => drawBench(b, cam) });
    for (const f of state.fires) items.push({ y: f.y, fn: () => drawFire(f, cam, state.elapsed) });
    for (const w of state.wolves) items.push({ y: w.y, fn: () => drawWolf(w, cam, state.elapsed) });
    items.push({ y: state.player.y, fn: () => drawPlayer(state.player, cam, state.elapsed) });
    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.fn();
    // Particles and floating texts.
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      context.fillStyle = pt.color;
      context.globalAlpha = a;
      circle(pt.x - cam.x, pt.y - cam.y, pt.size, pt.color);
      context.globalAlpha = 1;
    }
    for (const f of state.floats) {
      context.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x - cam.x, f.y - cam.y, 16, f.color, 'center', 'bold ');
      context.globalAlpha = 1;
    }
  }

  function drawNight(state) {
    const daylight = daylightAt(state.time);
    if (daylight >= 0.97) return;
    const alpha = (1 - daylight) * 0.82;
    context.fillStyle = `rgba(5,8,24,${alpha.toFixed(2)})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Light holes: campfires and a small ring around the player.
    const lights = [];
    for (const f of state.fires) if (f.lit) lights.push({ x: f.x - state.camera.x, y: f.y - state.camera.y, r: 330 });
    lights.push({ x: state.player.x - state.camera.x, y: state.player.y - state.camera.y, r: 220 });
    for (const l of lights) {
      const grad = context.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
      grad.addColorStop(0, `rgba(5,8,24,0)`);
      grad.addColorStop(0.6, `rgba(5,8,24,${(alpha * 0.12).toFixed(2)})`);
      grad.addColorStop(1, `rgba(5,8,24,${alpha.toFixed(2)})`);
      context.fillStyle = grad;
      context.beginPath();
      context.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state, muted) {
    const p = state.player;
    // Top-left: hearts (10 hearts = 100 hp, half hearts) and hunger bar.
    const half = p.hp % 10 >= 5 && p.hp % 10 !== 0;
    let hx = 24;
    for (let i = 0; i < 10; i++) {
      const full = i < Math.floor(p.hp / 10);
      const isHalf = i === Math.floor(p.hp / 10) && half;
      text('♥', hx, 34, 24, full ? PALETTE.heart : isHalf ? '#f08a9a' : PALETTE.heartEmpty, 'left');
      hx += 22;
    }
    text('HP', 24, 56, 13, PALETTE.muted, 'left', 'bold ');
    // Hunger bar.
    const barX = 24;
    const barY = 62;
    const barW = 220;
    roundRect(barX, barY, barW, 18, 9, 'rgba(0,0,0,0.45)');
    const hw = Math.max(0, (p.hunger / PLAYER.maxHunger) * barW);
    const hungerColor = p.hunger < 25 ? (Math.floor(state.elapsed * 4) % 2 === 0 ? PALETTE.danger : PALETTE.hunger) : PALETTE.hunger;
    if (hw > 0) roundRect(barX, barY, hw, 18, 9, hungerColor);
    text(`HUNGER ${Math.ceil(p.hunger)}`, barX + 8, barY + 14, 12, '#fff', 'left', 'bold ');
    // Top-centre: day, clock and day-progress.
    const cx = FIELD.width / 2;
    roundRect(cx - 150, 14, 300, 46, 10, 'rgba(0,0,0,0.45)');
    text(isNight(state.time) ? '☾' : '☀', cx - 132, 46, 24, isNight(state.time) ? '#cfd6ff' : PALETTE.gold, 'left');
    text(`DAY ${state.day}`, cx - 100, 36, 22, PALETTE.text, 'left', 'bold ');
    text(clockText(state.time), cx - 100, 54, 15, PALETTE.muted, 'left');
    const progX = cx + 42;
    roundRect(progX, 30, 92, 8, 4, 'rgba(255,255,255,0.25)');
    const dayFrac = state.time;
    roundRect(progX, 30, 92 * dayFrac, 8, 4, isNight(state.time) ? '#7a86c8' : PALETTE.gold);
    text(isNight(state.time) ? 'NIGHT' : 'DAY', progX + 46, 54, 13, PALETTE.muted, 'center', 'bold ');
    // Top-right: score, mute and run stats.
    text(`SCORE ${state.score}`, FIELD.width - 24, 34, 22, PALETTE.text, 'right', 'bold ');
    text(muted ? 'MUTED (M)' : 'SOUND ON (M)', FIELD.width - 24, 56, 13, PALETTE.muted, 'right');
    text(`Gathered ${state.gathered} · Built ${state.built} · Wolves slain ${state.kills}`, FIELD.width - 24, 78, 13, PALETTE.muted, 'right');
    // Wolf warning.
    if (state.wolves.length > 0) {
      const warn = state.wolves.length === 1 ? 'A WOLF IS HUNTING YOU!' : `${state.wolves.length} WOLVES ARE HUNTING YOU!`;
      const pulse = 0.65 + 0.35 * Math.sin(state.elapsed * 6);
      text(warn, cx, 84, 20, rgba('#ff5340', pulse), 'center', 'bold ');
    }
    // Message toast.
    if (state.message) {
      const w = Math.min(760, 24 + state.message.length * 9);
      roundRect(cx - w / 2, 92, w, 34, 10, 'rgba(0,0,0,0.6)');
      text(state.message, cx, 115, 17, PALETTE.gold, 'center');
    }
    // Bottom-centre: inventory hotbar.
    const slots = [
      { label: 'WOOD', n: state.inv.wood, color: '#8a6238', draw: (x, y) => { rect(x - 10, y - 4, 20, 8, '#8a6238'); rect(x - 10, y + 4, 20, 8, '#6b4a2b'); } },
      { label: 'STONE', n: state.inv.stone, color: '#8d9299', draw: (x, y) => { circle(x, y, 9, '#8d9299'); circle(x - 3, y - 3, 4, '#b9bec6'); } },
      { label: 'BERRY', n: state.inv.berry, color: '#d43d5e', draw: (x, y) => { circle(x - 5, y, 6, '#d43d5e'); circle(x + 5, y, 6, '#d43d5e'); circle(x, y - 6, 6, '#e86a8a'); } },
      { label: 'MEAT', n: state.inv.meat, color: '#e8907a', draw: (x, y) => { context.fillStyle = '#e8907a'; context.beginPath(); context.ellipse(x, y, 11, 8, 0, 0, Math.PI * 2); context.fill(); circle(x + 11, y - 5, 4, '#f2f5f0'); circle(x + 13, y + 3, 4, '#f2f5f0'); } },
      { label: 'COOKED', n: state.inv.cooked, color: '#a06a35', draw: (x, y) => { context.fillStyle = '#a06a35'; context.beginPath(); context.ellipse(x, y, 11, 8, 0, 0, Math.PI * 2); context.fill(); context.strokeStyle = '#f2f5f0'; context.lineWidth = 3; context.beginPath(); context.moveTo(x + 10, y - 4); context.lineTo(x + 16, y - 10); context.moveTo(x + 10, y + 4); context.lineTo(x + 16, y + 10); context.stroke(); } },
    ];
    const slotW = 64;
    const slotH = 64;
    const totalW = slots.length * slotW + (slots.length - 1) * 8;
    let sx = cx - totalW / 2;
    const sy = FIELD.height - slotH - 30;
    for (const slot of slots) {
      roundRect(sx, sy, slotW, slotH, 10, 'rgba(0,0,0,0.55)');
      context.strokeStyle = 'rgba(255,255,255,0.25)';
      context.lineWidth = 1;
      context.beginPath();
      context.roundRect(sx, sy, slotW, slotH, 10);
      context.stroke();
      slot.draw(sx + slotW / 2, sy + 26);
      text(String(slot.n), sx + slotW - 8, sy + slotH - 8, 18, PALETTE.text, 'right', 'bold ');
      text(slot.label, sx + slotW / 2, sy + slotH + 14, 11, PALETTE.muted, 'center', 'bold ');
      sx += slotW + 8;
    }
    // Bottom-left: build recipes and controls (kept short so they never reach the hotbar).
    text('[1] Campfire 5w 3s · [2] Wall 4w · [3] Workbench 6w 2s', 24, FIELD.height - 46, 14, PALETTE.text, 'left');
    text('WASD move · Click/E harvest · Q eat · C cook · P pause', 24, FIELD.height - 24, 14, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    roundRect(x, y, PANEL.width, height, 16, rgba(PALETTE.panel, 0.94));
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 76, 46, PALETTE.text, 'center', 'bold ');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Gather wood, stone and berries. Build a campfire before dark.',
    'Wolves hunt at night — stay near your fire, or fight with your axe.',
    'Eat (Q) to keep hunger up. Cook raw meat at a campfire (C).',
    'Move with WASD or arrows. Click or press E to harvest and fight.',
    'Build: [1] Campfire  [2] Wall  [3] Workbench (+1 harvest nearby)',
    '',
  ];
  const PAUSED_LINES = ['The wolves will wait for you.'];
  const OVER_LINES = ['', '', '', ''];

  /** Paint one frame: the world, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawWorld(state);
    drawNight(state);
    // Stars over the darkened world at night.
    const daylight = daylightAt(state.time);
    if (daylight < 0.5) {
      const alpha = Math.min(1, (0.5 - daylight) * 2.5);
      for (const s of state.stars) {
        const tw = 0.5 + 0.5 * Math.sin(state.elapsed * 2 + s.tw);
        context.fillStyle = `rgba(255,255,255,${(alpha * tw).toFixed(2)})`;
        context.fillRect(s.x, s.y, s.r, s.r);
      }
    }
    // Wolves give themselves away in the dark: a faint red glow and glowing eyes, drawn
    // over the night overlay so the threat stays visible.
    if (state.wolves.length > 0) {
      for (const w of state.wolves) {
        const x = w.x - state.camera.x;
        const y = w.y - state.camera.y;
        const glow = context.createRadialGradient(x, y, 4, x, y, 34);
        glow.addColorStop(0, 'rgba(255,60,40,0.16)');
        glow.addColorStop(1, 'rgba(255,60,40,0)');
        context.fillStyle = glow;
        context.beginPath();
        context.arc(x, y, 34, 0, Math.PI * 2);
        context.fill();
        const dir = w.flee ? -1 : 1;
        const pulse = 0.7 + 0.3 * Math.sin(state.elapsed * 5 + w.phase);
        context.fillStyle = `rgba(255,70,50,${pulse.toFixed(2)})`;
        circle(x + 20 * dir - 3.5, y - 11, 2.6, `rgba(255,70,50,${pulse.toFixed(2)})`);
        circle(x + 20 * dir + 3.5, y - 11, 2.6, `rgba(255,70,50,${pulse.toFixed(2)})`);
      }
    }
    if (screen === SCREEN_TITLE) {
      context.fillStyle = 'rgba(6,10,18,0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      TITLE_LINES[5] = best > 0 ? `Best run: survived ${best} day${best === 1 ? '' : 's'}` : 'Your first night in the wilds awaits.';
      drawPanel('EMBERWILD', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, muted);
    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(6,10,18,0.5)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      context.fillStyle = 'rgba(6,10,18,0.6)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      const days = state.day;
      OVER_LINES[0] = `You survived ${days} day${days === 1 ? '' : 's'} — ${state.overReason === 'starved' ? 'hunger got you' : 'the wolves got you'}.`;
      OVER_LINES[1] = `Score ${state.score} · Gathered ${state.gathered} · Built ${state.built} · Wolves slain ${state.kills}`;
      OVER_LINES[2] = `Best run: ${Math.max(best, days)} day${Math.max(best, days) === 1 ? '' : 's'}`;
      OVER_LINES[3] = '';
      drawPanel('The wilds claim another', OVER_LINES, 'Press Space or click to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view: () => view };
}
