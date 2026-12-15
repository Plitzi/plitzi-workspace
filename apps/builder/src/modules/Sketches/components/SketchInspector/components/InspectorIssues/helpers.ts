import type { isSketchMadeOfCode } from '@plitzi/sdk-authoring';

/** Whether a code is one of the sketch's own (`sketch-*`), the only ones a person may say are so on purpose. */
export const isSketchCode = (code: string): code is Parameters<typeof isSketchMadeOfCode>[0] =>
  code.startsWith('sketch-');
