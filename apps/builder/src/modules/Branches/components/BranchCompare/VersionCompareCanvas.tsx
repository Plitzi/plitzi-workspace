import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback, useEffect, useState } from 'react';

import { placeKey } from '@plitzi/sdk-shared/branches';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import AppContext from '@pmodules/App/AppContext';
import { GUTTER, PANEL_WIDTH, PreviewDockContext } from '@pmodules/Builder/components/BuilderArea/previewDockRoom';
import useActivityAdded from '@pmodules/Network/hooks/useActivityAdded';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import BranchCompare from './BranchCompare';
import useComparedPath from './useComparedPath';

import type { VersionComparing } from '@pmodules/App/AppContext';

export type VersionCompareCanvasProps = { comparing: VersionComparing };

/** What redraws the draft's side: a change of its documents, by anyone. */
const CHANGE_KINDS = ['change'] as const;

/** Where each is drawn and what differs, as read; `failed` when it could not be. */
type Read = { url: string; baseUrl: string; elements: string[] } | 'loading' | 'failed';

/**
 * A snapshot set where the canvas is against the draft — or another snapshot: the one before, what a domain serves —
 * as a branch is (`BranchCompareCanvas`): the same comparison, looked at from the preview's panel, each drawn at its own
 * address.
 */
const VersionCompareCanvas = ({ comparing }: VersionCompareCanvasProps) => {
  const { version, against } = comparing;
  const { compareVersion, compareView, setCompareView, compareReloads, setCompareChanges, revealRequest } =
    use(AppContext);
  const { query } = useBuilderNetwork();
  const docked = use(PreviewDockContext);
  const [definition] = useBuilderStore('schema.definition');
  const path = useComparedPath();
  const [read, setRead] = useState<Read>('loading');
  // Another version asked: nothing of the last one's drawn while it is read.
  const versionKey = [version, against]
    .map(each => (each ? `${each.environment}:${String(each.revision)}` : 'draft'))
    .join('|');
  const [readFor, setReadFor] = useState(versionKey);
  if (readFor !== versionKey) {
    setReadFor(versionKey);
    setRead('loading');
  }

  // A change to the draft — by anyone, an agent too — draws its side again, and what differs is read again: set against
  // another snapshot, nothing it shows changes.
  const [changed, setChanged] = useState({ draft: 0, branch: 0 });
  const handleChanges = useCallback(
    (places: string[]) =>
      setChanged(previous =>
        !against && places.includes(placeKey({ environment: 'main' }))
          ? { ...previous, draft: previous.draft + 1 }
          : previous
      ),
    [against]
  );
  useActivityAdded(CHANGE_KINDS, handleChanges);

  const { environment, revision } = version;
  const againstEnvironment = against?.environment ?? 'main';
  const againstRevision = against?.revision;
  useEffect(() => {
    let current = true;
    void query(
      'SpaceVersionCompare',
      {
        fromEnvironment: againstEnvironment,
        ...(againstRevision === undefined ? {} : { fromRevision: againstRevision }),
        toEnvironment: environment,
        toRevision: revision
      },
      'network-only',
      true
    ).then(answer => {
      if (!current) {
        return;
      }

      const said = answer.result?.SpaceVersionCompare;
      setRead(
        said ? { url: said.toUrl, baseUrl: said.fromUrl, elements: said.elements.map(element => element.id) } : 'failed'
      );
    });

    return () => {
      current = false;
    };
  }, [againstEnvironment, againstRevision, changed.draft, environment, query, revision]);

  const handleStop = useCallback(() => compareVersion(undefined), [compareVersion]);

  if (typeof read === 'string' || !definition.permanentUrl) {
    return (
      <div className="text-ui-fg-muted absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm">
        {read === 'failed'
          ? `${version.title} could not be loaded. It may no longer exist.`
          : `Loading the draft and ${version.title}…`}
        {read === 'failed' && (
          <Button size="xs" intent="secondary" onClick={handleStop}>
            Back to the page
          </Button>
        )}
      </div>
    );
  }

  return (
    <BranchCompare
      key={versionKey}
      kind="version"
      branch={version.title}
      tone="sky"
      previewUrl={read.url}
      path={path}
      permanentUrl={definition.permanentUrl}
      view={compareView}
      onView={setCompareView}
      placement="canvas"
      reserveRight={docked ? PANEL_WIDTH + GUTTER * 2 : 0}
      changed={changed}
      reloads={compareReloads}
      onChanges={setCompareChanges}
      elementIds={read.elements}
      {...(against ? { base: { name: against.title, url: read.baseUrl } } : {})}
      {...(revealRequest ? { revealRequest } : {})}
    />
  );
};

export default VersionCompareCanvas;
