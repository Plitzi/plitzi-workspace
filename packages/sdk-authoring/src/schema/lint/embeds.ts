import { FRAME_FEATURES, frameFeaturesOf } from '@plitzi/sdk-shared/frames';

import type { LintContext } from './context';

/**
 * What a frame may use is the few features a player, a map or a viewer needs (`FRAME_FEATURES`): one that reaches the
 * visitor — their camera, their location — would be asked for by another site in this site's name, and the SDK never
 * gives it. Written, it is refused, with the ones there are.
 */
export const lintEmbeds = (ctx: LintContext): void => {
  for (const element of Object.values(ctx.flat)) {
    const allow: unknown = element.attributes.allow;
    if (element.definition.type !== 'embed' || typeof allow !== 'string') {
      continue;
    }

    const { refused } = frameFeaturesOf(allow);
    if (refused.length > 0) {
      ctx.error(
        'embed-allow-unknown',
        `${ctx.describe(element.id)} allows ${refused.map(feature => `\`${feature}\``).join(', ')}, which a frame is never given. It may use ${FRAME_FEATURES.map(feature => `\`${feature}\``).join(', ')} — a video player: \`allow: 'autoplay; encrypted-media; fullscreen'\`.`,
        element.id
      );
    }
  }
};
