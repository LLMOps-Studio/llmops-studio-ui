/**
 * Snapshots of the canvas for undo and redo. A snapshot is a string, so two
 * equal states are one entry. A new snapshot after an undo drops the redo
 * entries, as in a text editor.
 */
export class UndoHistory {
  private entries: string[] = [];
  private index = -1;

  constructor(private readonly limit = 100) {}

  /** Records the state; the same state as the current one adds nothing. */
  push(snapshot: string): void {
    if (this.entries[this.index] === snapshot) return;
    this.entries = [...this.entries.slice(0, this.index + 1), snapshot].slice(-this.limit);
    this.index = this.entries.length - 1;
  }

  undo(): string | null {
    if (!this.canUndo) return null;
    this.index -= 1;
    return this.entries[this.index];
  }

  redo(): string | null {
    if (!this.canRedo) return null;
    this.index += 1;
    return this.entries[this.index];
  }

  get current(): string | null {
    return this.entries[this.index] ?? null;
  }

  get canUndo(): boolean {
    return this.index > 0;
  }

  get canRedo(): boolean {
    return this.index < this.entries.length - 1;
  }

  /** Forgets all states, e.g. when another workflow opens. */
  reset(): void {
    this.entries = [];
    this.index = -1;
  }

  /** Ctrl+Z / Cmd+Z undo; Ctrl+Shift+Z, Cmd+Shift+Z and Ctrl+Y redo. */
  static shortcut(event: KeyboardEvent): 'undo' | 'redo' | null {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return null;
    const key = event.key.toLowerCase();
    if (key === 'z') return event.shiftKey ? 'redo' : 'undo';
    if (key === 'y' && !event.shiftKey) return 'redo';
    return null;
  }

  /** A text field keeps the browser's own undo. */
  static inTextField(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
  }
}
