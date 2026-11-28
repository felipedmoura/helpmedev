import { useState } from 'react';

/**
 * Returns an animation class that restarts every time `value` changes to a
 * non-empty string. Two identical keyframes (flash-a / flash-b) are swapped so the
 * browser replays the animation. The state is derived during render, so there is
 * no effect and no timer to clean up.
 */
export function useFlashOnChange(value: string): string | undefined {
  const [state, setState] = useState({ value, ticks: 0 });

  if (state.value !== value) {
    setState({ value, ticks: value === '' ? state.ticks : state.ticks + 1 });
  }

  if (state.ticks === 0) {
    return undefined;
  }

  return state.ticks % 2 === 0 ? 'animate-flash-a' : 'animate-flash-b';
}
