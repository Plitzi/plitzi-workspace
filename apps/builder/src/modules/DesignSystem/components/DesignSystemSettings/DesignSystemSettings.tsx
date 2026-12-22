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
      description="Variables, classes, tokens, fonts and components: the building blocks of every page."
    >
      {refused && <Notice tone="caution">{refused}</Notice>}
      {state && !state.gate.included && (
        <Notice
          tone="info"
          {...(state.gate.upgradeUrl ? { link: { href: state.gate.upgradeUrl, label: 'See the plans' } } : {})}
        >
          Locking the design system is included in {state.gate.requires ?? 'a higher plan'}
          {state.locked ? '. The setting is kept here, but has no effect until then.' : '.'}
        </Notice>
      )}
      <ViewSection
        title="Lock"
        description="When locked, only people with permission can change the design system. Everyone else can use it, and ask for changes in a comment."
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
            Who can change it:{' '}
            {state.editors.length > 0
              ? state.editors.map(person => `@${person.name}`).join(', ')
              : 'nobody yet. Give someone the Design lead role'}
            .
          </p>
        )}
        <p className="text-ui-fg-muted text-xs">
          Make big changes on a branch: share its preview link, compare it with the draft, and merge it once it is
          approved.
        </p>
      </ViewSection>
    </ViewPage>
  );
};

export default DesignSystemSettings;
