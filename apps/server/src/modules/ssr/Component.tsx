import PlitziSdk from '@plitzi/plitzi-sdk';

import type { SSRPlugin } from '../../types';
import type {
  BadgeLinks,
  OfflineDataRaw,
  Environment,
  RenderMode,
  Server,
  SignedInTestAccount,
  SSRRenderResult,
  Theme,
  ColorScheme
} from '@plitzi/sdk-shared';
import type { VisitorFacts } from '@plitzi/sdk-shared/audiences';
import type { ConsentDecision } from '@plitzi/sdk-shared/consent';
import type { ExperimentAssignments } from '@plitzi/sdk-shared/experiments';
import type { RolloutBuckets } from '@plitzi/sdk-shared/flags';
import type { UnavailableFacts } from '@plitzi/sdk-shared/navigation';

export type ComponentProps = {
  server: Partial<Server>;
  renderMode?: Extract<RenderMode, 'raw'>;
  environment?: Environment;
  previewMode?: boolean;
  offlineData?: OfflineDataRaw;
  plugins?: Record<string, SSRPlugin>;
  ssrResult?: SSRRenderResult;
  sdkDevToolsStylePath?: string;
  sdkIconsStylePath?: string;
  debugMode?: boolean;
  /** Set when the metering adapter degrades this render: the account behind this space is over its quota. */
  overQuota?: boolean;
  /** The space's maintenance this visitor is held to: its maintenance page shown at whatever address. */
  maintenance?: { since: string; until?: string; message?: string };
  /** The space's unavailable page drawn in the page's place, and why: an essential provider failed, or this is its copy. */
  unavailable?: UnavailableFacts;
  /** Set when the metering adapter says the space has nearly spent its allowance. */
  quotaNear?: boolean;
  /** Set when the metering adapter keeps the deployment's badge on this render. */
  badge?: BadgeLinks;
  /** The theme this document was rendered with, from the visitor's cookie. See `prepareRender`. */
  theme?: Theme;
  /** The scheme the visitor's machine asks for, as this request said it — what a `system` theme is drawn as. */
  scheme?: ColorScheme;
  /** The kept state the first paint depends on (`settings.paintedState`), from the visitor's cookie. */
  state?: Record<string, unknown>;
  /** The flags this deployment decides (`config.flags`). */
  serverFlags?: Record<string, boolean>;
  /** The flags a tester forced, for a page allowed to debug. See `prepareRender`. */
  forcedFlags?: Record<string, boolean>;
  /** The variant each of the space's A/B tests is drawn with for this visitor. See `prepareRender`. */
  serverExperiments?: ExperimentAssignments;
  /** The variants a tester forced, for a page allowed to debug. See `prepareRender`. */
  forcedExperiments?: ExperimentAssignments;
  /** The experiments drawn for this visitor by this render. See `prepareRender`. */
  drawnExperiments?: string[];
  /** The visitor's places in the space's gradual rollouts. See `prepareRender`. */
  serverRollout?: RolloutBuckets;
  /** What the space's audiences read of the visitor. See `prepareRender`. */
  serverVisitor?: VisitorFacts;
  /** What the visitor decided of the site's cookies, from their cookie. See `prepareRender`. */
  consent?: ConsentDecision;
  /** The test account a test runner's page is drawn as. See `requestTestAccount`. */
  testAccount?: SignedInTestAccount;
  /** The instant the page is drawn at, for a space that shows things by the time. See `prepareRender`. */
  renderedAt?: number;
};

const Component = ({
  server,
  renderMode = 'raw',
  previewMode = true,
  offlineData,
  environment = 'main',
  plugins,
  ssrResult,
  sdkDevToolsStylePath,
  sdkIconsStylePath,
  debugMode = false,
  overQuota,
  maintenance,
  unavailable,
  quotaNear,
  badge,
  theme,
  scheme,
  state,
  serverFlags,
  forcedFlags,
  serverExperiments,
  forcedExperiments,
  drawnExperiments,
  serverRollout,
  serverVisitor,
  consent,
  testAccount,
  renderedAt
}: ComponentProps) => {
  // The response channel travels inside the server surface rather than as a prop of its own. Merged here, after
  // `prepareRender` has already serialized `server` for the browser, so this render-only object never ships.
  const serverWithResult = { ...server, ssr: { ...server.ssr, renderResult: ssrResult } };

  return (
    <PlitziSdk
      environment={environment}
      server={serverWithResult}
      previewMode={previewMode}
      renderMode={renderMode}
      offlineMode={!!offlineData && Object.keys(offlineData).length > 0}
      offlineData={offlineData}
      sdkDevToolsStylePath={sdkDevToolsStylePath}
      sdkIconsStylePath={sdkIconsStylePath}
      debugMode={debugMode}
      {...(overQuota === undefined ? {} : { overQuota })}
      {...(maintenance === undefined ? {} : { maintenance })}
      {...(unavailable === undefined ? {} : { unavailable })}
      {...(quotaNear === undefined ? {} : { quotaNear })}
      {...(badge === undefined ? {} : { badge })}
      {...(theme === undefined ? {} : { theme })}
      {...(scheme === undefined ? {} : { scheme })}
      {...(state === undefined ? {} : { state })}
      {...(serverFlags === undefined ? {} : { serverFlags })}
      {...(forcedFlags === undefined ? {} : { forcedFlags })}
      {...(serverExperiments === undefined ? {} : { serverExperiments })}
      {...(forcedExperiments === undefined ? {} : { forcedExperiments })}
      {...(drawnExperiments === undefined ? {} : { drawnExperiments })}
      {...(serverRollout === undefined ? {} : { serverRollout })}
      {...(serverVisitor === undefined ? {} : { serverVisitor })}
      {...(consent === undefined ? {} : { consent })}
      {...(testAccount === undefined ? {} : { testAccount })}
      {...(renderedAt === undefined ? {} : { renderedAt })}
    >
      {plugins &&
        Object.keys(plugins).map(key => (
          <PlitziSdk.Plugin key={key} renderType={key} component={plugins[key].component} {...plugins[key].props} />
        ))}
    </PlitziSdk>
  );
};

export default Component;
