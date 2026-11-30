// Pure logic, no runtime imports (tested with node --test).

export type NavPath = 'home' | 'scenes' | 'rules' | 'activity' | 'settings';

export interface NavItem {
  path: NavPath;
  label: string;
  /** A ui-icon name. */
  icon: string;
}

const EVERYONE: NavItem[] = [
  { path: 'home', label: 'Home', icon: 'home' },
  { path: 'scenes', label: 'Scenes', icon: 'scenes' },
];

const ADMIN_ONLY: NavItem[] = [
  { path: 'rules', label: 'Rules', icon: 'rules' },
  { path: 'activity', label: 'Activity', icon: 'activity' },
  { path: 'settings', label: 'Settings', icon: 'settings' },
];

/** Pages shown in the top bar / tab bar. Mirrors the route guards: only Admin passes adminGuard. */
export function navItemsFor(role: string): NavItem[] {
  return role === 'Admin' ? [...EVERYONE, ...ADMIN_ONLY] : [...EVERYONE];
}
