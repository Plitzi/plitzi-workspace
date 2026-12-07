import { useCommonStoreSync } from '../../store';

import type { ServerSSR } from '../../types';

/**
 * Seeds where remote pictures are resized, and from which hosts, once, at the SDK root — as `useRealtimeSync` does for
 * channels.
 *
 * Only a server configured with `images` publishes them, so a render without one (the builder, an embed, a client
 * project) keeps every image on its own `src` rather than pointing it at a 404.
 */
const useImagesSync = (ssr?: ServerSSR) => {
  useCommonStoreSync(['images.endpoint', 'images.domains'], [ssr?.imagePath, ssr?.imageDomains]);
};

export default useImagesSync;
