import { isSketchNode } from '@plitzi/sdk-shared/sketch';

import type { SketchBlock, SketchNode } from '@plitzi/sdk-shared/sketch';

/** What starts a kept block's code: read back by it, and nothing else is. */
const PREFIX = 'plitzi-block:';

/**
 * A kept block as a code to paste into another sketch's library — of this space or another: its name and its layers
 * and objects, as text anyone can carry. Nothing of it runs; the sketch it is pasted into checks it whole.
 */
export const blockCode = (block: Pick<SketchBlock, 'name' | 'nodes'>): string => {
  const bytes = new TextEncoder().encode(JSON.stringify({ name: block.name, nodes: block.nodes }));
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return `${PREFIX}${btoa(binary)}`;
};

/** A block's code read back, or why it is not one. */
export const readBlockCode = (
  code: string
): { ok: true; name: string; nodes: SketchNode[] } | { ok: false; reason: string } => {
  const text = code.trim();
  if (!text.startsWith(PREFIX)) {
    return { ok: false, reason: 'That is not the code of a block. It should start with “plitzi-block:”.' };
  }

  try {
    const binary = atob(text.slice(PREFIX.length));
    const read: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0))));
    if (
      typeof read === 'object' &&
      read !== null &&
      'name' in read &&
      typeof read.name === 'string' &&
      'nodes' in read &&
      Array.isArray(read.nodes) &&
      read.nodes.length > 0 &&
      read.nodes.every(isSketchNode)
    ) {
      return { ok: true, name: read.name.slice(0, 120) || 'Pasted block', nodes: read.nodes };
    }
  } catch {
    // Read as what it is: not a block's code.
  }

  return { ok: false, reason: 'That code is incomplete or has been changed. Copy it again from its library.' };
};
