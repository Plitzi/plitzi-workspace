import BorderPlacementBottom from '@plitzi/plitzi-ui/icons/BorderPlacementBottom';
import BorderPlacementCenter from '@plitzi/plitzi-ui/icons/BorderPlacementCenter';
import BorderPlacementLeft from '@plitzi/plitzi-ui/icons/BorderPlacementLeft';
import BorderPlacementRight from '@plitzi/plitzi-ui/icons/BorderPlacementRight';
import BorderPlacementTop from '@plitzi/plitzi-ui/icons/BorderPlacementTop';
import { useCallback, useMemo } from 'react';

import CategoryOption from '../../components/CategoryOption';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type Placement = 'all' | 'top' | 'bottom' | 'left' | 'right';

export type BorderPlacementsProps = {
  currentPlacement: Placement;
  setCurrentPlacement: (value: Placement) => void;
};

/** Which sides the rows under it write. */
const BorderPlacements = ({ currentPlacement, setCurrentPlacement }: BorderPlacementsProps) => {
  const handleChange = useCallback(
    (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => setCurrentPlacement(value as Placement),
    [setCurrentPlacement]
  );

  const items = useMemo(
    () =>
      (
        [
          ['all', <BorderPlacementCenter key="all" />, 'All four sides'],
          ['top', <BorderPlacementTop key="top" />, 'Top border'],
          ['right', <BorderPlacementRight key="right" />, 'Right border'],
          ['bottom', <BorderPlacementBottom key="bottom" />, 'Bottom border'],
          ['left', <BorderPlacementLeft key="left" />, 'Left border']
        ] as const
      ).map(([value, icon, description]) => ({ value, icon, description, active: currentPlacement === value })),
    [currentPlacement]
  );

  return <CategoryOption label="Side" type="iconGroup" items={items} onChange={handleChange} />;
};

export default BorderPlacements;
