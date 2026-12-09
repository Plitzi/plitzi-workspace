import { offlineData } from '@plitzi/example-space/browser';
import { render } from '@plitzi/plitzi-sdk';

import './preflight.css';
import '@plitzi/plitzi-sdk/plitzi-sdk.css';
import '@plitzi/plitzi-sdk/plitzi-sdk-icons.css';

/** The whole example.
 *
 *  `offlineMode` is what makes this run with no backend: the SDK renders the `{ schema, style }` it is handed
 *  instead of fetching a space, so there is no account, no API key and no server in the picture. Point
 *  `offlineData` at your own export and this renders that instead. */
render('plitzi-root', {
  offlineMode: true,
  // The default, said so it reads: straight into the DOM — one document, one stylesheet, no frame borders and no
  // scroll traps. `iframe` (a frame of its own) or `shadow` (a shadow root) keep a space dropped into an unknown page
  // apart from it; here the page is ours.
  renderMode: 'raw',
  offlineData,
  environment: 'main',
  // The page AUTHORIZING the dev tools: the badge in the corner, and shift+alt+D (or shift+F12) for the panel —
  // logs, the store, the elements, the variables. A published site leaves it out and no visitor can reach them.
  debugMode: true
});
