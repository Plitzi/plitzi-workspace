import { DEFAULT_FAVICON_PATH, PLITZI_MARK_SVG } from '@plitzi/sdk-shared/schema';

import type { ProjectFiles } from './types';

/**
 * What a page Vite serves must say or hold itself, because no server of Plitzi's answers for it — a browser-rendered
 * project's, and a plugin package's preview: the SDK's stylesheets, the dev tools' sheets and Plitzi's icon.
 */

/**
 * The SDK's sheets, and where the dev tools' are: their panel is drawn in a shadow root, which the page's styles do not
 * reach, so it links its own. The SDK looks for them beside its own module, and Vite moves that module — into its
 * cache, or a build's chunk — without them.
 */
export const SDK_STYLE_IMPORTS = `import '@plitzi/plitzi-sdk/plitzi-sdk.css';
import '@plitzi/plitzi-sdk/plitzi-sdk-icons.css';
import devToolsStyle from '@plitzi/plitzi-sdk/plitzi-sdk-devtools.css?url';
import iconsStyle from '@plitzi/plitzi-sdk/plitzi-sdk-icons.css?url';`;

/** …and the two options of `render` that say so. */
export const devToolsStyles = (indent: string): string =>
  [
    '// Where Vite serves the dev tools’ own sheets: their panel cannot see this page’s styles.',
    'sdkDevToolsStylePath: devToolsStyle,',
    'sdkIconsStylePath: iconsStyle'
  ].join(`\n${indent}`);

/** Plitzi's icon, at the address the first page's brand and the tab ask for: the project's own from then on. */
export const iconFiles = (): ProjectFiles => ({ [`public${DEFAULT_FAVICON_PATH}`]: `${PLITZI_MARK_SVG}\n` });

export const ICON_LINK = `<link rel="icon" href="${DEFAULT_FAVICON_PATH}" />`;
