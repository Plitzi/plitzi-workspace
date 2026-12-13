import type { SketchObjectKind } from '../model';

/** Each kind of object as the toolbar offers it. */
export const KIND_TOOLS: readonly { kind: SketchObjectKind; icon: string; label: string }[] = [
  { kind: 'heading', icon: 'fa-solid fa-heading', label: 'Add a heading' },
  { kind: 'text', icon: 'fa-solid fa-paragraph', label: 'Add a text' },
  { kind: 'button', icon: 'fa-solid fa-hand-pointer', label: 'Add a button' },
  { kind: 'image', icon: 'fa-regular fa-image', label: 'Add an image' },
  { kind: 'shape', icon: 'fa-regular fa-square', label: 'Add a shape' }
];

/** How many objects "Fill to measure" adds: the page size RFC 0022 asks the editor to stay smooth at. */
export const STRESS_COUNT = 200;
