import { describe, expect, it } from 'vitest';

import { shortcutGroups } from './helpers';

const labels = (designs: boolean): string[] =>
  shortcutGroups(designs).flatMap(group => group.shortcuts.map(shortcut => shortcut.label));

describe('the shortcuts listed', () => {
  it('are those that work for the person: none that changes the design for who may not', () => {
    expect(labels(true)).toEqual(expect.arrayContaining(['Paste', 'Delete the selected element', 'Undo']));

    const reader = labels(false);
    expect(reader).toEqual(expect.arrayContaining(['Copy the selected element', 'Undo']));
    expect(reader.filter(label => /Paste|Delete|Duplicate|property/.test(label))).toEqual([]);
    expect(shortcutGroups(false).every(group => group.shortcuts.length > 0)).toBe(true);
  });
});
