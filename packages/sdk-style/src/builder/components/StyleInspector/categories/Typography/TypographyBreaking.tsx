import CategoryAdvanced from '../../components/CategoryAdvanced';
import CategoryOption from '../../components/CategoryOption';

import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';

export type TypographyBreakingProps = {
  whiteSpace?: StyleValue;
  textWrap?: StyleValue;
  wordBreak?: StyleValue;
  overflowWrap?: StyleValue;
  onChange?: (category: StyleCategory) => (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

const TypographyBreaking = ({ whiteSpace, textWrap, wordBreak, overflowWrap, onChange }: TypographyBreakingProps) => {
  return (
    <>
      <CategoryOption
        keys={['white-space']}
        label="White space"
        value={whiteSpace}
        onChange={onChange?.('white-space')}
        type="select"
      >
        <option value="normal">Normal</option>
        <option value="nowrap">No Wrap</option>
        <option value="pre">Pre</option>
        <option value="pre-wrap">Pre Wrap</option>
        <option value="pre-line">Pre Line</option>
        <option value="break-spaces">Break Spaces</option>
      </CategoryOption>
      <CategoryOption
        keys={['text-wrap']}
        label="Wrap"
        value={textWrap}
        onChange={onChange?.('text-wrap')}
        type="select"
      >
        <option value="wrap">Wrap</option>
        <option value="nowrap">No Wrap</option>
        <option value="balance">Balance</option>
        <option value="pretty">Pretty</option>
        <option value="stable">Stable</option>
      </CategoryOption>
      <CategoryAdvanced>
        <CategoryOption
          keys={['word-break']}
          label="Word break"
          value={wordBreak}
          onChange={onChange?.('word-break')}
          type="select"
        >
          <option value="normal">Normal</option>
          <option value="break-all">Break All</option>
          <option value="keep-all">Keep All</option>
          <option value="break-word">Break Word</option>
        </CategoryOption>
        <CategoryOption
          keys={['overflow-wrap']}
          label="Overflow wrap"
          value={overflowWrap}
          onChange={onChange?.('overflow-wrap')}
          type="select"
        >
          <option value="normal">Normal</option>
          <option value="break-word">Break Word</option>
          <option value="anywhere">Anywhere</option>
        </CategoryOption>
      </CategoryAdvanced>
    </>
  );
};

export default TypographyBreaking;
