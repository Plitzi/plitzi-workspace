import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { overviewRuler } from './overviewRuler';
import { markKeyOf, setSourceMarks, sourceMarks } from './sourceMarks';

import type { SourceMark, SourceMarksHandlers } from './sourceMarks';

const CODE = `export default defineFunctions({
  tasks: [
    {
      namespace: 'shop',
      action: 'read',
      run: async () => 1
    }
  ],
  jobs: { train: { run: async () => 2 } }
});
`;

const startOf = (text: string) => CODE.indexOf(text);
const task: SourceMark = {
  kind: 'task',
  name: 'shop.read',
  title: 'Read',
  from: startOf('    {'),
  to: startOf('  ],') - 1,
  lens: { of: 'task', cpu: '100 ms', cpuAsked: false, size: 'Small', usedBy: 2, saved: true }
};
const job: SourceMark = {
  kind: 'job',
  name: 'train',
  title: 'train',
  from: startOf('train'),
  to: startOf('train') + 30
};
const lensedJob: SourceMark = { ...job, lens: { of: 'job', limit: 'Runs up to 1 h', saved: false } };
const route: SourceMark = {
  kind: 'route',
  name: 'GET /a',
  title: 'GET /a',
  from: startOf('jobs'),
  to: startOf('jobs') + 4,
  lens: { of: 'route', address: 'GET /fn/a', path: '/fn/a' }
};

const views: EditorView[] = [];

const editorWith = (marks: SourceMark[], selected = '') => {
  const handlers: { current: SourceMarksHandlers } = { current: { onPick: vi.fn(), onLens: vi.fn() } };
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const view = new EditorView({
    state: EditorState.create({ doc: CODE, extensions: [overviewRuler, sourceMarks(handlers)] }),
    parent
  });
  view.dispatch({ effects: setSourceMarks.of({ marks, selected }) });
  views.push(view);

  return { view, handlers };
};

afterEach(() => {
  views.splice(0).forEach(view => {
    view.dom.parentElement?.remove();
    view.destroy();
  });
});

describe('the code the Functions panel lists, shown in the editor', () => {
  it('marks where each task and job starts, in the gutter, and shows the one picked there', () => {
    const { view, handlers } = editorWith([task, job]);
    const markers = [...view.dom.querySelectorAll<HTMLElement>('.cm-sourceMarker')];

    expect(markers.map(marker => marker.className)).toEqual([
      expect.stringContaining('cm-sourceMarker-task'),
      expect.stringContaining('cm-sourceMarker-job')
    ]);
    markers[1]?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(handlers.current.onPick).toHaveBeenCalledWith('job', 'train');
  });

  it('bands every line of the selected entry’s code, and none of the others', () => {
    const { view } = editorWith([task, job], markKeyOf(task));
    const banded = [...view.dom.querySelectorAll('.cm-line.cm-sourceSelected')].map(line => line.textContent);

    expect(banded).toEqual([
      '    {',
      "      namespace: 'shop',",
      "      action: 'read',",
      '      run: async () => 1',
      '    }'
    ]);
    expect(view.dom.querySelector('.cm-sourceMarker-selected')?.className).toContain('cm-sourceMarker-task');
  });

  it('puts a lens above each task saying what the panel knows, each part opening it there', () => {
    const { view, handlers } = editorWith([task, job]);
    const lenses = [...view.dom.querySelectorAll<HTMLElement>('.cm-sourceLens')];

    expect(lenses).toHaveLength(1);
    expect(lenses[0]?.textContent).toBe('Try100 ms · defaultSmallUsed by 2 actions');
    lenses[0]?.querySelector<HTMLButtonElement>('.cm-sourceLens-usage')?.click();
    expect(handlers.current.onLens).toHaveBeenCalledWith('task', 'shop.read', 'usage');
  });

  it('puts a lens above a route — its address, copied — and above a job, shown in the panel', () => {
    const { view, handlers } = editorWith([route, lensedJob]);
    const lenses = [...view.dom.querySelectorAll<HTMLElement>('.cm-sourceLens')].map(lens => lens.textContent);

    expect(lenses).toEqual(['GET /fn/a', 'OpenRuns up to 1 hNot saved']);
    const copy = view.dom.querySelector<HTMLButtonElement>('.cm-sourceLens-copy');
    copy?.click();
    expect(handlers.current.onLens).toHaveBeenCalledWith('route', 'GET /a', 'copy');
    expect(copy?.textContent).toBe('Copied');
    view.dom.querySelector<HTMLButtonElement>('.cm-sourceLens-open')?.click();
    expect(handlers.current.onLens).toHaveBeenCalledWith('job', 'train', 'open');
  });

  it('says a task no action runs, and one not saved yet', () => {
    const { view } = editorWith([
      { ...task, lens: { of: 'task', cpu: '250 ms', cpuAsked: true, size: 'Large', usedBy: 0, saved: false } }
    ]);

    expect(view.dom.querySelector('.cm-sourceLens')?.textContent).toBe('Try250 msLargeNo action runs itNot saved');
  });

  it('keeps each mark on its code as text is typed above it', () => {
    const { view } = editorWith([task]);
    view.dispatch({ changes: { from: 0, insert: '// a note\n' } });
    const banded = () => [...view.dom.querySelectorAll('.cm-line.cm-sourceSelected')].map(line => line.textContent);

    view.dispatch({ effects: setSourceMarks.of({ marks: [], selected: '' }) });
    expect(banded()).toEqual([]);
    const moved = editorWith([task], markKeyOf(task)).view;
    moved.dispatch({ changes: { from: 0, insert: '// a note\n' } });
    expect([...moved.dom.querySelectorAll('.cm-line.cm-sourceSelected')][0]?.textContent).toBe('    {');
  });

  it('marks each on the editor’s ruler too, the selected one said apart', () => {
    const { view } = editorWith([task, job], markKeyOf(task));

    expect(
      [...view.dom.querySelectorAll<HTMLElement>('.cm-overviewRuler-entry')].map(entry => entry.className)
    ).toEqual([
      'cm-overviewRuler-entry cm-overviewRuler-job',
      'cm-overviewRuler-entry cm-overviewRuler-task cm-overviewRuler-selected'
    ]);
  });

  it('holds a mark read a moment ago inside the document, however much was deleted since', () => {
    const { view } = editorWith([]);
    view.dispatch({ changes: { from: 20, to: CODE.length } });

    expect(() =>
      view.dispatch({ effects: setSourceMarks.of({ marks: [task], selected: markKeyOf(task) }) })
    ).not.toThrow();
  });
});
