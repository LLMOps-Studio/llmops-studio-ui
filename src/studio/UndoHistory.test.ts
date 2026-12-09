import { UndoHistory } from './UndoHistory';

describe('undo history', () => {
  it('undoes and redoes in order', () => {
    const history = new UndoHistory();
    history.push('a');
    history.push('b');
    history.push('c');

    expect(history.undo()).toBe('b');
    expect(history.undo()).toBe('a');
    expect(history.undo()).toBeNull();
    expect(history.redo()).toBe('b');
    expect(history.redo()).toBe('c');
    expect(history.redo()).toBeNull();
  });

  it('adds nothing for the same state and drops redo after a new state', () => {
    const history = new UndoHistory();
    history.push('a');
    history.push('a');
    expect(history.canUndo).toBe(false);
    history.push('b');
    history.undo();
    history.push('c');

    expect(history.canRedo).toBe(false);
    expect(history.undo()).toBe('a');
  });

  it('keeps the newest states up to the limit', () => {
    const history = new UndoHistory(3);
    ['a', 'b', 'c', 'd'].forEach((state) => history.push(state));

    expect(history.undo()).toBe('c');
    expect(history.undo()).toBe('b');
    expect(history.undo()).toBeNull();
  });

  it('reads the shortcuts', () => {
    const key = (init: KeyboardEventInit) => UndoHistory.shortcut(new KeyboardEvent('keydown', init));
    expect(key({ key: 'z', ctrlKey: true })).toBe('undo');
    expect(key({ key: 'z', metaKey: true })).toBe('undo');
    expect(key({ key: 'Z', ctrlKey: true, shiftKey: true })).toBe('redo');
    expect(key({ key: 'y', ctrlKey: true })).toBe('redo');
    expect(key({ key: 'z' })).toBeNull();
  });

  it('leaves text fields to the browser', () => {
    expect(UndoHistory.inTextField(document.createElement('input'))).toBe(true);
    expect(UndoHistory.inTextField(document.createElement('textarea'))).toBe(true);
    expect(UndoHistory.inTextField(document.createElement('div'))).toBe(false);
  });
});
