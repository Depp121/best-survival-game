// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// viewport; the world itself is larger (2560x1440) and the camera follows the player, so no
// rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

export const WORLD = { width: 2560, height: 1440 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds for one full day/night cycle. */
export const DAY_LENGTH = 150;

/** Time-of-day fractions: 0.00 dawn, 0.58 dusk begins, 0.66 night, 0.94 dawn begins. */
export const DAY = { duskStart: 0.58, nightStart: 0.66, dawnStart: 0.94 };

export const PLAYER = {
  radius: 16,
  speed: 235,
  maxHp: 100,
  maxHunger: 100,
  /** Hunger lost per second. 100 hunger lasts about six minutes of play. */
  hungerDrain: 0.28,
  /** Health lost per second while starving (hunger at zero). */
  starveDps: 2,
  /** Health regained per second standing near a lit campfire at night. */
  firesideRegen: 2.5,
  axeDamage: 34,
  axeRange: 118,
  harvestRange: 128,
  invulnerable: 0.7,
};

export const HARVEST = {
  treeHits: 3,
  woodPerHit: 2,
  treeBonus: 2,
  rockHits: 3,
  stonePerHit: 2,
  rockBonus: 2,
  berriesPerBush: 3,
  bushRegrowSeconds: 30,
  treeRespawnSeconds: 45,
  rockRespawnSeconds: 60,
};

export const FOOD = {
  berryHunger: 14,
  cookedHunger: 42,
  cookedHeal: 6,
};

/** Build recipes: what each structure costs. */
export const BUILD = {
  fire: { wood: 5, stone: 3, label: 'Campfire' },
  wall: { wood: 4, stone: 0, label: 'Wooden wall' },
  bench: { wood: 6, stone: 2, label: 'Workbench' },
};

export const FIRE = {
  lightRadius: 280,
  /** Wolves keep at least this far from a lit campfire. */
  wolfKeepAway: 210,
  warmthRadius: 210,
  fuelSeconds: 240,
  refuelWood: 2,
};

export const WOLF = {
  hp: 60,
  speed: 168,
  damage: 10,
  attackRange: 40,
  attackCooldown: 1.0,
  meatDrop: 2,
  /** Wolves spawned per night: 2 + floor((day - 1) / 2), capped. */
  perNightBase: 2,
  perNightMax: 4,
};

export const WORLD_GEN = {
  trees: 34,
  rocks: 20,
  bushes: 18,
  grassTufts: 420,
  flowers: 40,
  stars: 90,
};

export const PALETTE = {
  backdrop: '#0c1420',
  grassDay: '#5d9b4a',
  grassDusk: '#7a7a48',
  grassNight: '#1d2f22',
  dirt: '#8a6b46',
  skyDay: '#87bfe8',
  skyDusk: '#e8804f',
  skyNight: '#0a1026',
  skyDawn: '#e8a06a',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f7a33',
  treeLeafLight: '#4da34d',
  rock: '#8d9299',
  rockDark: '#6e7278',
  berry: '#d43d5e',
  bush: '#2c6e31',
  playerSkin: '#f0c08a',
  playerTunic: '#3f7d4e',
  playerHat: '#7a5230',
  wolf: '#5d6068',
  wolfDark: '#43464d',
  wolfEye: '#ff5340',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireEdge: '#e8481e',
  wall: '#8a6238',
  bench: '#a67c52',
  panel: '#1d2634',
  panelEdge: '#3a4a61',
  text: '#f2f5f0',
  muted: '#a9b4a4',
  gold: '#f2c94c',
  heart: '#e8485a',
  heartEmpty: '#3a2b30',
  hunger: '#f08c2e',
  danger: '#ff5340',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'emberwild.best-days';
