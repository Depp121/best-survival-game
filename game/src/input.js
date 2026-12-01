// Keyboard and pointer input. Held keys give a movement direction; one-shot presses (start,
// pause, eat, cook, build, use) are queued as flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. A mouse click is a "use" aimed at
// a point in field (viewport) coordinates; the world converts it with its camera.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let usePoint = null;
  let useKey = false;
  let eat = false;
  let cook = false;
  let build = 0;
  let muted = false;
  let mouse = { x: 0, y: 0 };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) useKey = true;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) eat = true;
    } else if (event.code === 'KeyC') {
      if (!event.repeat) cook = true;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) build = 1;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) build = 2;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) build = 3;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) muted = true;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    usePoint = { x: mouse.x, y: mouse.y };
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  return {
    /** Movement direction, each component -1, 0 or 1. */
    move() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A click point (canvas CSS pixels) since the last call, or null. */
    takeUsePoint() {
      const point = usePoint;
      usePoint = null;
      return point;
    },
    /** Whether E was pressed since the last call. */
    takeUseKey() {
      const taken = useKey;
      useKey = false;
      return taken;
    },
    takeEat() {
      const taken = eat;
      eat = false;
      return taken;
    },
    takeCook() {
      const taken = cook;
      cook = false;
      return taken;
    },
    /** 1 campfire, 2 wall, 3 workbench, or 0. */
    takeBuild() {
      const taken = build;
      build = 0;
      return taken;
    },
    takeMute() {
      const taken = muted;
      muted = false;
      return taken;
    },
    /** Last known mouse position in canvas CSS pixels. */
    mouse() {
      return mouse;
    },
  };
}
