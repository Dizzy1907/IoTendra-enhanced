// Pure keyboard helpers for the UI kit. Import-free so `node --test` can load them directly.

/**
 * Roving index for a radio group: arrows move (and wrap), Home/End jump.
 * Returns null for keys the group does not handle.
 */
export function rovingIndex(current: number, key: string, length: number): number | null {
  if (length <= 0) return null;
  const from = current < 0 || current >= length ? 0 : current;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (from + 1) % length;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (from - 1 + length) % length;
    case 'Home':
      return 0;
    case 'End':
      return length - 1;
    default:
      return null;
  }
}

/**
 * Focus trap step: given the focusable count, the index of the focused element
 * (-1 when focus is outside the list) and Shift, returns the index to focus,
 * or null when the browser's own Tab handling is fine.
 */
export function trapIndex(focused: number, count: number, shift: boolean): number | null {
  if (count === 0) return null;
  if (focused === -1) return shift ? count - 1 : 0;
  if (shift && focused === 0) return count - 1;
  if (!shift && focused === count - 1) return 0;
  return null;
}
