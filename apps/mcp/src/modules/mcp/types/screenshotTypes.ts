import type { ColorScheme } from '@plitzi/sdk-shared';

export type Viewport = { label: string; width: number; height: number };

export type ScreenshotImage = { label: string; mimeType: string; data: string };

/**
 * What a capture brings back of a page: how it looks, and how assistive technology reads it — the accessibility tree a
 * screen reader walks, and the one a browser agent such as Claude in Chrome finds the page's controls in.
 */
export type CaptureView = 'image' | 'accessibility';

/** One viewport's accessibility tree, as an indented outline: `- button "Close"`, `- heading "Plans" [level=1]`. */
export type AccessibilityOutline = { label: string; outline: string };

export type ScreenshotResult =
  | { ok: true; images: ScreenshotImage[]; accessibility?: AccessibilityOutline[] }
  | { ok: false; error: string; message: string };

export type ScreenshotInput = {
  pagePath: string;
  token?: string;
  viewports: Viewport[];
  fullPage?: boolean;
  /**
   * The scheme the browser reports through `prefers-color-scheme`. A space on the `system` theme follows it, one that
   * forces a theme keeps its own; left out, the browser's default applies, which is light.
   */
  colorScheme?: ColorScheme;
  /**
   * What to bring back; `['image']` when left out. A browser that cannot read the accessibility tree answers without
   * `accessibility`, and the caller says so rather than failing.
   */
  views?: CaptureView[];
  /**
   * How the picture is encoded: `png` when left out — what a check that compares pixels needs — or `webp`, for a picture
   * a person is shown, at a tenth of the size (a full-page thumbnail was 2 MB of PNG). A browser service that cannot
   * answers PNG, and the image's `mimeType` says which it got.
   */
  format?: 'png' | 'webp';
  /** WebP's quality, 1–100. Default 80. */
  quality?: number;
  /**
   * What the capture is of, for the browser service's log — `space 22 (main)`, `space 22 (main), agent look`. The page's
   * address names only the renderer (`app-sdk-ssr:4000`), the same for every space, so a log line without it could not
   * say whose capture was slow or re-taken. Left out, the log names the address's host. Never shown to anyone else.
   */
  subject?: string;
};

/** How a look reaches the headless-browser service. The consumer injects an implementation (an HTTP
 *  client to the dedicated browser pod); absent, or a capture that fails (pod down) and answers `ok:false` rather than
 *  throwing, and the look answers the HTML instead. */
export type ScreenshotClient = { capture: (input: ScreenshotInput) => Promise<ScreenshotResult> };
