import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import type { Arrangement } from '../../../../helpers/arrange';

export type ArrangeButtonProps = {
  how: Arrangement;
  icon: string;
  label: string;
  onArrange: (how: Arrangement) => void;
};

/** One way of lining up what is selected. */
const ArrangeButton = ({ how, icon, label, onArrange }: ArrangeButtonProps) => {
  const handleClick = useCallback(() => onArrange(how), [how, onArrange]);

  return (
    <Button size="xs" intent="secondary" title={label} aria-label={label} onClick={handleClick}>
      <Button.Icon icon={icon} />
    </Button>
  );
};

export default ArrangeButton;
