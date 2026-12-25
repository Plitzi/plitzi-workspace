import Flex from '@plitzi/plitzi-ui/Flex';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback, useMemo, useState } from 'react';

import { workingPlaceHeaders } from '@plitzi/sdk-shared/branches';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { familyUsesInCss } from '@plitzi/sdk-shared/style';
import { useConfirm } from '@plitzi/sdk-style/builder';
import EmptyState from '@pmodules/App/components/EmptyState';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import { NotOnBranch, useWorkingBranch } from '@pmodules/Branches';
import { platformFetch } from '@pmodules/Network/helpers/platformVersion';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useSpaceEntitlements from '@pmodules/Space/hooks/useSpaceEntitlements';

import AddGoogleFont from './components/AddGoogleFont';
import AddHostedFont from './components/AddHostedFont';
import AddRemoteFont from './components/AddRemoteFont';
import AddSystemFont from './components/AddSystemFont';
import FontRow from './components/FontRow';

import type { SpaceFont } from '@plitzi/sdk-shared';
import type { ViewTab } from '@pmodules/App/components/ViewTabs';

/** Module-level, so a space that declares nothing keeps one reference across every render. */
const NO_FONTS: SpaceFont[] = [];

type FontSourceTab = 'google' | 'upload' | 'external' | 'system';

const TABS: readonly ViewTab<FontSourceTab>[] = [
  { id: 'google', label: 'Google', icon: 'fa-brands fa-google' },
  { id: 'upload', label: 'Upload', icon: 'fa-solid fa-arrow-up-from-bracket' },
  { id: 'external', label: 'External', icon: 'fa-solid fa-link' },
  { id: 'system', label: 'System', icon: 'fa-solid fa-desktop' }
];

/**
 * What this space loads, and where each family comes from.
 *
 * A space-level panel rather than something under an element's typography, because a font is a resource: it costs
 * a request, it belongs to the space, and the element inspector only ever picks from what is declared here.
 */
const Fonts = () => {
  const [from, setFrom] = useState<FontSourceTab>('google');
  const confirm = useConfirm();
  const { addToast } = useToast();
  const branch = useWorkingBranch();
  const { builderHandler } = use(BuilderContext);
  const { server, userKey, webId, place } = useBuilderNetwork();
  const { locked } = useSpaceEntitlements();
  const [mirroring, setMirroring] = useState<string>();
  const [[fonts = NO_FONTS, cache = '']] = useBuilderStore(['style.fonts', 'style.cache']);

  /**
   * How many rules take each family, by name or through a variable.
   *
   * Read off the compiled stylesheet, which is the only place that knows: a family is named by selectors all over
   * the space, and dropping one that is in use does not break those rules — it drops them to their fallback, which
   * is worth saying out loud before it happens.
   */
  const uses = useMemo(() => familyUsesInCss(cache), [cache]);

  const declared = useMemo(() => fonts.map(font => font.family), [fonts]);

  const handleAdd = useCallback(
    (font: SpaceFont) => {
      if (fonts.some(item => item.family === font.family)) {
        addToast(
          <span>
            <b>{font.family}</b> has already been added
          </span>,
          { appeareance: 'warning', autoDismiss: true, placement: 'top-right' }
        );

        return;
      }

      builderHandler('styleAddFont', font);
    },
    [addToast, builderHandler, fonts]
  );

  const handleUpdate = useCallback(
    (family: string, font: SpaceFont) => builderHandler('styleUpdateFont', family, font),
    [builderHandler]
  );

  /**
   * Copy a Google family into this deployment's own store and declare what came back.
   *
   * The write goes through the same mutation every other font edit uses rather than the endpoint rewriting the
   * space: that is what puts it in the save queue, on the live channel and in the undo history.
   */
  const handleMirror = useCallback(
    async (family: string) => {
      // Its files are kept with the space, not the branch: as an image or a font file, copied on the draft alone.
      if (branch) {
        addToast(
          <span>
            Serving <b>{family}</b> from here stores its files in the space, which only works on the draft (Branches →
            Back to the draft). On the branch, use the font from Google.
          </span>,
          { appeareance: 'warning', autoDismiss: false, placement: 'top-right' }
        );

        return;
      }

      // Mirroring keeps a copy on the CDN: a site plan's. The server refuses it anyway; this says so first.
      const uploadsLocked = locked('cdnUploads');
      if (uploadsLocked?.upgradeUrl) {
        addToast(
          <span>
            {uploadsLocked.label} is included in the {uploadsLocked.requires} plan.{' '}
            <a href={uploadsLocked.upgradeUrl} target="_blank" rel="noreferrer noopener">
              See the plans
            </a>
          </span>,
          { appeareance: 'warning', autoDismiss: false, placement: 'top-right' }
        );

        return;
      }

      setMirroring(family);

      try {
        const response = await platformFetch(`${server.apiServer}/spaces/${webId}/fonts/mirror`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'plitzi-access-token': userKey,
            'Content-Type': 'application/json',
            ...workingPlaceHeaders(place)
          },
          body: JSON.stringify({ family, environment: place.environment })
        });

        const body = (await response.json()) as SpaceFont & { error?: string; hint?: string };
        if (!response.ok) {
          addToast(<span>{[body.error, body.hint].filter(Boolean).join(' ')}</span>, {
            appeareance: 'error',
            autoDismiss: true,
            placement: 'top-right'
          });

          return;
        }

        builderHandler('styleUpdateFont', family, body);
        addToast(
          <span>
            <b>{family}</b> is now served from here
          </span>,
          { appeareance: 'success', autoDismiss: true, placement: 'top-right' }
        );
      } catch {
        addToast(
          <span>
            <b>{family}</b> could not be copied: Plitzi did not answer. Try it again.
          </span>,
          { appeareance: 'error', autoDismiss: true, placement: 'top-right' }
        );
      } finally {
        setMirroring(undefined);
      }
    },
    [branch, addToast, builderHandler, place, locked, server.apiServer, userKey, webId]
  );

  const handleRemove = useCallback(
    async (family: string) => {
      const used = uses.get(family) ?? 0;
      const response = await confirm({
        title: `Stop loading ${family}?`,
        body:
          used > 0
            ? `${String(used)} ${used === 1 ? 'rule still uses' : 'rules still use'} this font. They will show their fallback font instead, because this one will no longer be loaded.`
            : 'No rule of this space uses it. A font your data chooses is not seen here.',
        action: 'Stop loading it'
      });

      if (response) {
        builderHandler('styleRemoveFont', family);
      }
    },
    [builderHandler, confirm, uses]
  );

  return (
    <div className="flex h-full w-full flex-col gap-2 px-3 pt-2 pb-3">
      <Flex direction="column" gap={1} className="max-h-[45%] min-h-0 overflow-y-auto">
        {fonts.length === 0 && (
          <EmptyState
            size="panel"
            icon="fa-solid fa-font"
            title="No fonts yet"
            description="The space uses fonts that every device already has. Add one below: from Google, uploaded to the space or from an address."
          />
        )}
        {fonts.map(font => (
          <FontRow
            key={font.family}
            font={font}
            uses={uses.get(font.family) ?? 0}
            canMirror
            mirroring={mirroring === font.family}
            onRemove={handleRemove}
            onMirror={handleMirror}
          />
        ))}
      </Flex>
      <ViewTabs label="Add a font from" size="xs" tabs={TABS} selected={from} onSelect={setFrom} />
      <div className="flex min-h-0 grow basis-0 flex-col">
        {from === 'google' && <AddGoogleFont declared={declared} onAdd={handleAdd} />}
        {/* A font file uploaded is the space's, not the branch's: as an image, it is uploaded on the draft. */}
        {from === 'upload' && (
          <NotOnBranch what="Uploading font files">
            <AddHostedFont fonts={fonts} onAdd={handleAdd} onUpdate={handleUpdate} />
          </NotOnBranch>
        )}
        {from === 'external' && <AddRemoteFont onAdd={handleAdd} />}
        {from === 'system' && <AddSystemFont onAdd={handleAdd} />}
      </div>
    </div>
  );
};

export default Fonts;
