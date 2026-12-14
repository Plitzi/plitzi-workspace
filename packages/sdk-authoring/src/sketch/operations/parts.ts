import { SKETCH_NOTE_SIZE } from './defaults';
import { Refused, finite, freshId, stamp } from './session';

import type { Session } from './session';
import type { SketchOperation } from './types';

type PartOperation = Extract<
  SketchOperation,
  {
    op:
      | 'addNote'
      | 'updateNote'
      | 'deleteNote'
      | 'addReference'
      | 'updateReference'
      | 'deleteReference'
      | 'addFlow'
      | 'updateFlow'
      | 'deleteFlow';
  }
>;

/** The next order on the sketch's surface, for a note or a reference laid on top. */
const topOfSurface = (session: Session): number =>
  Math.max(0, ...session.sketch.notes.map(note => note.z), ...session.sketch.references.map(reference => reference.z)) +
  1;

const missing = (what: string, id: string) => new Refused('sketch-page-unknown', `the sketch has no ${what} \`${id}\``);

const checkPlace = (operation: { x?: number; y?: number; width?: number; height?: number }) => {
  for (const key of ['x', 'y', 'width', 'height'] as const) {
    finite(operation[key], key);
  }
};

/** A change to what is laid loose on a sketch — its notes and references — and to its flows. */
export const runPartOperation = (session: Session, operation: PartOperation): void => {
  const { sketch } = session;
  switch (operation.op) {
    case 'addNote': {
      checkPlace(operation);
      const id = freshId(session, 'note', taken => sketch.notes.some(note => note.id === taken), operation.id);
      const note = {
        id,
        text: operation.text,
        x: operation.x,
        y: operation.y,
        width: operation.width ?? SKETCH_NOTE_SIZE.width,
        height: operation.height ?? SKETCH_NOTE_SIZE.height,
        z: topOfSurface(session)
      };
      stamp(session, { ...sketch, notes: [...sketch.notes, note] });
      session.answers.push(`note ${id} added at (${String(note.x)}, ${String(note.y)})`);

      return;
    }
    case 'updateNote': {
      checkPlace(operation);
      if (!sketch.notes.some(note => note.id === operation.id)) {
        throw missing('note', operation.id);
      }

      const { op: _op, id: _id, ...changes } = operation;
      stamp(session, {
        ...sketch,
        notes: sketch.notes.map(note => (note.id === operation.id ? { ...note, ...changes } : note))
      });

      return;
    }
    case 'deleteNote':
      if (!sketch.notes.some(note => note.id === operation.id)) {
        throw missing('note', operation.id);
      }

      stamp(session, { ...sketch, notes: sketch.notes.filter(note => note.id !== operation.id) });

      return;
    case 'addReference': {
      checkPlace(operation);
      const id = freshId(
        session,
        'reference',
        taken => sketch.references.some(reference => reference.id === taken),
        operation.id
      );
      const reference = {
        id,
        title: operation.title,
        picture: operation.picture,
        x: operation.x,
        y: operation.y,
        // Kept at twice its shown size: shown at half of it, sharp on a dense screen.
        width: operation.width ?? operation.picture.width / 2,
        height: operation.height ?? operation.picture.height / 2,
        z: topOfSurface(session)
      };
      stamp(session, { ...sketch, references: [...sketch.references, reference] });
      session.answers.push(
        `reference ${id} "${reference.title}" added at (${String(reference.x)}, ${String(reference.y)})`
      );

      return;
    }
    case 'updateReference': {
      checkPlace(operation);
      if (!sketch.references.some(reference => reference.id === operation.id)) {
        throw missing('reference', operation.id);
      }

      const { op: _op, id: _id, ...changes } = operation;
      stamp(session, {
        ...sketch,
        references: sketch.references.map(reference =>
          reference.id === operation.id ? { ...reference, ...changes } : reference
        )
      });

      return;
    }
    case 'deleteReference':
      if (!sketch.references.some(reference => reference.id === operation.id)) {
        throw missing('reference', operation.id);
      }

      stamp(session, { ...sketch, references: sketch.references.filter(reference => reference.id !== operation.id) });

      return;
    case 'addFlow': {
      const id = freshId(session, 'flow', taken => sketch.flows.some(flow => flow.id === taken), operation.id);
      const pageIds = operation.pageIds ?? [operation.startPageId];
      const flow = {
        id,
        name: operation.name,
        startPageId: operation.startPageId,
        pageIds: pageIds.includes(operation.startPageId) ? pageIds : [operation.startPageId, ...pageIds]
      };
      stamp(session, { ...sketch, flows: [...sketch.flows, flow] });
      session.answers.push(`flow ${id} "${flow.name}" starts at ${flow.startPageId}`);

      return;
    }
    case 'updateFlow': {
      if (!sketch.flows.some(flow => flow.id === operation.id)) {
        throw missing('flow', operation.id);
      }

      const { op: _op, id: _id, ...changes } = operation;
      stamp(session, {
        ...sketch,
        flows: sketch.flows.map(flow => (flow.id === operation.id ? { ...flow, ...changes } : flow))
      });

      return;
    }
    case 'deleteFlow':
      if (!sketch.flows.some(flow => flow.id === operation.id)) {
        throw missing('flow', operation.id);
      }

      stamp(session, { ...sketch, flows: sketch.flows.filter(flow => flow.id !== operation.id) });
  }
};
