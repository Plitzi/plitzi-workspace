import { forEachDiagnostic, setDiagnosticsEffect } from '@codemirror/lint';
import { EditorView, ViewPlugin } from '@codemirror/view';

import type { Diagnostic } from '@codemirror/lint';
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

const diagnosticsChanged = (update: ViewUpdate): boolean =>
  update.transactions.some(transaction => transaction.effects.some(effect => effect.is(setDiagnosticsEffect)));

const goTo = (view: EditorView, position: number) => {
  view.dispatch({ selection: { anchor: position }, effects: EditorView.scrollIntoView(position, { y: 'center' }) });
  view.focus();
};

/**
 * A column at the editor's right edge with a mark for every error and warning, where it is in the whole file — as an
 * editor's overview ruler: in a long file, what is wrong is seen without scrolling to it, and a click goes there.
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
    if (update.docChanged || update.heightChanged || update.geometryChanged || diagnosticsChanged(update)) {
      this.draw();
    }
  }

  destroy() {
    this.ruler.remove();
  }

  private draw() {
    const document = this.view.dom.ownerDocument;
    this.ruler.replaceChildren(
      ...rulerMarks(this.view).map(mark => {
        const element = document.createElement('div');
        element.className = `cm-overviewRuler-mark cm-overviewRuler-${mark.severity}`;
        // Never past the ruler's foot: a mark on the last line is drawn just above it.
        element.style.top = `min(${String(mark.top)}%, calc(100% - 3px))`;
        element.title = mark.messages.join('\n');
        element.addEventListener('mousedown', event => {
          event.preventDefault();
          goTo(this.view, mark.from);
        });

        return element;
      })
    );
  }
}

/** The ruler's column is the scroller's margin: it never covers the scrollbar, nor the end of a long line. */
const RULER_WIDTH = '10px';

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
  '.cm-overviewRuler-mark': {
    position: 'absolute',
    left: '2px',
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
