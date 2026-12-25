import Button from '@plitzi/plitzi-ui/Button';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import clsx from 'clsx';
import { use, useCallback, useMemo, memo } from 'react';

import { get } from '@plitzi/sdk-shared/helpers';
import { PLITZI_MARK_DATA_URL } from '@plitzi/sdk-shared/schema';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { useTheme } from '@plitzi/sdk-shared/theme/react';
import useWorkingBranch from '@pmodules/Branches/useWorkingBranch';
import BuilderSearchButton from '@pmodules/Builder/components/BuilderSearch/components/BuilderSearchButton';
import CollaboratorButton from '@pmodules/Collaboration/components/CollaboratorButton';
import ExportSpace from '@pmodules/Export';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { InboxButton } from '@pmodules/Notifications';
import QueueHealthContext, { NOT_SAVED_YET } from '@pmodules/Queue/QueueHealthContext';
import { ShortcutsHelpContext } from '@pmodules/Shortcuts';
import { issuesFromError, VERSION_REFUSED } from '@pmodules/Space/helpers/spaceIssues';
import useIssuesReadAgain from '@pmodules/Space/hooks/useIssuesReadAgain';
import useShowSpaceIssues from '@pmodules/Space/hooks/useShowSpaceIssues';
import useSpaceEntitlements, { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';
import useSpaceIssues from '@pmodules/Space/hooks/useSpaceIssues';

import AgentPanel from './AgentPanel';
import AgentSkillsLink from './AgentPanel/components/AgentSkillsLink';
import { consoleUrlOf } from './consoleUrl';
import DisplayModeButtons from './DisplayModeButtons';
import HeaderMenu from './HeaderMenu';
import HeaderPopover from './HeaderPopover';
import { helpItemsOf } from './helpItems';
import HistoryButtons from './HistoryButtons';
import IssuesButton from './IssuesButton';
import MaintenanceBadge from './MaintenanceBadge';
import MoreCollaborators from './MoreCollaborators';
import PageHeader from './PageHeader';
import PlanBadge from './PlanBadge';
import PreviewModeButtons from './PreviewModeButtons';
import QuotaMeter from './QuotaMeter';
import DraftPanel from './ReleaseCluster/DraftPanel';
import { draftStatus } from './ReleaseCluster/draftStatus';
import { attentionTone, targetAttention } from './ReleaseCluster/targetAttention';
import useDraftStatus from './ReleaseCluster/useDraftStatus';
import RoleBadge from './RoleBadge';
import RuntimeIdleNotice from './RuntimeIdleNotice';
import ViewButtons from './ViewButtons';
import ZoomButtons from './ZoomButtons';
import AppContext from '../../AppContext';
import { useCanvasShown } from '../../helpers/activeView';
import { PUBLISHED_ENVIRONMENTS, revisionName } from '../../helpers/environments';
import { FORM_MODAL, SHEET_MODAL, WIDE_MODAL } from '../../helpers/modalSizes';
import useOpenSettings from '../../hooks/useOpenSettings';
import useSpaceTargets from '../../hooks/useSpaceTargets';
import PublishSheet from '../../models/PublishSheet';
import SnapshotForm from '../../models/SnapshotForm';

import type { SnapshotFormValues } from '../../models/SnapshotForm';
import type { Environment } from '@plitzi/sdk-shared';
import type { CSSProperties } from 'react';

/** How many of the others on the space the header draws, before a count of the rest: wide, and below 1280 px. */
const COLLABORATORS_WIDE = 4;
const COLLABORATORS_NARROW = 2;

const AppHeader = () => {
  const { theme, setTheme } = useTheme();
  const { docsUrl } = use(AppContext);
  const { openHelp } = use(ShortcutsHelpContext);
  const { showModal } = useModal();
  const { addToast } = useToast();
  const { mutate, webId, server } = useBuilderNetwork();
  const draft = useDraftStatus();
  const { whenSaved } = use(QueueHealthContext);
  const [collaborators] = useBuilderStore('collaboration.collaborators');
  const { refresh: refreshIssues } = useSpaceIssues();
  useIssuesReadAgain();
  const showSpaceIssues = useShowSpaceIssues();
  // What the space's plan does not include is shown locked, and leads to the plan that does.
  const { locked } = useSpaceEntitlements();
  // Snapshot and Publish are a publisher's: a role without them is not offered either.
  const { may, reads } = useSpaceAccess();
  const openSettings = useOpenSettings();
  // A branch is never published: its header says which branch it is, and the release cluster is the draft's.
  const workingBranch = useWorkingBranch();
  const publishes = may('spacePublish') && workingBranch === undefined;
  const snapshotsLocked = locked('snapshots');
  const openPlans = useCallback((url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  }, []);
  // The space's targets: what the header says needs a look, and where the draft is live as it is saved.
  const { targets, refresh: refreshTargets } = useSpaceTargets(publishes);
  const attention = useMemo(() => targetAttention(targets?.targets ?? []), [targets]);
  const tone = attentionTone(attention);
  const draftAddress = targets?.targets.find(target => target.plitziOwned && target.environment === 'main')?.domain;

  const canvasShown = useCanvasShown();

  /**
   * The publish sheet — on a snapshot just made, on a domain asked for, or on its history. It publishes, deploys and
   * says how it went itself.
   */
  const openPublish = useCallback(
    async (initial?: {
      environment?: Environment;
      revision?: number;
      domain?: string;
      view?: 'history' | 'maintenance';
    }) => {
      await showModal(
        <Modal.Header>
          <h4>Publishing</h4>
        </Modal.Header>,
        ({ onClose }) => (
          <Modal.Body size="custom" className="flex min-h-0 flex-col">
            <PublishSheet
              environment={initial?.environment}
              revision={initial?.revision}
              domain={initial?.domain}
              view={initial?.view}
              onClose={onClose}
            />
          </Modal.Body>
        ),
        undefined,
        SHEET_MODAL
      );
      await Promise.all([draft.refresh(), refreshTargets()]);
    },
    [draft, refreshTargets, showModal]
  );

  const handleClickSnapshot = useCallback(async () => {
    if (snapshotsLocked?.upgradeUrl) {
      openPlans(snapshotsLocked.upgradeUrl);

      return;
    }

    // An edit still on its way is not in the draft yet, nor in the version made of it.
    const isSaved = async () => {
      if (await whenSaved()) {
        return true;
      }

      addToast(NOT_SAVED_YET, { appeareance: 'error', autoDismiss: true, placement: 'top-right' });

      return false;
    };
    if (!(await isSaved())) {
      return;
    }

    // Read fresh before asking for a description: the server refuses a space with errors anyway, and finding that out
    // after filling in the form is finding it out one step too late.
    const issues = await refreshIssues();
    if (issues && issues.errors.length > 0) {
      await showSpaceIssues(issues, VERSION_REFUSED);

      return;
    }

    const response = await showModal<SnapshotFormValues>(
      <Modal.Header>
        <h4>Save a version</h4>
      </Modal.Header>,
      ({ onSubmit, onClose }) => (
        <Modal.Body>
          <SnapshotForm onClose={onClose} onSubmit={onSubmit} />
        </Modal.Body>
      ),
      undefined,
      FORM_MODAL
    );

    // Somebody else's or an undo made with the form open: waited for again.
    if (!response || !(await isSaved())) {
      return;
    }

    const { thenPublish, ...values } = response;
    const responseMutation = await mutate('SpacePublish', values, true);
    const refused = issuesFromError(responseMutation.error);
    if (refused) {
      // Saved between the check above and the publish: the server's reading is the one that counts.
      await showSpaceIssues({ errors: refused, warnings: [], suggestions: [] }, VERSION_REFUSED);
    } else if (responseMutation.result) {
      const { environment, revision } = responseMutation.result;
      await draft.refresh();
      // The environment the snapshot was asked into, as the answer names it.
      const kept = PUBLISHED_ENVIRONMENTS.find(published => published === environment);
      if (thenPublish && kept) {
        await openPublish({ environment: kept, revision });
      } else {
        addToast(
          <div>
            Saved as <b>{kept ? revisionName(kept, revision) : `${environment} version ${String(revision)}`}</b>.
            Publish it when it is ready.
          </div>,
          { appeareance: 'success', autoDismiss: true, placement: 'top-right' }
        );
      }
    } else if (responseMutation.error) {
      addToast(responseMutation.error instanceof Error ? responseMutation.error.message : responseMutation.error, {
        appeareance: 'error',
        autoDismiss: true,
        placement: 'top-right'
      });
    }
  }, [
    addToast,
    draft,
    mutate,
    openPlans,
    openPublish,
    refreshIssues,
    showModal,
    showSpaceIssues,
    snapshotsLocked,
    whenSaved
  ]);

  // Always the sheet, whatever the plan: it shows the space live at its own address and says which plan includes a
  // domain of its own — sent to the plans instead, somebody whose site was already live was told it was not theirs to
  // publish. It opens on the latest changes; a version kept before is one choice away.
  const handleClickPublish = useCallback(
    async (domain?: string) => {
      await openPublish({ domain });
    },
    [openPublish]
  );

  const handleOpenMaintenance = useCallback(() => {
    void openPublish({ view: 'maintenance' });
  }, [openPublish]);

  const status = draftStatus(draft.newest, draft.changes);

  const handleClickExport = useCallback(async () => {
    await showModal(
      <Modal.Header>
        <h4>Export space</h4>
      </Modal.Header>,
      <Modal.Body>
        <ExportSpace />
      </Modal.Body>,
      undefined,
      WIDE_MODAL
    );
  }, [showModal]);

  const origin = useMemo(() => {
    if (typeof window !== 'undefined') {
      return get(window, 'location.origin', 'https://plitzi.com');
    }

    return 'https://plitzi.com';
  }, []);
  const [[permanentUrl, spaceName]] = useBuilderStore(['schema.definition.permanentUrl', 'schema.definition.name']);
  const consoleUrl = consoleUrlOf(origin, permanentUrl, webId);

  return (
    <div
      id="builder-header"
      className={clsx(
        'border-ui-line-strong bg-ui-panel text-ui-fg flex h-12 items-center justify-between gap-3 border-b px-4'
      )}
    >
      {/*
        The bar needed 1,564 px, and Snapshot and Publish went past the window from 1440 down. They never leave now: the
        actions do not shrink, and where the window is still too narrow it is the left side — the page, the search, the
        history, the views — that gives way, scrolling inside itself. Nothing is taken out of the bar.

        What the controls say grows with the room, by tiers measured whole: from 1920 px the devices and the canvas's
        views are buttons and the words come (plan, the canvas's width); from 2200 px the draft's status in full
        and the quota's unit; below 1920 px those are menus with a name; below 1680 px Agent loses its word; below 1600 px
        Save version is its icon; below 1440 px the view loses its word; below 1400 px the device loses its own and the
        draft's status is its dot; below 1280 px (laptops at 1080) the logo and the menus lose their chevrons, the plan
        its name, a clean issues check its place, and the collaborators' stack draws two; below 1120 px Upgrade leaves,
        and below 1040 px the account with it (the console has both). Each tier fits with somebody else on the space.
      */}
      <div className="flex h-full min-w-0 shrink [scrollbar-width:none] items-center gap-3 overflow-x-auto overflow-y-hidden max-[1519px]:gap-2">
        {/* The logo is the builder's menu: the way back to the space's console, the export, the help, the theme. */}
        <HeaderMenu
          id="plitzi-logo"
          label="Plitzi menu"
          triggerClassName="bg-ui-raised text-ui-fg hover:bg-ui-hover flex h-8 w-20 shrink-0 cursor-pointer items-center justify-between rounded-lg pr-2 pl-3 transition-colors max-[1279px]:w-10 max-[1279px]:justify-center max-[1279px]:px-0"
          trigger={
            <>
              <img src={PLITZI_MARK_DATA_URL} className="h-6 w-6" alt="" />
              <i className="fa-solid fa-chevron-down text-xs max-[1279px]:hidden" />
            </>
          }
          sections={[
            {
              items: [
                {
                  id: 'header-back',
                  label: 'Back to the space',
                  icon: 'fa-solid fa-arrow-left',
                  onSelect: () => window.location.assign(consoleUrl)
                },
                {
                  id: 'header-export',
                  label: 'Export',
                  icon: 'fa-solid fa-download',
                  onSelect: () => void handleClickExport()
                }
              ]
            },
            { label: 'Help', items: helpItemsOf(docsUrl, openHelp) },
            {
              label: 'Theme',
              items: (
                [
                  ['light', 'Light', 'fa-solid fa-sun'],
                  ['dark', 'Dark', 'fa-solid fa-moon'],
                  ['system', 'System', 'fa-solid fa-desktop']
                ] as const
              ).map(([mode, label, icon]) => ({
                id: `header-theme-${mode}`,
                label,
                icon,
                checked: theme === mode,
                onSelect: () => setTheme(mode)
              }))
            }
          ]}
        />
        <PageHeader />
        <BuilderSearchButton />
        <HistoryButtons />
        <InboxButton />
        {canvasShown && <ViewButtons />}
      </div>
      {canvasShown && (
        <div className="flex h-full shrink-0 items-center gap-2 min-[1920px]:gap-4">
          <DisplayModeButtons />
          <ZoomButtons />
        </div>
      )}
      <div className="flex h-full shrink-0 items-center gap-2 min-[1920px]:gap-3">
        {/*
          Whoever else is on the space, stacked: each a little over the one before, ringed in the header's colour so
          the two stay apart, the one under the pointer brought to the front — four at most (two below 1280 px), and
          how many more after them.
        */}
        <div className="flex items-center">
          {collaborators.map((collaborator, index) => (
            <span
              key={collaborator.instanceId}
              className={clsx(
                // Filled behind: the avatar's ring stands off its disc, and through that gap the one under it showed —
                // as if the later sat over the earlier.
                'bg-ui-panel ring-ui-panel relative z-(--stack) rounded-full ring-2 focus-within:z-50 hover:z-50',
                {
                  '-ml-1.5': index > 0,
                  'max-[1279px]:hidden': index >= COLLABORATORS_NARROW,
                  hidden: index >= COLLABORATORS_WIDE
                }
              )}
              // The first on top, each after under it — and the one under the pointer over them all (`hover:z-50`).
              style={{ '--stack': collaborators.length - index } as CSSProperties}
            >
              <CollaboratorButton collaborator={collaborator} />
            </span>
          ))}
          {collaborators.length > COLLABORATORS_WIDE && (
            <MoreCollaborators hidden={collaborators.slice(COLLABORATORS_WIDE)} className="max-[1279px]:hidden" />
          )}
          {collaborators.length > COLLABORATORS_NARROW && (
            <MoreCollaborators
              hidden={collaborators.slice(COLLABORATORS_NARROW)}
              className="hidden max-[1279px]:block"
            />
          )}
        </div>
        <PreviewModeButtons />
        {/* An AI agent on this space: as a collaborator over the MCP, or on the person's computer with the CLI. */}
        {may('spaceUpdate') && permanentUrl && (
          <HeaderPopover
            id="header-agent"
            label="Work on this space with an AI agent"
            title="Work with an AI agent (Claude Code, OpenCode, Gemini CLI or Codex), here or on your computer with the CLI"
            align="end"
            wide
            triggerClassName="border-ui-line-strong text-ui-fg hover:bg-ui-hover aria-expanded:bg-ui-hover flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors"
            trigger={
              <>
                <i className="fa-solid fa-wand-magic-sparkles text-xs" />
                <span className="hidden min-[1680px]:inline">Agent</span>
              </>
            }
          >
            {close => (
              <>
                <AgentPanel name={spaceName || permanentUrl} permanentUrl={permanentUrl} mcpServer={server.mcpServer} />
                {may('spaceCode') && <AgentSkillsLink onOpened={close} />}
              </>
            )}
          </HeaderPopover>
        )}
        {reads('spaceCode') && <RuntimeIdleNotice />}
        <IssuesButton />
        {/* The account, as one group: the space's quota, its plan and the person's role on it. */}
        {/* 3 px all round, and each part's corners the group's less that: a part hovered sits evenly inside it. */}
        <div className="border-ui-line flex h-8 items-stretch gap-1 rounded-lg border p-[3px] pr-1 max-[1039px]:hidden">
          <QuotaMeter />
          <PlanBadge />
          <RoleBadge />
        </div>
        {/* Whoever may publish ends it in the Publish sheet; everyone else is told. */}
        <MaintenanceBadge onOpen={publishes ? handleOpenMaintenance : undefined} />
        {/*
          The release cluster: the draft — what it is against the last snapshot, opened as a panel of its
          own with Snapshot as its next step — then Publish, the header's one primary, whose menu holds the rollbacks and
          the history; its dot says when a target needs attention.
        */}
        {publishes && (
          <div className="border-ui-line flex items-center gap-2 border-l pl-3">
            {/*
              The draft and its next step, one control: its status opens what changed, Snapshot keeps it — as Publish
              is one control with its menu.
            */}
            <div className="border-ui-line-strong flex h-8 items-stretch rounded-lg border">
              <HeaderPopover
                id="header-draft-status"
                label="Draft"
                title={`${status.words}. See what changed and where it is live`}
                align="end"
                triggerClassName={clsx(
                  'text-ui-fg-subtle hover:bg-ui-hover hover:text-ui-fg flex h-full shrink-0 cursor-pointer items-center gap-1.5 rounded-l-[7px] px-2.5 text-xs whitespace-nowrap transition-colors',
                  'aria-expanded:bg-ui-hover aria-expanded:text-ui-fg'
                )}
                trigger={
                  <>
                    <span
                      className={clsx(
                        'h-1.5 w-1.5 rounded-full',
                        draft.loading ? 'bg-ui-line-strong' : status.pending ? 'bg-amber-500' : 'bg-emerald-500'
                      )}
                    />
                    <span className="hidden min-[2200px]:inline">{status.words}</span>
                    {/* Short of room (below 1400 px), the dot alone: its title and panel say the rest. */}
                    <span className="hidden min-[1400px]:inline min-[2200px]:hidden">{status.short}</span>
                    <i className="fa-solid fa-chevron-down text-[9px] opacity-60 max-[1279px]:hidden" />
                  </>
                }
              >
                {close => (
                  <DraftPanel
                    newest={draft.newest}
                    changes={draft.changes}
                    loading={draft.loading}
                    draftAddress={draftAddress}
                    attention={attention}
                    snapshotLocked={snapshotsLocked !== undefined}
                    onSnapshot={() => {
                      close();
                      void handleClickSnapshot();
                    }}
                    onPublish={domain => {
                      close();
                      void handleClickPublish(domain);
                    }}
                  />
                )}
              </HeaderPopover>
              <button
                id="header-snapshot"
                type="button"
                // Its name whole, though a narrow header shows its icon alone: a "Save" would say the draft is not saved.
                aria-label="Save version"
                title={
                  snapshotsLocked
                    ? `${snapshotsLocked.label} are included in the ${snapshotsLocked.requires ?? ''} plan. Click to see the plans.`
                    : 'Save version: keep the current draft as a version you can publish, compare or go back to.'
                }
                className="border-ui-line-strong text-ui-fg hover:bg-ui-hover flex shrink-0 cursor-pointer items-center gap-1.5 rounded-r-[7px] border-l px-3 text-sm font-medium transition-colors"
                onClick={() => void handleClickSnapshot()}
              >
                {snapshotsLocked && <i className="fa-solid fa-lock text-xs" />}
                {/* Trimmed to its capitals: the line box keeps room for descenders these words have none of. */}
                {/* Below 1600 px its icon alone — its title says what it does. */}
                <i className="fa-solid fa-floppy-disk text-xs min-[1600px]:hidden" aria-hidden />
                <span className="hidden [text-box:trim-both_cap_alphabetic] min-[1600px]:inline">Save version</span>
              </button>
            </div>
            {/* As tall as the draft's control beside it (`h-8`): the button's own size stood two pixels taller. */}
            <div className="flex h-8 items-stretch">
              <Button
                id="header-publish"
                size="custom"
                className="h-full items-center gap-1.5 rounded-l-md px-3 text-sm"
                title="Publish: see where your site is live and what each domain shows."
                onClick={() => void handleClickPublish()}
              >
                {/* Centred by its capitals, as Save version beside it: its line box sat it 2 px above the middle. */}
                <span className="[text-box:trim-both_cap_alphabetic]">Publish</span>
              </Button>
              <HeaderMenu
                id="header-publish-more"
                label={tone ? `More publishing — ${attention.at(0)?.domain ?? ''} needs attention` : 'More publishing'}
                align="end"
                triggerClassName="bg-primary-500 hover:bg-primary-600 dark:bg-primary-400 dark:hover:bg-primary-500 relative flex h-full cursor-pointer items-center rounded-r-md border-l border-white/25 px-2 text-white"
                trigger={
                  <>
                    <i className="fa-solid fa-chevron-down text-[10px]" />
                    {tone && (
                      <span
                        className={clsx(
                          'ring-ui-panel absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full ring-2',
                          tone === 'danger'
                            ? 'bg-red-500'
                            : tone === 'progress'
                              ? 'bg-sky-400 motion-safe:animate-pulse'
                              : 'bg-amber-500'
                        )}
                      />
                    )}
                  </>
                }
                sections={[
                  ...(targets && targets.targets.some(target => target.rollback)
                    ? [
                        {
                          label: 'Roll back',
                          items: targets.targets.flatMap(target =>
                            target.rollback
                              ? [
                                  {
                                    id: `header-rollback-${String(target.id)}`,
                                    label: target.domain,
                                    detail: `To ${target.rollback.environment === 'main' ? 'the draft' : revisionName(target.rollback.environment, target.rollback.revision)}, which it showed before`,
                                    icon: 'fa-solid fa-rotate-left',
                                    onSelect: () => void openPublish({ domain: target.domain, view: 'history' })
                                  }
                                ]
                              : []
                          )
                        }
                      ]
                    : []),
                  {
                    items: [
                      {
                        id: 'header-release-history',
                        label: 'Release history',
                        detail: 'Every publish and rollback, by domain',
                        icon: 'fa-solid fa-clock-rotate-left',
                        onSelect: () => void openPublish({ view: 'history' })
                      },
                      {
                        id: 'header-targets',
                        label: 'Domains',
                        detail: 'Add a domain, check its DNS, and set where it is served and its security',
                        icon: 'fa-solid fa-link',
                        onSelect: () => openSettings('domains', '')
                      }
                    ]
                  }
                ]}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default memo(AppHeader);
