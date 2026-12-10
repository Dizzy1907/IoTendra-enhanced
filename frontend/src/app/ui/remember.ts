// Small "remember this on this device" helpers (filters, tabs, folded groups). Storage can be blocked or full, so every call is guarded.

export function recall<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem('iotendra.' + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function remember(key: string, value: unknown): void {
  try {
    localStorage.setItem('iotendra.' + key, JSON.stringify(value));
  } catch {
    /* private window or full storage: the page works, it just forgets */
  }
}
