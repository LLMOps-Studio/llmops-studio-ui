import { useSyncExternalStore } from 'react';

export type ThemeName = 'dark' | 'light';

/**
 * The colour theme of the app. Dark is the default; the choice is kept in
 * the browser. <html data-theme> selects the variables of index.css, and the
 * `dark` class keeps Tailwind's dark variant in step.
 */
export class Theme {
  static readonly STORAGE_KEY = 'evenbeam.theme';
  private static listeners = new Set<() => void>();

  static current(): ThemeName {
    return window.localStorage.getItem(Theme.STORAGE_KEY) === 'light' ? 'light' : 'dark';
  }

  /** Puts the stored theme on <html>. Call it before the first render. */
  static apply(name: ThemeName = Theme.current()): void {
    const root = document.documentElement;
    root.dataset.theme = name;
    root.classList.toggle('dark', name === 'dark');
  }

  static set(name: ThemeName): void {
    window.localStorage.setItem(Theme.STORAGE_KEY, name);
    Theme.apply(name);
    Theme.listeners.forEach((listener) => listener());
  }

  static toggle(): void {
    Theme.set(Theme.current() === 'dark' ? 'light' : 'dark');
  }

  static subscribe(listener: () => void): () => void {
    Theme.listeners.add(listener);
    return () => Theme.listeners.delete(listener);
  }
}

/** The current theme; the component renders again when it changes. */
export function useTheme(): ThemeName {
  return useSyncExternalStore(Theme.subscribe, Theme.current, () => 'dark');
}
