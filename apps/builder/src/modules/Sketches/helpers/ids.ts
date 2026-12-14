/** A new name for something of a sketch, as the document and the page's markup take one: a letter first. */
export const newSketchNodeId = (prefix: string): string => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
