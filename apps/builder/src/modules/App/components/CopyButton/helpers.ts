export type CopyOutcome = 'idle' | 'copied' | 'failed';

/** How long "Copied" stays on the button before it offers to copy again. */
export const SAID_FOR_MS = 2000;

/** What the button shows once it tried: the label it was given otherwise, beside the copy icon. */
export const AFTER_COPY: Record<Exclude<CopyOutcome, 'idle'>, { icon: string; words: string }> = {
  copied: { icon: 'fa-solid fa-check', words: 'Copied' },
  failed: { icon: 'fa-solid fa-triangle-exclamation', words: 'Not copied' }
};
