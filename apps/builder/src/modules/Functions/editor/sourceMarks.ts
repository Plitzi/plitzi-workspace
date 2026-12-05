import { RangeSet, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, GutterMarker, WidgetType, gutter } from '@codemirror/view';

import { rulerEntries } from './overviewRuler';

import type { EditorState, Range } from '@codemirror/state';
import type { DecorationSet } from '@codemirror/view';

export type SourceMarkKind = 'task' | 'route' | 'job';

/** What a task's lens says above it: its time and size, how many actions run it, and whether a save has it. */
export type SourceLens = { cpu: string; cpuAsked: boolean; size: string; usedBy: number; saved: boolean };

/** One task, route or job where it is written in the file open: its name, and where its code starts and ends. */
export type SourceMark = {
  kind: SourceMarkKind;
  name: string;
  title: string;
  from: number;
  to: number;
  lens?: SourceLens;
};

/** What a lens' part opens in the inspector: its test, its time, its size, or the actions that run it. */
export type LensPart = 'try' | 'time' | 'size' | 'usage';

export type SourceMarksHandlers = {
  /** A mark in the gutter picked: the panel shows that task, route or job. */
  onPick: (kind: SourceMarkKind, name: string) => void;
  /** A part of a task's lens picked: the panel shows that task, at that part of the inspector. */
  onLens: (name: string, part: LensPart) => void;
};

/** Which entry a mark is, across kinds: a task and a job may share a name. */
export const markKeyOf = ({ kind, name }: Pick<SourceMark, 'kind' | 'name'>): string => `${kind}:${name}`;

/** The marks, and the key (`markKeyOf`) of the one selected — none for nothing. */
type MarksState = { marks: readonly SourceMark[]; selected: string };

/** The marks of the file open, as the source was last read, and which of them is selected. */
export const setSourceMarks = StateEffect.define<MarksState>();

const within = (state: EditorState, position: number): number => Math.max(0, Math.min(position, state.doc.length));

/**
 * The marks follow the text between two reads of the source: typed above a task, its mark moves with it. A read a
 * moment old can name a place past what is there now — it is held inside the document until the next read corrects it.
 */
const marksField = StateField.define<MarksState>({
  create: () => ({ marks: [], selected: '' }),
  update: (value, transaction) => {
    const set = transaction.effects.find(effect => effect.is(setSourceMarks));
    if (set) {
      const { state } = transaction;

      return {
        selected: set.value.selected,
        marks: set.value.marks.map(mark => ({ ...mark, from: within(state, mark.from), to: within(state, mark.to) }))
      };
    }

    if (!transaction.docChanged) {
      return value;
    }

    return {
      ...value,
      marks: value.marks.map(mark => ({
        ...mark,
        from: transaction.changes.mapPos(mark.from, 1),
        to: Math.max(transaction.changes.mapPos(mark.from, 1), transaction.changes.mapPos(mark.to, -1))
      }))
    };
  }
});

const KIND_ICON: Record<SourceMarkKind, string> = {
  task: 'fa-solid fa-bolt',
  route: 'fa-solid fa-globe',
  job: 'fa-solid fa-layer-group'
};

const KIND_LABEL: Record<SourceMarkKind, string> = { task: 'Task', route: 'Route', job: 'Job' };

const iconOf = (document: Document, className: string): HTMLElement => {
  const icon = document.createElement('i');
  icon.className = className;
  icon.setAttribute('aria-hidden', 'true');

  return icon;
};

/** In the gutter, where a task, route or job starts: what it is at a glance, and a click to show it in the panel. */
class KindMarker extends GutterMarker {
  constructor(
    readonly mark: SourceMark,
    readonly selected: boolean,
    readonly handlers: { readonly current: SourceMarksHandlers }
  ) {
    super();
  }

  eq(other: GutterMarker): boolean {
    return (
      other instanceof KindMarker &&
      other.mark.kind === this.mark.kind &&
      other.mark.name === this.mark.name &&
      other.selected === this.selected
    );
  }

  toDOM(view: EditorView): Node {
    const marker = view.dom.ownerDocument.createElement('span');
    marker.className = `cm-sourceMarker cm-sourceMarker-${this.mark.kind}${this.selected ? ' cm-sourceMarker-selected' : ''}`;
    marker.title = `${KIND_LABEL[this.mark.kind]} ${this.mark.title} — show it in the panel`;
    marker.appendChild(iconOf(view.dom.ownerDocument, KIND_ICON[this.mark.kind]));
    // The marker says which entry it is: nothing is worked out from where the pointer was.
    marker.addEventListener('mousedown', event => {
      event.preventDefault();
      this.handlers.current.onPick(this.mark.kind, this.mark.name);
    });

    return marker;
  }
}

const sameLens = (a: SourceLens, b: SourceLens): boolean =>
  a.cpu === b.cpu && a.cpuAsked === b.cpuAsked && a.size === b.size && a.usedBy === b.usedBy && a.saved === b.saved;

const usageLabel = (count: number): string =>
  count === 0 ? 'No action runs it' : `Used by ${String(count)} ${count === 1 ? 'action' : 'actions'}`;

/**
 * Above a task's code, what the panel knows of it — as an editor's code lens: try it, its time, its size, the actions
 * that run it. Each part opens it in the inspector there: the code is where it is worked on, the lens a way into the rest.
 */
class LensWidget extends WidgetType {
  constructor(
    readonly name: string,
    readonly lens: SourceLens,
    readonly handlers: { readonly current: SourceMarksHandlers }
  ) {
    super();
  }

  eq(other: LensWidget): boolean {
    return other.name === this.name && sameLens(other.lens, this.lens);
  }

  toDOM(view: EditorView): HTMLElement {
    const document = view.dom.ownerDocument;
    const lens = document.createElement('div');
    lens.className = 'cm-sourceLens';
    lens.setAttribute('role', 'toolbar');
    lens.setAttribute('aria-label', `${this.name} in the panel`);
    const part = (label: string, which: LensPart, title: string, icon?: string) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `cm-sourceLens-part cm-sourceLens-${which}`;
      button.title = title;
      if (icon) {
        button.appendChild(iconOf(document, icon));
      }

      button.appendChild(document.createTextNode(label));
      button.addEventListener('mousedown', event => event.preventDefault());
      button.addEventListener('click', () => this.handlers.current.onLens(this.name, which));

      return button;
    };
    lens.append(
      part('Try', 'try', 'Try it in the sandbox, in the panel', 'fa-solid fa-play'),
      part(
        `${this.lens.cpu}${this.lens.cpuAsked ? '' : ' · default'}`,
        'time',
        'The CPU a run of it may use — change it in the panel'
      ),
      part(this.lens.size, 'size', 'The memory a run of it may hold — change it in the panel'),
      part(usageLabel(this.lens.usedBy), 'usage', 'The actions with a step that runs it')
    );
    if (!this.lens.saved) {
      const unsaved = document.createElement('span');
      unsaved.className = 'cm-sourceLens-unsaved';
      unsaved.textContent = 'Not saved';
      lens.appendChild(unsaved);
    }

    return lens;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/** The selected entry's lines, a band behind its code — the row picked in the list is that code — and every lens. */
const decorationsOf = (state: EditorState, handlers: { readonly current: SourceMarksHandlers }): DecorationSet => {
  const { marks, selected } = state.field(marksField);
  const ranges: Range<Decoration>[] = [];
  marks.forEach(mark => {
    const first = state.doc.lineAt(mark.from);
    if (mark.lens) {
      ranges.push(
        Decoration.widget({ widget: new LensWidget(mark.name, mark.lens, handlers), block: true, side: -1 }).range(
          first.from
        )
      );
    }

    if (markKeyOf(mark) === selected) {
      const last = state.doc.lineAt(mark.to);
      for (let line = first.number; line <= last.number; line += 1) {
        ranges.push(Decoration.line({ class: 'cm-sourceSelected' }).range(state.doc.line(line).from));
      }
    }
  });

  return Decoration.set(ranges, true);
};

const sourceTheme = EditorView.theme({
  '.cm-sourceGutter': { width: '18px' },
  '.cm-sourceGutter .cm-gutterElement': { display: 'flex', alignItems: 'center', justifyContent: 'center' },
  '.cm-sourceMarker': {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '14px',
    height: '14px',
    borderRadius: '4px',
    fontSize: '9px',
    cursor: 'pointer',
    opacity: '0.7'
  },
  '.cm-sourceMarker:hover, .cm-sourceMarker-selected': { opacity: '1' },
  // One colour per kind, readable on a light and a dark editor alike — the ruler's hues, none an error's or a warning's.
  '.cm-sourceMarker-task': { color: '#8b5cf6' },
  '.cm-sourceMarker-route': { color: '#0ea5e9' },
  '.cm-sourceMarker-job': { color: '#14b8a6' },
  '.cm-sourceMarker-selected': { backgroundColor: 'rgb(139 92 246 / 0.18)' },
  '.cm-sourceSelected': { backgroundColor: 'rgb(139 92 246 / 0.07)' },
  '.cm-sourceLens': {
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
    padding: '2px 0',
    fontFamily: 'var(--font-sans, ui-sans-serif, system-ui, sans-serif)',
    fontSize: '11px',
    lineHeight: '16px'
  },
  '.cm-sourceLens-part': {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '0 6px',
    border: '0',
    borderRadius: '4px',
    background: 'transparent',
    color: 'inherit',
    opacity: '0.6',
    cursor: 'pointer',
    font: 'inherit'
  },
  '.cm-sourceLens-part:hover, .cm-sourceLens-part:focus-visible': {
    opacity: '1',
    backgroundColor: 'rgb(127 127 127 / 0.16)',
    outline: 'none'
  },
  '.cm-sourceLens-try': { color: '#8b5cf6', opacity: '0.9' },
  '.cm-sourceLens-part i': { fontSize: '9px' },
  '.cm-sourceLens-unsaved': { marginLeft: '4px', color: '#d97706', fontWeight: '500' }
});

/**
 * The editor showing what the panel lists as the code it is: a mark in the gutter where each task, route and job
 * starts, the selected one's code banded, and a lens above every task. Handed the panel's callbacks through a ref, so
 * the extension stays the same while they change.
 */
export const sourceMarks = (handlers: { readonly current: SourceMarksHandlers }) => [
  marksField,
  EditorView.decorations.compute([marksField], state => decorationsOf(state, handlers)),
  // On the ruler too: where each is in the whole file, the picked one brighter.
  rulerEntries.of(state => {
    const { marks, selected } = state.field(marksField);

    return marks.map(mark => ({
      from: mark.from,
      kind: mark.kind,
      title: mark.title,
      selected: markKeyOf(mark) === selected
    }));
  }),
  gutter({
    class: 'cm-sourceGutter',
    markers: view => {
      const { marks, selected } = view.state.field(marksField);

      return RangeSet.of(
        marks.map(mark =>
          new KindMarker(mark, markKeyOf(mark) === selected, handlers).range(view.state.doc.lineAt(mark.from).from)
        ),
        true
      );
    }
  }),
  sourceTheme
];
