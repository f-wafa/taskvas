export const THEME_STORAGE_KEY = 'taskvas.theme';
export const THEMES = ['dark', 'light'];
export const THEME_COLORS = { dark: '#0a0a0b', light: '#f2eee5' };

export function normalizeTheme(value) {
  return value === 'light' || value === 'dark' ? value : null;
}

export function resolveTheme(stored, prefersLight = false) {
  return normalizeTheme(stored) || (prefersLight ? 'light' : 'dark');
}

export function nextTheme(theme) {
  return normalizeTheme(theme) === 'light' ? 'dark' : 'light';
}

export function applyTheme(theme, { root = document.documentElement, meta = null } = {}) {
  const resolved = normalizeTheme(theme) || 'dark';
  if (root && root.dataset) root.dataset.theme = resolved;
  if (meta) meta.setAttribute('content', THEME_COLORS[resolved]);
  return resolved;
}
