import { SKETCH_LIMITS } from '@plitzi/sdk-shared/sketch';

/** How large a picture is kept each way at most: twice a desktop page's width. */
const LONGEST = 2880;

/** A preview's longest side: a few hundred bytes of WebP, drawn while the picture loads. */
const PREVIEW = 24;

/** The qualities a picture is kept at, highest first, until it fits a picture's limit. */
const QUALITIES = [0.86, 0.75, 0.6, 0.45];

const blobToBase64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let start = 0; start < bytes.length; start += 0x8000) {
    text += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }

  return btoa(text);
};

const drawn = async (bitmap: ImageBitmap, width: number, height: number, quality: number): Promise<Blob | null> => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);

  return new Promise(resolve => {
    canvas.toBlob(resolve, 'image/webp', quality);
  });
};

/** A picture as a sketch keeps it: WebP, no larger than it needs, and the preview drawn while it loads. */
export type KeptPicture = { data: string; width: number; height: number; preview: string };

/**
 * A pasted or dropped picture made into what a sketch keeps — WebP, at most twice a desktop's width, at the highest
 * quality that fits one picture's limit — or why it could not be: the browser draws it, no server does.
 */
export const pictureOf = async (file: Blob): Promise<KeptPicture | { refused: string }> => {
  if (!file.type.startsWith('image/')) {
    return { refused: 'You can only add pictures to a sketch.' };
  }

  const bitmap = await createImageBitmap(file).catch(() => undefined);
  if (!bitmap) {
    return { refused: 'The picture could not be read.' };
  }

  const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  for (const quality of QUALITIES) {
    const blob = await drawn(bitmap, width, height, quality);
    if (blob && blob.size <= SKETCH_LIMITS.pictureBytes) {
      const small = Math.min(1, PREVIEW / Math.max(width, height));
      const preview = await drawn(
        bitmap,
        Math.max(1, Math.round(width * small)),
        Math.max(1, Math.round(height * small)),
        0.5
      );

      return {
        data: await blobToBase64(blob),
        width,
        height,
        preview: preview ? `data:image/webp;base64,${await blobToBase64(preview)}` : ''
      };
    }
  }

  return {
    refused: `The picture is larger than ${String(SKETCH_LIMITS.pictureBytes / 1024)} KB even after it is compressed.`
  };
};
