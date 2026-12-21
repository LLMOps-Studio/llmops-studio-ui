import { useSyncExternalStore } from 'react';

/** Whether the small ? icons show next to figures; the ? menu turns them on and off. */
export class HelpIcons {
  static readonly HIDDEN_KEY = 'evenbeam.help-icons.hidden';
  private static listeners = new Set<() => void>();

  static isShown(): boolean {
    return window.localStorage.getItem(HelpIcons.HIDDEN_KEY) !== '1';
  }

  static toggle(): void {
    if (HelpIcons.isShown()) window.localStorage.setItem(HelpIcons.HIDDEN_KEY, '1');
    else window.localStorage.removeItem(HelpIcons.HIDDEN_KEY);
    HelpIcons.listeners.forEach((listener) => listener());
  }

  static subscribe(listener: () => void): () => void {
    HelpIcons.listeners.add(listener);
    return () => HelpIcons.listeners.delete(listener);
  }
}

export function useHelpIcons(): boolean {
  return useSyncExternalStore(HelpIcons.subscribe, HelpIcons.isShown, () => true);
}
