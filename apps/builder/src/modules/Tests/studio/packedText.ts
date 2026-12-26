/** A text as it is, or packed: a page's is a tenth of its size so, and is only read once it is to be drawn. */
export type Text = string | Blob;

const through = (blob: Blob, transform: GenericTransformStream): Response =>
  new Response(blob.stream().pipeThrough(transform));

export const packed = async (text: Text): Promise<Blob> =>
  typeof text === 'string' ? through(new Blob([text]), new CompressionStream('gzip')).blob() : text;

export const unpacked = async (text: Text): Promise<string> =>
  typeof text === 'string' ? text : through(text, new DecompressionStream('gzip')).text();
