import { useCallback, useMemo } from 'react';

import CategoryOption from '../../../../components/CategoryOption';
import CategorySection from '../../../../components/CategorySection';
import { asText } from '../../../../cssValues';

import type { BackgroundLayer } from '../../helpers/backgroundParser';
import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type BackgroundAttachmentProps = { layer: BackgroundLayer; onChange?: (layer: BackgroundLayer) => void };

/** Whether the layer scrolls with the element, with its content, or stays put while the page moves under it. */
const BackgroundAttachment = ({ layer, onChange }: BackgroundAttachmentProps) => {
  const items = useMemo(
    () => [
      {
        value: 'scroll',
        text: 'Scroll',
        description: 'Scrolls with the element',
        active: layer.attachment === 'scroll'
      },
      {
        value: 'local',
        text: 'Local',
        description: 'Scrolls with the element’s content',
        active: layer.attachment === 'local'
      },
      {
        value: 'fixed',
        text: 'Fixed',
        description: 'Stays put while the page scrolls',
        active: layer.attachment === 'fixed'
      }
    ],
    [layer.attachment]
  );

  const handleChange = useCallback(
    (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) =>
      onChange?.({ ...layer, attachment: asText(value) }),
    [layer, onChange]
  );

  return (
    <CategorySection label="Attachment" room="two">
      <CategoryOption type="iconGroup" items={items} onChange={handleChange} />
    </CategorySection>
  );
};

export default BackgroundAttachment;
