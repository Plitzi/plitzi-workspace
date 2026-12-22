import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { PopupProvider } from '@plitzi/plitzi-ui/Popup';
import { useCallback, useState, useMemo } from 'react';

import { DevToolsContainer } from '@plitzi/sdk-dev-tools';
import { GlobalSources } from '@plitzi/sdk-elements/dataSource';
import { InteractionsSourcesProvider } from '@plitzi/sdk-interactions';
import { declaredExperiments } from '@plitzi/sdk-shared/experiments';
import { useBuilderStore, useBuilderStoreGetter, useBuilderStoreSync } from '@plitzi/sdk-shared/store';
import { BranchCompareTab, compareAsked } from '@pmodules/Branches/components/BranchCompare';
import { DEFAULT_COMPARE_VIEW } from '@pmodules/Branches/components/BranchCompare/compare';
import { keptOnReload } from '@pmodules/StateManager/helpers';
import usePreviewDraws from '@pmodules/StateManager/hooks/usePreviewDraws';
import useSimulatedVisitor from '@pmodules/StateManager/hooks/useSimulatedVisitor';
import { withDraws } from '@pmodules/StateManager/previewDraws';

import AppContainer from './AppContainer';
import AppContext from './AppContext';
import AppProvider from './AppProvider';

import type { AppContextValue, VersionComparing } from './AppContext';
import type { DisplayMode, Environment, Server } from '@plitzi/sdk-shared';
import type { CompareChanges, CompareView, RevealRequest } from '@pmodules/Branches/components/BranchCompare/compare';
import type { CanvasZoom } from '@pmodules/Builder/helpers/canvasView';
import type { ReactNode } from 'react';

export type AppMainProps = {
  webKey?: string;
  webId: number;
  userKey?: string;
  instanceId?: string;
  server: Server;
  environment?: Environment;
  includeSubscriptions?: boolean;
  includeRealTime?: boolean;
  externalStyle?: string;
  state?: Record<string, unknown>;
  children?: ReactNode;
  debugMode?: boolean;
  functionsWorkerUrl?: string;
  sdkIconsStylePath?: string;
  docsUrl?: string;
};

const AppMain = ({
  webKey = '',
  webId,
  userKey = '',
  instanceId = '',
  server,
  environment = 'main',
  includeSubscriptions = true,
  includeRealTime = true,
  externalStyle = '',
  debugMode = false,
  functionsWorkerUrl = '',
  sdkIconsStylePath = '',
  docsUrl = ''
}: AppMainProps) => {
  const [previewMode, setPreviewMode] = useState(false);
  const [comparing, setComparing] = useState<string | undefined>();
  const [comparingVersion, setComparingVersion] = useState<VersionComparing | undefined>();
  const [compareView, setCompareView] = useState<CompareView>(DEFAULT_COMPARE_VIEW);
  const [compareReloads, setCompareReloads] = useState(0);
  const reloadComparison = useCallback(() => setCompareReloads(count => count + 1), []);
  const [compareChanges, setCompareChanges] = useState<CompareChanges | undefined>();
  const [revealRequest, setRevealRequest] = useState<RevealRequest | undefined>();
  const revealInComparison = useCallback(
    (id: string) => setRevealRequest(previous => ({ id, count: (previous?.count ?? 0) + 1 })),
    []
  );
  // Nothing compared, nothing listed.
  if (comparing === undefined && comparingVersion === undefined && compareChanges !== undefined) {
    setCompareChanges(undefined);
  }
  // Back to editing, the comparison is put away with the preview: opened again, the preview shows the page.
  if (!previewMode && (comparing !== undefined || comparingVersion !== undefined)) {
    setComparing(undefined);
    setComparingVersion(undefined);
  }

  const compareBranch = useCallback((branch?: string) => {
    setComparing(branch);
    setComparingVersion(undefined);
    if (branch !== undefined) {
      setPreviewMode(true);
    }
  }, []);

  // A snapshot set against the draft or another, in the same place and the same way as a branch: one comparison at a time.
  const compareVersion = useCallback((comparingNow?: VersionComparing) => {
    setComparingVersion(comparingNow);
    setComparing(undefined);
    if (comparingNow !== undefined) {
      setPreviewMode(true);
    }
  }, []);
  const [displayBorderComponents, setDisplayBorderComponents] = useStorage<AppContextValue['displayBorderComponents']>(
    'builder-state.app.displayBorderComponents',
    'black'
  );
  const [displayGrid, setDisplayGrid] = useStorage<boolean>('builder-state.app.displayGrid', false);
  // Kept across reloads: whoever is trying motion out reloads the page often, and Play was lost with each one.
  const [motionPlaying, setMotionPlaying] = useStorage<boolean>('builder-state.app.motionPlaying', false);
  const [motionReplays, setMotionReplays] = useState(0);
  const replayMotion = useCallback(() => {
    setMotionPlaying(true);
    setMotionReplays(count => count + 1);
  }, [setMotionPlaying]);
  const [pageLoads, setPageLoads] = useState(0);
  const [getRuntimeState, getSettings, getSchema, getShown, getPicked] = useBuilderStoreGetter([
    'runtime.state',
    'schema.settings',
    'schema',
    'experiments.qa',
    'previewPicked'
  ]);
  const [, setRuntimeState] = useBuilderStore('runtime.state');
  const [, setShown] = useBuilderStore('experiments.qa');
  const reloadPage = useCallback(() => {
    setRuntimeState(keptOnReload(getRuntimeState() ?? {}, getSettings()));
    setPageLoads(count => count + 1);
  }, [getRuntimeState, getSettings, setRuntimeState]);
  const newVisitor = useCallback(() => {
    // A first visit: every test nobody picked a variant of drawn again by its shares.
    setShown(withDraws(declaredExperiments(getSchema()), getShown() ?? {}, getPicked() ?? [], { fresh: true }));

    setRuntimeState({});
    setPageLoads(count => count + 1);
  }, [getPicked, getSchema, getShown, setRuntimeState, setShown]);
  const [ownZoom, setOwnZoom] = useStorage<CanvasZoom>('builder-state.app.zoom', 'fit');
  const [followedZoom, setFollowedZoom] = useState<number>();
  const zoom = followedZoom ?? ownZoom;
  const setZoom = useCallback(
    (next: CanvasZoom) => {
      setFollowedZoom(undefined);
      setOwnZoom(next);
    },
    [setOwnZoom]
  );
  // At the page's own size they may be fitted to their window, which nobody else has: one fitted here stays so.
  const followZoom = useCallback(
    (next: number) => setFollowedZoom(next === 1 && ownZoom === 'fit' ? undefined : next),
    [ownZoom]
  );
  // The device the canvas is drawn for, kept as the outlines and the grid are: a refresh no longer goes back to desktop.
  const [displayMode, setDisplayMode] = useStorage<DisplayMode>('builder-state.app.displayMode', 'desktop');
  const [mobilePreview, setMobilePreview] = useState(false);
  useBuilderStoreSync('displayMode', displayMode);
  useSimulatedVisitor(displayMode);
  usePreviewDraws(previewMode);
  // The surface this render happens on, published for the whole tree — the shared providers (auth, navigation,
  // global sources, interactions) read it from here instead of taking it as props from each surface that mounts them.
  useBuilderStoreSync(
    ['render.previewMode', 'render.debugMode', 'render.environment'],
    [previewMode, debugMode, environment]
  );

  const appValueMemo = useMemo(
    () => ({
      previewMode,
      debugMode,
      setPreviewMode,
      comparing,
      compareBranch,
      comparingVersion,
      compareVersion,
      compareView,
      setCompareView,
      compareReloads,
      reloadComparison,
      compareChanges,
      setCompareChanges,
      revealRequest,
      revealInComparison,
      displayBorderComponents,
      setDisplayBorderComponents,
      displayGrid,
      setDisplayGrid,
      motionPlaying,
      setMotionPlaying,
      motionReplays,
      replayMotion,
      pageLoads,
      reloadPage,
      newVisitor,
      zoom,
      setZoom,
      followZoom,
      displayMode,
      setDisplayMode,
      mobilePreview,
      setMobilePreview,
      functionsWorkerUrl,
      sdkIconsStylePath,
      docsUrl
    }),
    [
      previewMode,
      debugMode,
      setPreviewMode,
      comparing,
      compareBranch,
      comparingVersion,
      compareVersion,
      compareView,
      compareReloads,
      reloadComparison,
      compareChanges,
      setCompareChanges,
      revealRequest,
      revealInComparison,
      displayBorderComponents,
      setDisplayBorderComponents,
      displayGrid,
      setDisplayGrid,
      motionPlaying,
      setMotionPlaying,
      motionReplays,
      replayMotion,
      pageLoads,
      reloadPage,
      newVisitor,
      zoom,
      setZoom,
      followZoom,
      displayMode,
      setDisplayMode,
      mobilePreview,
      setMobilePreview,
      functionsWorkerUrl,
      sdkIconsStylePath,
      docsUrl
    ]
  );

  // A tab opened to compare a branch with the draft is that alone: no editor, nobody's presence, nothing live.
  const [compare] = useState(() => (typeof window === 'undefined' ? undefined : compareAsked(window.location.search)));

  const childrenMemo = useMemo(
    () => (
      <AppProvider
        instanceId={instanceId}
        webKey={webKey}
        webId={webId}
        environment={environment}
        userKey={userKey}
        server={server}
        includeSubscriptions={includeSubscriptions && !compare}
        includeRealTime={includeRealTime && !compare}
        debugMode={debugMode}
      >
        {compare ? (
          <BranchCompareTab branch={compare.branch} path={compare.path} />
        ) : (
          <GlobalSources>
            <InteractionsSourcesProvider>
              <PopupProvider renderLeftPopup={false} renderRightPopup={false} renderFloatingPopup={!previewMode}>
                <DevToolsContainer innerClassName="flex" enabled={debugMode} instanceId={instanceId}>
                  <AppContainer externalStyle={externalStyle} />
                </DevToolsContainer>
              </PopupProvider>
            </InteractionsSourcesProvider>
          </GlobalSources>
        )}
      </AppProvider>
    ),
    [
      instanceId,
      webKey,
      webId,
      environment,
      userKey,
      server,
      includeSubscriptions,
      includeRealTime,
      previewMode,
      debugMode,
      externalStyle,
      compare
    ]
  );

  return <AppContext value={appValueMemo}>{childrenMemo}</AppContext>;
};

export default AppMain;
