import CodeMirror from '@plitzi/plitzi-ui/CodeMirror';
import clsx from 'clsx';
import { useCallback, useMemo } from 'react';

import { useTheme } from '@plitzi/sdk-shared/theme/react';

import { processSelectors } from '../../../../../helpers';
import { RAW_STYLE_KEYS } from '../../categoryKeys';
import CategoryContainer from '../../components/CategoryContainer';

import type { StyleItem } from '@plitzi/sdk-shared';

export type VariablesProps = {
  selectors?: StyleItem[];
  isCollapsed?: boolean;
  onCollapse?: (category: string, isCollapsed: boolean) => void;
};

const RawStyle = ({ selectors, isCollapsed, onCollapse }: VariablesProps) => {
  const { resolvedTheme } = useTheme();
  const CMValue = useMemo(() => processSelectors(selectors ?? [], false).join('\n\n'), [selectors]);

  const handleCollapse = useCallback((isCollapsed: boolean) => onCollapse?.('rawStyle', isCollapsed), [onCollapse]);

  return (
    <CategoryContainer
      className={isCollapsed ? '' : 'grow'}
      classNameContent={clsx('p-0', { grow: !isCollapsed })}
      title={RAW_STYLE_KEYS.title}
      isCollapsed={isCollapsed}
      onCollapse={handleCollapse}
    >
      <CodeMirror size="xs" value={CMValue} className="h-full" theme={resolvedTheme} lineWrapping readOnly />
    </CategoryContainer>
  );
};

export default RawStyle;
