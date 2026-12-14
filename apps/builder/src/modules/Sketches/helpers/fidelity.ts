import { SKETCH_FIDELITIES, isSketchDraft } from '@plitzi/sdk-shared/sketch';

import type { SketchFidelity, SketchOperation } from '@plitzi/sdk-shared/sketch';

/** Where a person keeps how the pages they make are drawn: a design, or a draft to start from. */
export const NEW_PAGES_KEY = 'builder-state.sketches.newPagesAs';

/** How a page may be drawn, as the library offers it for the pages to come. */
export const FIDELITY_TABS: readonly { id: SketchFidelity; label: string }[] = [
  { id: 'design', label: 'Design' },
  { id: 'wireframe', label: 'Wireframe' },
  { id: 'hand-drawn', label: 'Hand-drawn' }
];

/** A kept value read as a fidelity: what is not one, a design. */
export const fidelityOf = (value: unknown): SketchFidelity =>
  SKETCH_FIDELITIES.find(each => each === value) ?? 'design';

/** The pages these operations add, drawn as `fidelity`: a design says none. */
export const drawnAs = (operations: readonly SketchOperation[], fidelity: SketchFidelity): SketchOperation[] =>
  operations.map(operation =>
    operation.op === 'addPage' && isSketchDraft({ fidelity }) ? { ...operation, fidelity } : operation
  );
