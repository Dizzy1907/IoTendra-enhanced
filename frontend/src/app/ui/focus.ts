import { trapIndex } from './keys';

// Tab stops only: tabindex="-1" (e.g. unselected segments of a radio group) is skipped.
const FOCUSABLE = ['a[href]', 'button:not([disabled])', 'input:not([disabled])', 'select:not([disabled])', 'textarea:not([disabled])', '[tabindex]']
  .map(s => `${s}:not([tabindex="-1"])`)
  .join(', ');

export function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => el.offsetParent !== null || el === document.activeElement);
}

/** Keeps Tab inside `root`. Call from a keydown handler; returns true when it moved focus. */
export function trapTab(root: HTMLElement, e: KeyboardEvent): boolean {
  if (e.key !== 'Tab') return false;
  const list = focusables(root);
  const next = trapIndex(list.indexOf(document.activeElement as HTMLElement), list.length, e.shiftKey);
  if (next === null) return false;
  e.preventDefault();
  list[next].focus();
  return true;
}

/** Focus restore that survives the opener having been removed. */
export function restoreFocus(el: Element | null): void {
  if (el instanceof HTMLElement && el.isConnected) el.focus();
}
