// Input: keyboard (arrows or WASD to drive, Enter to start, P to pause,
// R to restart, M to mute) plus mouse clicks on the canvas buttons.
// The game reads a plain state object each frame; nothing here knows
// about racing, only about keys and clicks.

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    // Edge-triggered actions, consumed by the game loop each frame.
    pressed: { enter: false, pause: false, restart: false, mute: false },
    // Last click in canvas pixels, consumed the same way.
    click: null,
  };

  const down = (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      input[action] = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'Enter') input.pressed.enter = true;
    if (e.code === 'KeyP') input.pressed.pause = true;
    if (e.code === 'KeyR') input.pressed.restart = true;
    if (e.code === 'KeyM') input.pressed.mute = true;
    if (e.code === 'Space') {
      input.pressed.enter = true;
      e.preventDefault();
    }
  };
  const up = (e) => {
    const action = KEYMAP[e.code];
    if (action) input[action] = false;
  };
  const onClick = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('click', onClick);

  // Driving input in the shape car physics expects.
  input.drive = () => ({
    throttle: input.up ? 1 : 0,
    brake: input.down ? 1 : 0,
    steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
  });
  // Clear the edge-triggered bits after the frame has read them.
  input.consume = () => {
    input.pressed.enter = false;
    input.pressed.pause = false;
    input.pressed.restart = false;
    input.pressed.mute = false;
    input.click = null;
  };
  return input;
}
