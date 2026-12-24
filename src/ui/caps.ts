import type { Button } from '../pad';

/** Pictures of controller buttons, and hints that follow whatever is being played with: both are in the page, style.css shows the one that fits. */
const MARK: Partial<Record<Button, string>> = { cross: 'M7 7l10 10M17 7 7 17', circle: 'M12 5.800a6.200 6.200 0 1 0 .01 0z', square: 'M6.800 6.800h10.400v10.400H6.800z', triangle: 'M12 5.500 18.500 16.700h-13z' };
const TURN: Partial<Record<Button, number>> = { up: 0, right: 90, down: 180, left: 270 }, NAME: Partial<Record<Button | 'ls' | 'rs', string>> = { ls: 'L', rs: 'R', options: 'Options', touchpad: 'Touchpad' };
export function cap(b: Button | 'ls' | 'rs'): string {
  const mark = MARK[b as Button], turn = TURN[b as Button];
  if (mark) return `<samp class="cap round c-${b}"><svg viewBox="0 0 24 24" aria-label="${b}"><path d="${mark}"/></svg></samp>`;
  if (turn !== undefined) return `<samp class="cap round"><svg viewBox="0 0 24 24" aria-label="${b}"><path class="cross" d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/><path class="arm" transform="rotate(${turn} 12 12)" d="M12 0l5 6-2 0 0 4-3 3-3-3 0-4-2 0z"/></svg></samp>`;
  return `<samp class="cap${b === 'ls' || b === 'rs' ? ' tilt' : ''}">${NAME[b] ?? b.toUpperCase()}</samp>`;
}
export const either = (hands: string, pad: string) => `<samp class="ifhands">${hands}</samp><samp class="ifpad">${pad}</samp>`;
/** Is the controller in use? */ export const padded = () => document.documentElement.classList.contains('gamepad');
