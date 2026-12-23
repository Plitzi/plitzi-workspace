import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StyleVariableCategory } from '@plitzi/sdk-shared';

import StyleVariableForm, { styleVariableFormSchema } from './StyleVariableForm';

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

  // The rule the space is held to: a name with a space in it was taken here, and refused as it was saved.
  it('takes the names the space does', () => {
    const takes = (name: string) =>
      styleVariableFormSchema.safeParse({ name, category: StyleVariableCategory.SPACING, value: '8px' }).success;

    expect(['brand-ink', '2xl', '_gap', 'bg', 'color-background-primary'].every(takes)).toBe(true);
    expect(['brand color', '--gap', 'a.b.c'].map(takes)).toEqual([false, false, false]);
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
  it('opens a colour kept as its default alone as its light, its dark left to choose', () => {
    const { container } = render(
      <StyleVariableForm name="leaf" category={StyleVariableCategory.COLOR} value={{ default: '#3e6a39' }} />
    );

    expect(valuesOf(container)).toContain('#3e6a39');
    expect(screen.getByPlaceholderText<HTMLInputElement>('The same as light').value).toBe('');
  });

  // Three swatches with no name, of which the first was hidden by the other two: changing it changed nothing.
  it('asks for a light and a dark, and saves what they say', async () => {
    const onSubmit = vi.fn();
    render(
      <StyleVariableForm
        name="lift"
        category={StyleVariableCategory.SHADOW}
        value={{ default: 'none', light: '0 1px 2px #ccc', dark: '0 1px 2px #000' }}
        onSubmit={onSubmit}
      />
    );
    fireEvent.change(screen.getByLabelText('Light'), { target: { value: '0 2px 4px #ccc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        name: 'lift',
        category: StyleVariableCategory.SHADOW,
        value: { default: '0 2px 4px #ccc', dark: '0 1px 2px #000' }
      })
    );
  });

  it('is let go with Escape', () => {
    const onClose = vi.fn();
    render(<StyleVariableForm name="gap" category={StyleVariableCategory.SPACING} value="4px" onClose={onClose} />);
    fireEvent.keyDown(screen.getByPlaceholderText('Value'), { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // Its name was checked by the rule of a new one, in a field that cannot be written in: Update did nothing.
  it('saves one the space holds, whatever its name', async () => {
    const onSubmit = vi.fn();
    render(<StyleVariableForm name="a.b" category={StyleVariableCategory.SPACING} value="4px" onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({ name: 'a.b', category: StyleVariableCategory.SPACING, value: '4px' })
    );
  });

  it('offers a category to a new variable alone: one kept is updated in its own', () => {
    const kept = render(<StyleVariableForm name="gap" category={StyleVariableCategory.SPACING} value="4px" />);
    expect((kept.getByRole('combobox') as HTMLSelectElement).disabled).toBe(true);
    kept.unmount();

    const added = render(<StyleVariableForm name="gap" category={StyleVariableCategory.SPACING} isNewRecord />);
    expect((added.getByRole('combobox') as HTMLSelectElement).disabled).toBe(false);
  });
});
