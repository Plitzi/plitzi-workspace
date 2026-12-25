import { useMemo, memo } from 'react';

import { PluginManager } from '@plitzi/sdk-elements';
import { Page } from '@plitzi/sdk-elements/elements';
import { get } from '@plitzi/sdk-shared/helpers';
import { PlitziProvider } from '@plitzi/sdk-shared/hooks';
import { useSdkStore } from '@plitzi/sdk-shared/store';
import { RUNTIME_STYLE_ID } from '@plitzi/sdk-shared/style';

import SpaceContainer from '../../Space/SpaceContainer';
import PlitziBadge from '../components/PlitziBadge';
import QueuedNotice from '../components/QueuedNotice';
import QuotaNotice from '../components/QuotaNotice';

import type { RenderMode } from '@plitzi/sdk-shared';
import type { PlitziContextValue } from '@plitzi/sdk-shared/hooks';

export type RawModeProps = {
  renderMode?: RenderMode;
  pageId?: string;
  style?: string;
  plitziContextValue: PlitziContextValue;
};

const RawMode = ({ pageId = '', style = '', plitziContextValue, renderMode = 'raw' }: RawModeProps) => {
  const pageValueMemo = useMemo(() => ({ id: pageId, rootId: pageId }), [pageId]);
  const [flat] = useSdkStore('schema.flat');

  const type = useMemo(() => {
    if (pageId && renderMode === 'widget') {
      return get(flat, `${pageId}.definition.type`, 'page');
    }

    return 'page';
  }, [pageId, renderMode, flat]);

  return (
    <SpaceContainer>
      <style type="text/css" rel="stylesheet" data-id={RUNTIME_STYLE_ID}>
        {style}
      </style>
      <PlitziProvider value={plitziContextValue}>
        {/* No key on the page: a key here remounts the WHOLE tree on every navigation, and the layout shell
            (header, sidebar) is rendered inside the page — so two pages naming the same `layoutContainer` tore it
            down and rebuilt it anyway, losing its element state and its scroll position for nothing. Reconciling
            by position keeps the shell mounted across a navigation and swaps only the body: the page's own items
            are keyed by element id and pages never share one, so nothing from the old page survives. */}
        {pageId && renderMode !== 'widget' && <Page internalProps={pageValueMemo} />}
        {pageId && renderMode === 'widget' && <PluginManager key={pageId} type={type} internalProps={pageValueMemo} />}
      </PlitziProvider>
      <QuotaNotice />
      <QueuedNotice />
      <PlitziBadge />
    </SpaceContainer>
  );
};

export default memo(RawMode);
