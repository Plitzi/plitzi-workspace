import { tenantPathStage } from '@plitzi/sdk-kernel/deployment';
import { crossSiteWritesStage, renderGrantCorsStage, renderGrantPreflightStage } from '@plitzi/sdk-kernel/http';
import { healthStage } from '@plitzi/sdk-kernel/http';
import { createMiddlewaresStage } from '@plitzi/sdk-kernel/http';
import { configStaticStage, publicDirStage, wellKnownStage } from '@plitzi/sdk-kernel/http';
import { maintenanceStage } from '@plitzi/sdk-kernel/maintenance';
import { statsStage } from '@plitzi/sdk-kernel/stats';

import { iconFacesStage } from './iconFaces';
import { llmsTxtStage } from './llmsTxt';
import { maintenanceCopyStage, offlineWorkerStage, unavailableCopyStage, unavailableStandInStage } from './offline';
import { robotsTxtStage } from './robotsTxt';
import { rscStage } from './rsc';
import { securityTxtStage } from './securityTxt';
import { shareImageStage } from './shareImage';
import { sitemapXmlStage } from './sitemapXml';
import { spaceDocumentStage } from './spaceDocument';
import { notFoundStage, ssrStage } from './ssr';
import { styleSheetStage } from './styleSheet';
import { testPageStage } from './testPage';
import { cspReportStage } from '../http/stages/cspReport';
import { defaultFaviconStage } from '../http/stages/defaultFavicon';
import { fontAssetsStage } from '../http/stages/fontAssets';
import { googleFontsStage } from '../http/stages/googleFonts';
import { pluginAssetsStage } from '../http/stages/pluginAssets';
import { sdkAssetsStage } from '../http/stages/sdkAssets';
import { signInStage } from '../http/stages/signInRoute';
import { spaceMaintenanceStage } from '../http/stages/spaceMaintenance';

import type { ResolvedServices } from './resolve';
import type { PipelineExtensions, SSRContext } from '../http/pageContext';
import type { PageEngine } from '@plitzi/sdk-kernel/engine';
import type { Stage } from '@plitzi/sdk-kernel/http';

// The page-serving pipeline. This is the single place that decides which stages a page server runs, so no
// stage — and not the dispatcher — branches on which services are enabled. Order matters: static assets first,
// then the self-gating extensions before the auth middleware chain, then the data services.
export const buildPagePipeline = (
  services: ResolvedServices,
  extensions: PipelineExtensions = {},
  engine?: PageEngine
): Stage<SSRContext>[] => {
  const stages: Stage<SSRContext>[] = [
    healthStage,
    statsStage,
    // Under maintenance, a page and a call are answered 503 — the operator's token passing — before anything reads them.
    maintenanceStage,
    // A tenant named by its path is taken off the request before anything reads it: whatever its page asks this host
    // for under `/acme` — a file, its sign-in, an action — is what the space answers at the root, for that tenant. The
    // platform's own paths (`/_plitzi`, `/_action`) begin with `_`, which no tenant's slug does.
    tenantPathStage,
    publicDirStage,
    defaultFaviconStage,
    cspReportStage,
    // Before the reservation of `/.well-known/` (which answers 404 for the rest of it): the one file of it a space says.
    ...(services.ssr ? [securityTxtStage] : []),
    wellKnownStage,
    pluginAssetsStage,
    fontAssetsStage,
    googleFontsStage,
    signInStage,
    configStaticStage,
    sdkAssetsStage,
    // The worker that keeps the space's maintenance page for when the server cannot be reached.
    ...(services.ssr ? [offlineWorkerStage] : [])
  ];

  stages.push(...(extensions.preAuth ?? []));

  // A page of another origin asking to call with the space's key: its preflight carries nothing to check.
  stages.push(renderGrantPreflightStage);

  // Every stage from here on writes for whoever reaches it, cookie or none: a write another site caused stops here.
  stages.push(crossSiteWritesStage);

  // A host whose space cannot be resolved — its stores gone — answered its kept unavailable page, where it has one.
  if (services.ssr) {
    stages.push(unavailableStandInStage);
  }

  stages.push(createMiddlewaresStage());

  // Once the space is resolved: one its key chose answers the page that holds the key, whatever it is then asked.
  stages.push(renderGrantCorsStage);

  // Once the host is resolved and the visitor known: a space under maintenance answers its visitors' pages and calls.
  stages.push(spaceMaintenanceStage);

  // The copy of the space's maintenance page that worker keeps, drawn by the page renderer as a maintenance is.
  if (services.ssr) {
    stages.push(maintenanceCopyStage);
    // And the copy of its unavailable page, drawn by the page renderer as the space cannot be served.
    stages.push(unavailableCopyStage);
  }

  if (services.rsc) {
    stages.push(rscStage);
  }

  // The engine's endpoints sit with the data services and after the auth middleware chain: a write may depend on who
  // the visitor is.
  stages.push(...(engine?.endpoints ?? []));

  stages.push(...(extensions.data ?? []));

  // After the deployment's own data stages, so a route of its own under `/api/` is its own; before the pages, which
  // never own `/api` (its slug is refused).
  stages.push(...(engine?.routes ?? []));

  if (services.ssr) {
    stages.push(spaceDocumentStage);
    stages.push(styleSheetStage);
    stages.push(testPageStage);
    stages.push(iconFacesStage);
    stages.push(robotsTxtStage);
    stages.push(shareImageStage);
    stages.push(sitemapXmlStage);
    stages.push(llmsTxtStage);
  }

  stages.push(services.ssr ? ssrStage : notFoundStage);

  return stages;
};
