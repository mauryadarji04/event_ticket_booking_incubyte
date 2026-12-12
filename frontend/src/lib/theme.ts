export type ThemeScheme = 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';

function systemScheme(): ThemeScheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function readStoredScheme(): ThemeScheme | null {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

export function resolveScheme(stored: ThemeScheme | null = readStoredScheme()): ThemeScheme {
  return stored ?? systemScheme();
}

export function applyColorSchemeMeta(stored: ThemeScheme | null): void {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'color-scheme';
    document.head.appendChild(meta);
  }
  meta.content = stored ?? 'light dark';
}

export function toggleColorScheme(): ThemeScheme {
  const current = resolveScheme();
  const target: ThemeScheme = current === 'dark' ? 'light' : 'dark';
  const sys = systemScheme();

  if (target === sys) {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable */ }
    applyColorSchemeMeta(null);
  } else {
    try { localStorage.setItem(STORAGE_KEY, target); } catch { /* storage unavailable */ }
    applyColorSchemeMeta(target);
  }
  return target;
}
