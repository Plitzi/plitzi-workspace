import { setDiagnostics } from '@codemirror/lint';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';

import { overviewRuler, rulerEntries, rulerMarks } from './overviewRuler';

import type { RulerEntry } from './overviewRuler';
import type { Diagnostic } from '@codemirror/lint';

const LINES = 200;
const doc = Array.from({ length: LINES }, (_, index) => `const line${String(index + 1)} = ${String(index)};`).join(
  '\n'
);

const views: EditorView[] = [];

const editorWith = (diagnostics: Diagnostic[], entries: RulerEntry[] = []) => {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const view = new EditorView({
    state: EditorState.create({ doc, extensions: [overviewRuler, rulerEntries.of(() => entries)] }),
    parent
  });
  view.dispatch(setDiagnostics(view.state, diagnostics));
  views.push(view);

  return view;
};

/** Where a line starts: the same in every editor of this document. */
const at = (line: number) => EditorState.create({ doc }).doc.line(line).from;

const marksOf = (view: EditorView) => [...view.dom.querySelectorAll<HTMLElement>('.cm-overviewRuler-mark')];

afterEach(() => {
  views.splice(0).forEach(view => {
    view.dom.parentElement?.remove();
    view.destroy();
  });
});

describe('the overview ruler of the functions editor', () => {
  it('marks every problem where it is in the whole file, from the top', () => {
    const view = editorWith([
      { from: at(1), to: at(1) + 5, severity: 'error', message: 'first' },
      { from: at(101), to: at(101) + 5, severity: 'warning', message: 'middle' }
    ]);
    const marks = rulerMarks(view);

    expect(marks.map(mark => mark.severity).sort()).toEqual(['error', 'warning']);
    expect(marks.find(mark => mark.severity === 'error')?.top).toBe(0);
    expect(marks.find(mark => mark.severity === 'warning')?.top).toBeCloseTo(50, 0);
    expect(marksOf(view).map(mark => mark.className)).toEqual(
      expect.arrayContaining(['cm-overviewRuler-mark cm-overviewRuler-error'])
    );
  });

  it('draws problems on the same line as one mark, the worst showing and every message in its title', () => {
    const view = editorWith([
      { from: at(40), to: at(40) + 2, severity: 'warning', message: 'unused' },
      { from: at(40) + 6, to: at(40) + 9, severity: 'error', message: 'wrong type' }
    ]);

    expect(marksOf(view)).toHaveLength(1);
    expect(marksOf(view)[0]?.className).toContain('cm-overviewRuler-error');
    expect(marksOf(view)[0]?.title).toBe('unused\nwrong type');
  });

  it('goes to the problem when its mark is clicked', () => {
    const view = editorWith([{ from: at(150), to: at(150) + 3, severity: 'error', message: 'here' }]);
    marksOf(view)[0]?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

    expect(view.state.selection.main.head).toBe(at(150));
  });

  it('follows the problems as they change, and draws nothing once they are fixed', () => {
    const view = editorWith([{ from: at(10), to: at(10) + 3, severity: 'error', message: 'x' }]);

    expect(marksOf(view)).toHaveLength(1);
    view.dispatch(setDiagnostics(view.state, []));
    expect(marksOf(view)).toHaveLength(0);
  });

  it('marks the code’s entries in a lane of their own, beside the problems, the picked one brighter', () => {
    const view = editorWith(
      [{ from: at(100), to: at(100) + 3, severity: 'warning', message: 'unused' }],
      [
        { from: at(100), kind: 'task', title: 'Read', selected: true },
        { from: at(150), kind: 'job', title: 'train', selected: false }
      ]
    );
    const entries = [...view.dom.querySelectorAll<HTMLElement>('.cm-overviewRuler-entry')];

    expect(entries.map(entry => [entry.className, entry.title])).toEqual([
      ['cm-overviewRuler-entry cm-overviewRuler-job', 'Job train'],
      ['cm-overviewRuler-entry cm-overviewRuler-task cm-overviewRuler-selected', 'Task Read']
    ]);
    // A problem on the same line as a task is still drawn: the lanes never cover each other.
    expect(marksOf(view)).toHaveLength(1);
  });

  it('goes to an entry’s code when its mark is clicked', () => {
    const view = editorWith([], [{ from: at(120), kind: 'route', title: 'GET /a', selected: false }]);
    view.dom.querySelector('.cm-overviewRuler-entry')?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

    expect(view.state.selection.main.head).toBe(at(120));
  });

  it('leaves the editor as it found it when it goes', () => {
    const view = editorWith([]);
    expect(view.dom.querySelector('.cm-overviewRuler')).not.toBeNull();
    view.destroy();
    expect(view.dom.querySelector('.cm-overviewRuler')).toBeNull();
  });
});
