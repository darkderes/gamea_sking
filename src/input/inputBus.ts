import type { InputState } from '../game/types';

/** Virtual (on-screen) controls write here; the game loop merges it with keyboard/gamepad. */
export const touchInput = {
  left: false,
  right: false,
  up: false,
  down: false,
  jumpHeld: false,
  /** Set on press, consumed by the game loop */
  jumpPressed: false,
};

export function resetTouchInput(): void {
  touchInput.left = false;
  touchInput.right = false;
  touchInput.up = false;
  touchInput.down = false;
  touchInput.jumpHeld = false;
  touchInput.jumpPressed = false;
}

const DEADZONE = 0.3;
let prevGamepadJump = false;

/** Read the first connected gamepad (standard mapping) into a partial input. */
export function pollGamepad(): Pick<InputState, 'left' | 'right' | 'up' | 'down' | 'jumpHeld' | 'jumpPressed'> {
  const result = { left: false, right: false, up: false, down: false, jumpHeld: false, jumpPressed: false };
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return result;

  const pad = Array.from(navigator.getGamepads()).find((p): p is Gamepad => !!p && p.connected);
  if (!pad) {
    prevGamepadJump = false;
    return result;
  }

  const axisX = pad.axes[0] ?? 0;
  const axisY = pad.axes[1] ?? 0;
  const btn = (i: number) => !!pad.buttons[i]?.pressed;

  result.left = axisX < -DEADZONE || btn(14);
  result.right = axisX > DEADZONE || btn(15);
  result.up = axisY < -DEADZONE || btn(12) || btn(7); // right trigger = tuck
  result.down = axisY > DEADZONE || btn(13) || btn(6); // left trigger = brake
  const jump = btn(0) || btn(1);
  result.jumpHeld = jump;
  result.jumpPressed = jump && !prevGamepadJump;
  prevGamepadJump = jump;
  return result;
}

export function gamepadStartPressed(): boolean {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return false;
  const pad = Array.from(navigator.getGamepads()).find((p): p is Gamepad => !!p && p.connected);
  return !!pad && !!pad.buttons[9]?.pressed;
}
