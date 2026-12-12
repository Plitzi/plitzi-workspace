import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import useDesignSystem from '../../useDesignSystem';

import type { ChangeEvent } from 'react';

/**
 * Locking the space's design system: its variables, classes, tokens, fonts and components changed by its leads alone
 * — Design lead, Can publish, Full access — whoever else uses them and asks for changes. Set by who manages the space.
 */
const DesignSystemSettings = () => {
  const { state, refresh } = useDesignSystem();
  const { mutate } = useBuilderNetwork();
  const { may } = useSpaceAccess();
  const [refused, setRefused] = useState<string | undefined>();

  const handleLock = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const answer = await mutate('SpaceSetDesignSystemLock', { locked: e.target.checked }, true);
      setRefused(answer.error ? (refusalOf(answer.error) ?? 'The lock could not be changed.') : undefined);
      await refresh();
    },
    [mutate, refresh]
  );

  return (
    <ViewPage
      title="Design system"
      description="Variables, classes, tokens, fonts and components: what every page is made of."
    >
      {refused && <Notice tone="caution">{refused}</Notice>}
      {state && !state.gate.included && (
        <Notice
          tone="info"
          {...(state.gate.upgradeUrl ? { link: { href: state.gate.upgradeUrl, label: 'See the plans' } } : {})}
        >
          A locked design system comes with {state.gate.requires ?? 'a higher plan'}
          {state.locked ? '; it is kept locked here, and not held until then.' : '.'}
        </Notice>
      )}
      <ViewSection
        title="Lock"
        description="Locked, only who may change the design system does; everyone else uses it, and asks for a change in a comment."
      >
        <Checkbox
          size="xs"
          id="design-system-lock"
          label="Lock the design system"
          checked={state?.locked ?? false}
          disabled={!may('spaceManage') || !state}
          onChange={handleLock}
        />
        {state && (
          <p className="text-ui-fg-muted text-xs">
            Who may change it:{' '}
            {state.editors.length > 0
              ? state.editors.map(person => `@${person.name}`).join(', ')
              : 'nobody yet — give someone Design lead'}
            .
          </p>
        )}
        <p className="text-ui-fg-muted text-xs">
          For a big change, make it on a branch: share it with its preview link, compare it with the draft, and merge it
          once it is approved.
        </p>
      </ViewSection>
    </ViewPage>
  );
};

export default DesignSystemSettings;
