import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import Typography from './Typography';
import StyleInspectorProvider from '../../StyleInspectorProvider';

import type { StyleObject } from '@plitzi/sdk-shared';

const typography = (rules: StyleObject, props: { isCollapsed?: boolean; onCollapse?: () => void } = {}) => {
  const onChange = vi.fn();
  render(
    <StoreProvider
      value={{
        style: {
          fonts: [{ family: 'Inter', source: 'google', weights: [400, 700] }],
          variables: { font: { 'font-sans': 'Inter, sans-serif' } }
        }
      }}
    >
      <StyleInspectorProvider
        displayMode="desktop"
        selector={{ name: 'card', type: 'class', attributes: { base: { default: rules } }, cache: '' }}
        inheritData={{ tree: [], style: {}, parentStyle: {} }}
        onChange={onChange}
      >
        <Typography isCollapsed={false} {...props} />
      </StyleInspectorProvider>
    </StoreProvider>
  );

  return onChange;
};

/** The select of a row, found by its label: a row's title says whether it is set, its label what it is. */
const selectOf = (label: string): HTMLSelectElement => {
  const found = screen
    .getByText(label, { selector: '.inspector__label *' })
    .parentElement?.parentElement?.querySelector('select');
  if (!found) {
    throw new Error(`No select in the row “${label}”`);
  }

  return found;
};

const weights = (select: HTMLSelectElement) =>
  Array.from(select.options)
    .filter(option => !option.disabled)
    .map(option => option.value);

describe('Typography', () => {
  it('offers only the weights the family the selector names was declared with', () => {
    typography({ 'font-family': 'Inter' });

    expect(weights(selectOf('Weight'))).toEqual(['400', '700']);
  });

  it('offers no weight for a family the space does not declare: nothing loads it', () => {
    typography({ 'font-family': 'Lobster' });

    expect(weights(selectOf('Weight'))).toEqual([]);
  });

  it('shows what the selector holds', () => {
    typography({ 'font-family': 'Inter', 'font-size': '18px' });

    expect(selectOf('Font').value).toBe('Inter');
    expect(screen.getByDisplayValue('18')).not.toBeNull();
  });

  // The list's first family was drawn as the one chosen: every page whose font is a token read “Arial”.
  it('names the family a token gives, and offers that one’s weights', () => {
    typography({ 'font-family': 'var(--font-sans)', 'font-weight': '650' });

    expect(selectOf('Font').selectedOptions[0].textContent).toBe('Inter — var(--font-sans)');
    expect(weights(selectOf('Weight')).slice(-2)).toEqual(['400', '700']);
    expect(selectOf('Weight').value).toBe('650');
  });

  it('writes each property it is given', () => {
    const onChange = typography({ 'font-family': 'Inter' });
    fireEvent.change(selectOf('Weight'), { target: { value: '700' } });
    fireEvent.click(screen.getByTitle('Center'));
    fireEvent.click(screen.getByTitle('Italic'));
    fireEvent.click(screen.getByTitle('All caps'));

    expect(onChange).toHaveBeenCalledWith('font-weight', '700');
    expect(onChange).toHaveBeenCalledWith('text-align', 'center');
    expect(onChange).toHaveBeenCalledWith('font-style', 'italic');
    expect(onChange).toHaveBeenCalledWith('text-transform', 'uppercase');
  });

  // Safari and Chromium on macOS thicken light text on a dark ground unless told `antialiased`; Firefox there reads a
  // property of its own. One choice writes both, as Tailwind's `antialiased` does.
  describe('smoothing', () => {
    // Opened once, the advanced rows stay open (kept in the browser): opened here only when closed.
    const advanced = () => {
      const show = screen.queryByTitle('Show advanced properties');
      if (show) {
        fireEvent.click(show);
      }
    };

    it('shows the pair the selector holds by its name', () => {
      typography({ '-webkit-font-smoothing': 'antialiased', '-moz-osx-font-smoothing': 'grayscale' });
      advanced();

      expect(selectOf('Smoothing').value).toBe('antialiased');
    });

    it('writes both properties for one choice, and Auto takes both away', () => {
      const onChange = typography({ color: 'red' });
      advanced();
      fireEvent.change(selectOf('Smoothing'), { target: { value: 'antialiased' } });

      expect(onChange).toHaveBeenLastCalledWith(undefined, {
        color: 'red',
        '-webkit-font-smoothing': 'antialiased',
        '-moz-osx-font-smoothing': 'grayscale'
      });

      fireEvent.change(selectOf('Smoothing'), { target: { value: '' } });

      expect(onChange).toHaveBeenLastCalledWith(undefined, { color: 'red' });
    });

    it('reads a value no choice names as Auto, never as a choice it is not', () => {
      typography({ '-webkit-font-smoothing': 'none' });
      advanced();

      expect(selectOf('Smoothing').value).toBe('');
    });
  });

  it('says when it is opened, by its name', () => {
    const onCollapse = vi.fn();
    typography({}, { isCollapsed: true, onCollapse });
    fireEvent.click(screen.getByText('Typography'));

    expect(onCollapse).toHaveBeenCalledWith('typography', false);
  });
});
