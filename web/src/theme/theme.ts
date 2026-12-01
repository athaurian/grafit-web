export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "grafit:theme";

export function parseTheme(value: string | null): Theme | null {
  return value === "light" || value === "dark" ? value : null;
}

export function themeFromSystem(lightPreferred: boolean): Theme {
  return lightPreferred ? "light" : "dark";
}

export function resolveTheme(
  stored: string | null,
  lightPreferred: boolean,
): Theme {
  return parseTheme(stored) ?? themeFromSystem(lightPreferred);
}

export function readStoredTheme(): string | null {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeStoredTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The selected theme still applies for this session.
  }
}

export function prefersLight(): boolean {
  return window.matchMedia("(prefers-color-scheme: light)").matches;
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}
