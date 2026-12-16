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

  // A shadow per scheme opened empty as one value, and saving it lost both: it opens per theme, as it is kept.
  it('opens a shadow kept per scheme per theme, and one kept once as its value', () => {
    const themed = render(
      <StyleVariableForm
        name="lift"
        category={StyleVariableCategory.SHADOW}
        value={{ default: '0 1px 2px #ccc', dark: '0 1px 2px #000' }}
      />
    );
    expect(valuesOf(themed.container)).toEqual(expect.arrayContaining(['0 1px 2px #ccc', '0 1px 2px #000']));
    expect((themed.getByRole('checkbox', { name: 'A value per theme' }) as HTMLInputElement).checked).toBe(true);
    themed.unmount();

    const once = render(
      <StyleVariableForm name="lift" category={StyleVariableCategory.SHADOW} value="0 1px 2px #ccc" />
    );
    expect(valuesOf(once.container)).toContain('0 1px 2px #ccc');
    expect((once.getByRole('checkbox', { name: 'A value per theme' }) as HTMLInputElement).checked).toBe(false);
  });

  // Kept as its default alone, a colour asked for its light and dark before it could be saved: they are its own choice.
  it('opens a colour kept as its default alone, its light and dark left to choose', () => {
    const { container } = render(
      <StyleVariableForm name="leaf" category={StyleVariableCategory.COLOR} value={{ default: '#3e6a39' }} />
    );

    expect(valuesOf(container)).toContain('#3e6a39');
    expect([...container.querySelectorAll('input')].map(input => input.placeholder)).toEqual(
      expect.arrayContaining(['Light (optional)', 'Dark (optional)'])
    );
  });
});
