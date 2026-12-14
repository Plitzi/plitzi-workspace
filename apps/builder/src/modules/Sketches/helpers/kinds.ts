import type { SketchObjectKind } from '@plitzi/sdk-shared/sketch';

/** Each kind of object as the toolbar offers it. */
export const KIND_TOOLS: readonly { kind: SketchObjectKind; icon: string; label: string }[] = [
  { kind: 'heading', icon: 'fa-solid fa-heading', label: 'Add a heading' },
  { kind: 'text', icon: 'fa-solid fa-paragraph', label: 'Add a text' },
  { kind: 'button', icon: 'fa-solid fa-hand-pointer', label: 'Add a button' },
  { kind: 'link', icon: 'fa-solid fa-link', label: 'Add a link' },
  { kind: 'input', icon: 'fa-solid fa-i-cursor', label: 'Add a field' },
  { kind: 'image', icon: 'fa-regular fa-image', label: 'Add an image' },
  { kind: 'icon', icon: 'fa-regular fa-star', label: 'Add an icon' },
  { kind: 'shape', icon: 'fa-regular fa-square', label: 'Add a shape' },
  { kind: 'component', icon: 'fa-solid fa-cubes', label: "Add one of the space's components" }
];

/** What a kind says when it is added: words to write over, never "Lorem ipsum". */
export const KIND_WORDS: Partial<Record<SketchObjectKind, string>> = {
  heading: 'A heading that says what this is',
  text: 'A sentence or two of what the visitor gets, in their words.',
  button: 'Get started',
  link: 'Learn more',
  input: 'Email',
  icon: 'fas fa-star'
};
