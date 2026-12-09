import devToolsStyleOnDevServer from '../../assets/plitzi-sdk-devtools.scss?url';
import styleOnDevServer from '../../assets/plitzi-sdk.scss?url';

/**
 * Where one of the SDK's own files is, for a page that says nothing else: beside the module running — the built
 * `plitzi-sdk.js`, wherever the page loads it from (a CDN, a sub-path, `/sdk-assets/`). Written as the page's root
 * (`/plitzi-sdk.css`), a page serving the SDK anywhere else drew its frame, its shadow root and its dev tools without
 * a stylesheet. The development server serves them from its sources (`import.meta.hot`, absent from any build).
 *
 * A bundler that takes the SDK into a chunk of its own does not put these files beside it: that page says where they
 * are (`sdkIconsStylePath`, `sdkDevToolsStylePath`), as a page server does.
 */
const besideTheSdk = (file: string, onDevServer: string): string =>
  import.meta.hot ? onDevServer : addressBeside(file, import.meta.url);

/**
 * A file's address beside a module's. Bundled into a script with no address of its own — an inline one, a widget's
 * sandbox (`about:srcdoc`, `blob:`) — it is the page's root, as it was before: asked as the module loads, a throw here
 * kept the whole SDK from starting (the MCP's widget).
 */
export const addressBeside = (file: string, moduleUrl: string): string => {
  try {
    return new URL(file, moduleUrl).href;
  } catch {
    return `/${file}`;
  }
};

/** The SDK's stylesheet, for the render modes that draw in a document of their own (`iframe`, `shadow`). */
export const SDK_STYLE_URL = besideTheSdk('plitzi-sdk.css', styleOnDevServer);

/** The dev tools' panel stylesheet (it lives in a shadow root). */
export const SDK_DEVTOOLS_STYLE_URL = besideTheSdk('plitzi-sdk-devtools.css', devToolsStyleOnDevServer);

/** Font Awesome's sheet, which the build emits beside the stylesheet (`iconsPlugin`) and development serves. */
export const SDK_ICONS_URL = besideTheSdk('plitzi-sdk-icons.css', '/plitzi-sdk-icons.css');
