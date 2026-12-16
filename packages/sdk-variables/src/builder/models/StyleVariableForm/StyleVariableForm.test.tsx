import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StyleVariableCategory } from '@plitzi/sdk-shared';

import StyleVariableForm from './StyleVariableForm';

/** What a colour's form opens with: its colours, however they were written. */
describe('StyleVariableForm', () => {
  const valuesOf = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLInputElement>('input')].map(input => input.value);

  // An agent writes a colour once for every theme: the form opened empty, and saving it lost the colour.
  it('opens a colour said once for every theme as its default', () => {
    const { container } = render(
      <StyleVariableForm name="leaf" category={StyleVariableCategory.COLOR} value="#3e6a39" />
    );

    expect(valuesOf(container)).toContain('#3e6a39');
  });

  it('opens a colour per theme as each theme’s', () => {
    const { container } = render(
      <StyleVariableForm
        name="leaf"
        category={StyleVariableCategory.COLOR}
        value={{ default: '#3e6a39', dark: '#1f3a1c' }}
      />
    );

    expect(valuesOf(container)).toEqual(expect.arrayContaining(['#3e6a39', '#1f3a1c']));
  });
});
