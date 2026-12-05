import { forEachDiagnostic } from '@codemirror/lint';
import { Facet } from '@codemirror/state';
import { EditorView, ViewPlugin } from '@codemirror/view';

import type { Diagnostic } from '@codemirror/lint';
import type { EditorState } from '@codemirror/state';
import type { PluginValue, ViewUpdate } from '@codemirror/view';

type Severity = Diagnostic['severity'];

/** One mark on the ruler: the worst of the diagnostics that land on the same spot, and what each of them says. */
export type RulerMark = { top: number; severity: Severity; from: number; messages: string[] };

const RANK: Record<Severity, number> = { hint: 0, info: 1, warning: 2, error: 3 };

/** Marks closer than this (a percentage of the ruler's height) are one: a ruler of a long file is a few pixels a line. */
const SAME_SPOT = 0.5;

/** Where a position is along the whole document, as a percentage: what the scrollbar's thumb is at when it is shown. */
const offsetOf = (view: EditorView, position: number): number => {
  const height = view.contentHeight;
  if (height > 0) {
    return (view.lineBlockAt(position).top / height) * 100;
  }

  const { doc } = view.state;

  return ((doc.lineAt(position).number - 1) / doc.lines) * 100;
};

/** Every diagnostic of the editor, as the marks the ruler draws: one per spot, the worst severity showing. */
export const rulerMarks = (view: EditorView): RulerMark[] => {
  const marks: RulerMark[] = [];
  forEachDiagnostic(view.state, (diagnostic, from) => {
    const top = offsetOf(view, from);
    const near = marks.find(mark => Math.abs(mark.top - top) < SAME_SPOT);
    if (!near) {
      marks.push({ top, severity: diagnostic.severity, from, messages: [diagnostic.message] });

      return;
    }

    near.messages.push(diagnostic.message);
    if (RANK[diagnostic.severity] > RANK[near.severity]) {
      near.severity = diagnostic.severity;
      near.from = from;
    }
  });

  return marks.sort((a, b) => RANK[a.severity] - RANK[b.severity]);
};

export type RulerEntryKind = 'task' | 'route' | 'job';

/** Something of the code marked on the ruler's left lane: where it starts, what kind it is, its name, whether picked. */
export type RulerEntry = { from: number; kind: RulerEntryKind; title: string; selected: boolean };

/**
 * What other parts of the editor mark on the ruler beside its diagnostics — the panel's tasks, routes and jobs: where
 * each is in a long file, seen without scrolling to it, and a click away.
 */
export const rulerEntries = Facet.define<(state: EditorState) => readonly RulerEntry[]>();

/** Every entry the editor's parts mark, where each is along the document: one a line, the picked one last, on top. */
export const rulerEntriesOf = (view: EditorView): (RulerEntry & { top: number })[] =>
  view.state
    .facet(rulerEntries)
    .flatMap(read => read(view.state))
    .map(entry => ({ ...entry, top: offsetOf(view, entry.from) }))
    .sort((a, b) => Number(a.selected) - Number(b.selected));

// Effects are what the diagnostics and the marked entries arrive by; anything else about the document is said above.
const marksChanged = (update: ViewUpdate): boolean =>
  update.transactions.some(transaction => transaction.effects.length > 0);

/** Focused first, then moved: what follows the cursor (the panel showing the entry it is in) sees an editor in use. */
const goTo = (view: EditorView, position: number) => {
  view.focus();
  view.dispatch({ selection: { anchor: position }, effects: EditorView.scrollIntoView(position, { y: 'center' }) });
};

const KIND_NAMES: Record<RulerEntryKind, string> = { task: 'Task', route: 'Route', job: 'Job' };

/**
 * A column at the editor's right edge, as an editor's overview ruler: its left lane marks where each task, route and job
 * is in the whole file — the picked one brighter — its right lane every error and warning. In a long file both are seen
 * without scrolling to them, and a click goes there.
 */
class OverviewRuler implements PluginValue {
  private readonly ruler: HTMLElement;

  constructor(private readonly view: EditorView) {
    this.ruler = view.dom.ownerDocument.createElement('div');
    this.ruler.className = 'cm-overviewRuler';
    this.ruler.setAttribute('aria-hidden', 'true');
    view.dom.appendChild(this.ruler);
    this.draw();
  }

  update(update: ViewUpdate) {
    if (update.docChanged || update.heightChanged || update.geometryChanged || marksChanged(update)) {
      this.draw();
    }
  }

  destroy() {
    this.ruler.remove();
  }

  private draw() {
    const document = this.view.dom.ownerDocument;
    const at = (element: HTMLElement, top: number, from: number) => {
      // Never past the ruler's foot: a mark on the last line is drawn just above it.
      element.style.top = `min(${String(top)}%, calc(100% - 4px))`;
      element.addEventListener('mousedown', event => {
        event.preventDefault();
        goTo(this.view, from);
      });

      return element;
    };
    const entries = rulerEntriesOf(this.view).map(entry => {
      const element = document.createElement('div');
      element.className = `cm-overviewRuler-entry cm-overviewRuler-${entry.kind}${entry.selected ? ' cm-overviewRuler-selected' : ''}`;
      element.title = `${KIND_NAMES[entry.kind]} ${entry.title}`;

      return at(element, entry.top, entry.from);
    });
    this.ruler.replaceChildren(
      ...entries,
      ...rulerMarks(this.view).map(mark => {
        const element = document.createElement('div');
        element.className = `cm-overviewRuler-mark cm-overviewRuler-${mark.severity}`;
        element.title = mark.messages.join('\n');

        return at(element, mark.top, mark.from);
      })
    );
  }
}

/** The ruler's column is the scroller's margin: it never covers the scrollbar, nor the end of a long line. */
const RULER_WIDTH = '12px';

const rulerTheme = EditorView.theme({
  '.cm-scroller': { marginRight: RULER_WIDTH },
  '.cm-overviewRuler': {
    position: 'absolute',
    top: '0',
    right: '0',
    bottom: '0',
    width: RULER_WIDTH,
    boxSizing: 'border-box',
    borderLeft: '1px solid rgb(127 127 127 / 0.2)'
  },
  // Two lanes: the code's entries on the left, what is wrong with it on the right — never one hiding the other.
  '.cm-overviewRuler-entry': {
    position: 'absolute',
    left: '1px',
    width: '4px',
    height: '3px',
    cursor: 'pointer',
    borderRadius: '1px',
    opacity: '0.55'
  },
  '.cm-overviewRuler-entry:hover': { opacity: '1' },
  '.cm-overviewRuler-selected': { opacity: '1', height: '4px', left: '0', width: '5px' },
  // The gutter's hues: a task violet, a route sky, a job teal — none an error's or a warning's colour.
  '.cm-overviewRuler-task': { backgroundColor: '#8b5cf6' },
  '.cm-overviewRuler-route': { backgroundColor: '#0ea5e9' },
  '.cm-overviewRuler-job': { backgroundColor: '#14b8a6' },
  '.cm-overviewRuler-mark': {
    position: 'absolute',
    left: '6px',
    right: '1px',
    height: '3px',
    cursor: 'pointer',
    borderRadius: '1px'
  },
  // One colour in both themes: each reads on a light and a dark editor alike.
  '.cm-overviewRuler-error': { backgroundColor: '#ef4444' },
  '.cm-overviewRuler-warning': { backgroundColor: '#f59e0b' },
  '.cm-overviewRuler-info': { backgroundColor: '#3b82f6' },
  '.cm-overviewRuler-hint': { backgroundColor: '#a1a1aa' }
});

export const overviewRuler = [ViewPlugin.define(view => new OverviewRuler(view)), rulerTheme];
