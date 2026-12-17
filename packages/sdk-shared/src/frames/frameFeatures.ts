/**
 * What a page inside an `embed` may be allowed to use (its frame's `allow`): what a video player, a map or a document
 * viewer needs, and nothing that reaches the visitor — their camera, microphone or location —, which an embed is never
 * given: another site would ask for them in this site's name.
 */
export const FRAME_FEATURES = [
  'autoplay',
  'encrypted-media',
  'fullscreen',
  'picture-in-picture',
  'clipboard-write',
  'web-share'
] as const;

export type FrameFeature = (typeof FRAME_FEATURES)[number];

/** Each feature in the words the builder shows it with. */
export const FRAME_FEATURE_LABELS: Record<FrameFeature, string> = {
  autoplay: 'Play by itself',
  'encrypted-media': 'Protected video (DRM)',
  fullscreen: 'Full screen',
  'picture-in-picture': 'Picture in picture',
  'clipboard-write': 'Copy to the clipboard',
  'web-share': 'Share'
};

const isFrameFeature = (feature: string): feature is FrameFeature =>
  (FRAME_FEATURES as readonly string[]).includes(feature);

/**
 * A frame's `allow` read: each feature it names — `autoplay; encrypted-media`, by `;` or `,` — kept when it is one of
 * {@link FRAME_FEATURES}, and the rest apart, to be said. A feature's own origins (`fullscreen 'self'`) are not read:
 * the feature alone is kept, for the frame's own page.
 */
export const frameFeaturesOf = (allow: string): { kept: FrameFeature[]; refused: string[] } => {
  const kept: FrameFeature[] = [];
  const refused: string[] = [];
  for (const part of allow.split(/[;,]/)) {
    const feature = part.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
    if (!feature) {
      continue;
    }

    if (isFrameFeature(feature)) {
      if (!kept.includes(feature)) {
        kept.push(feature);
      }
    } else {
      refused.push(feature);
    }
  }

  return { kept, refused };
};
