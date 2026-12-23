import { useCallback, useMemo } from 'react';

import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type DisplayGridTemplateProps = {
  templateAreas?: StyleValue;
  templateColumns?: StyleValue;
  templateRows?: StyleValue;
  templateAutoFlow?: StyleValue;
  templateAutoRows?: StyleValue;
  templateAutoColumns?: StyleValue;
  onChange?: (type: StyleCategory, value: StyleValue) => void;
};

const keyValuesDirection: StyleCategory[] = ['grid-auto-flow'];

const DisplayGridTemplate = ({
  templateAreas = 'none',
  templateColumns = 'none',
  templateRows = 'none',
  templateAutoFlow = 'row',
  templateAutoRows = 'none',
  templateAutoColumns = 'none',
  onChange
}: DisplayGridTemplateProps) => {
  const handleChangeTemplateArea = useCallback(
    (itemValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) =>
      onChange?.('grid-template-areas', itemValue as StyleValue),
    [onChange]
  );

  const handleChangeTemplateRow = useCallback(
    (itemValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) =>
      onChange?.('grid-template-rows', itemValue as StyleValue),
    [onChange]
  );

  const handleChangeTemplateColumn = useCallback(
    (itemValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) =>
      onChange?.('grid-template-columns', itemValue as StyleValue),
    [onChange]
  );

  const handleChangeAutoRow = useCallback(
    (itemValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) =>
      onChange?.('grid-auto-rows', itemValue as StyleValue),
    [onChange]
  );

  const handleChangeAutoColumn = useCallback(
    (itemValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) =>
      onChange?.('grid-auto-columns', itemValue as StyleValue),
    [onChange]
  );

  const handleChangeAutoFlow = useCallback(
    (itemValue: StyleValue | Record<StyleCategory, StyleValue> | boolean) =>
      onChange?.('grid-auto-flow', itemValue as StyleValue),
    [onChange]
  );

  const itemsDirection = useMemo(
    () => [
      {
        value: 'row',
        text: 'Row',
        description: '',
        active: templateAutoFlow === 'row'
      },
      {
        value: 'column',
        text: 'Column',
        description: '',
        active: templateAutoFlow === 'column'
      }
    ],
    [templateAutoFlow]
  );

  return (
    <>
      <CategorySection label="Direction" keys={keyValuesDirection} room="two">
        <CategoryOption type="iconGroup" items={itemsDirection} onChange={handleChangeAutoFlow} />
      </CategorySection>
      <CategoryOption
        keys={['grid-template-areas']}
        label="Areas"
        room="line"
        value={templateAreas}
        onChange={handleChangeTemplateArea}
        type="input"
      />
      <CategoryOption
        keys={['grid-template-columns']}
        label="Columns"
        room="line"
        value={templateColumns}
        onChange={handleChangeTemplateColumn}
        type="input"
      />
      <CategoryOption
        keys={['grid-template-rows']}
        label="Rows"
        room="line"
        value={templateRows}
        onChange={handleChangeTemplateRow}
        type="input"
      />
      <CategoryOption
        keys={['grid-auto-columns']}
        label="Auto columns"
        value={templateAutoColumns}
        onChange={handleChangeAutoColumn}
        type="input"
      />
      <CategoryOption
        keys={['grid-auto-rows']}
        label="Auto rows"
        value={templateAutoRows}
        onChange={handleChangeAutoRow}
        type="input"
      />
    </>
  );
};

export default DisplayGridTemplate;
