import CategoryGroup from '../../components/CategoryGroup';
import CategoryOption from '../../components/CategoryOption';
import CategorySection from '../../components/CategorySection';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type OthersTableProps = {
  borderCollapse?: StyleValue;
  borderSpacing?: StyleValue;
  tableLayout?: StyleValue;
  onChange?: (category: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

const OthersTable = ({ borderCollapse, borderSpacing, tableLayout, onChange }: OthersTableProps) => {
  return (
    <CategoryGroup title="Table">
      <CategoryOption
        keys={['border-collapse']}
        label="Borders"
        value={borderCollapse}
        onChange={onChange?.('border-collapse')}
        type="select"
      >
        <option value="separate">Separate</option>
        <option value="collapse">Collapse</option>
      </CategoryOption>
      <CategoryOption
        keys={['table-layout']}
        label="Layout"
        value={tableLayout}
        onChange={onChange?.('table-layout')}
        type="select"
      >
        <option value="auto">Auto</option>
        <option value="fixed">Fixed</option>
      </CategoryOption>
      <CategorySection label="Cell spacing" keys={['border-spacing']}>
        <CategoryOption value={borderSpacing} onChange={onChange?.('border-spacing')} type="metric" />
      </CategorySection>
    </CategoryGroup>
  );
};

export default OthersTable;
