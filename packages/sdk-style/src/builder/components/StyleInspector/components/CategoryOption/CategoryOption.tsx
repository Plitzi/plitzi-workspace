import { use } from 'react';

import { shownValueOf, tokenIn } from '../../cssValues';
import StyleInspectorContext from '../../StyleInspectorContext';
import TokenValuesContext from '../../TokenValuesContext';
import CategorySection from '../CategorySection';
import CategorySectionContext from '../CategorySection/CategorySectionContext';
import OptionColor from './categoryTypes/OptionColor';
import OptionIconGroup from './categoryTypes/OptionIconGroup';
import OptionInput from './categoryTypes/OptionInput';
import OptionMetricInput from './categoryTypes/OptionMetricInput';
import OptionSelect from './categoryTypes/OptionSelect';

import type { CategorySectionProps } from '../CategorySection';
import type { OptionIconGroupProps } from './categoryTypes/OptionIconGroup';
import type { StyleCategory, StyleValue } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

type CategoryOptionPropsBase = {
  className?: string;
  keys?: StyleCategory[];
  /** On a control that is a row of its own; one inside a `CategorySection` is called by it. */
  label?: string;
  /** How much of a line that row needs, when it is not what one value does. */
  room?: CategorySectionProps['room'];
  /** What it is, for a control that shares its row with others: "Width" beside "Height". */
  title?: string;
  onChange?: (value: StyleValue | Record<StyleCategory, StyleValue> | boolean) => void;
};

export type CategoryOptionProps =
  | (CategoryOptionPropsBase & { type: 'iconGroup'; items: OptionIconGroupProps['items'] })
  | (CategoryOptionPropsBase & { type: 'select'; children?: ReactNode })
  | (CategoryOptionPropsBase & {
      type: 'metric';
      value?: StyleValue;
      prefix?: string;
      units?: { label: string; value: string }[];
      allowedWords?: string[];
      step?: number;
      min?: number;
      max?: number;
      allowVariables?: boolean;
    })
  | (CategoryOptionPropsBase & { type: 'color'; value?: StyleValue })
  | (CategoryOptionPropsBase & { type?: 'input' | 'select'; value?: StyleValue });

const CategoryOption = (props: CategoryOptionProps) => {
  const { label, room, keys: ownKeys, type = 'input', ...rest } = props;
  const section = use(CategorySectionContext);
  const keys = ownKeys ?? section.keys;
  // With "Token values" on, a value a token gives is the token's — not the element's nor its selector's: shown, never
  // edited here, or the edit would write the token's value over the token.
  const replaceTokens = use(TokenValuesContext);
  const { getValues, bindingData, inheritData } = use(StyleInspectorContext);
  const token = replaceTokens
    ? keys?.map(key => tokenIn(shownValueOf(key, getValues(), bindingData, inheritData))).find(Boolean)
    : undefined;
  const named = { ...rest, name: label ?? rest.title ?? section.name };
  const extraProps = token
    ? { ...named, disabled: true, title: `From ${token}. Turn off “Token values” to edit it` }
    : named;
  const control = (
    <>
      {type === 'iconGroup' && <OptionIconGroup {...extraProps} />}
      {type === 'input' && <OptionInput {...extraProps} />}
      {type === 'select' && <OptionSelect {...extraProps} />}
      {type === 'color' && <OptionColor {...extraProps} />}
      {type === 'metric' && <OptionMetricInput {...extraProps} />}
    </>
  );

  return label ? (
    <CategorySection label={label} keys={keys} room={room}>
      {control}
    </CategorySection>
  ) : (
    control
  );
};

export default CategoryOption;
