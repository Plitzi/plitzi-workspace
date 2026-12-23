import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import CategoryOption from './CategoryOption';
import StyleInspectorContext from '../../StyleInspectorContext';
import TokenValuesContext from '../../TokenValuesContext';
import CategorySection from '../CategorySection';

import type { StyleInspectorContextValue } from '../../StyleInspectorContext';

const inspecting = (own: Record<string, string>): StyleInspectorContextValue =>
  ({
    getValues: () => own,
    bindingData: {},
    inheritData: {},
    tokens: { cta: '#f3e7e1' },
    variables: {}
  }) as unknown as StyleInspectorContextValue;

const shown = (tokenValues: boolean, own: Record<string, string>) =>
  render(
    <StyleInspectorContext value={inspecting(own)}>
      <TokenValuesContext value={tokenValues}>
        <CategoryOption type="input" keys={['color']} label="Color" value="#f3e7e1" />
      </TokenValuesContext>
    </StyleInspectorContext>
  );

// With "Token values" on, a value a token gives is the token's: shown, and edited only with them off — written here,
// the token's value would replace the token.
describe('a control showing a token’s value', () => {
  it('is read-only and says which token it shows', () => {
    shown(true, { color: 'var(--cta)' });
    const input = screen.getByRole<HTMLInputElement>('textbox');

    expect(input.disabled).toBe(true);
    expect(input.title).toBe('From var(--cta). Turn off “Token values” to edit it');
  });

  it('stays editable for a value of its own, and with "Token values" off', () => {
    const own = shown(true, { color: '#f3e7e1' });
    expect(screen.getByRole<HTMLInputElement>('textbox').disabled).toBe(false);
    own.unmount();

    shown(false, { color: 'var(--cta)' });
    expect(screen.getByRole<HTMLInputElement>('textbox').disabled).toBe(false);
  });

  // Most controls name no properties of their own: a section of one says them for it.
  it('reads its properties off a section of one control', () => {
    render(
      <StyleInspectorContext value={inspecting({ 'background-color': 'var(--cta)' })}>
        <TokenValuesContext value>
          <CategorySection label="Color" keys={['background-color']}>
            <CategoryOption type="input" value="#f3e7e1" />
          </CategorySection>
        </TokenValuesContext>
      </StyleInspectorContext>
    );

    expect(screen.getByRole<HTMLInputElement>('textbox').disabled).toBe(true);
  });

  // A token is no colour the picker reads: its swatch was empty, and its input could still be typed in.
  it('shows a colour token’s colour in its swatch, and takes no typing', () => {
    const { container } = render(
      <StyleInspectorContext value={inspecting({ color: 'var(--cta)' })}>
        <TokenValuesContext value>
          <CategoryOption type="color" keys={['color']} label="Color" value="var(--cta)" />
        </TokenValuesContext>
      </StyleInspectorContext>
    );
    const painted = [...container.querySelectorAll<HTMLElement>('[style]')].map(node => node.style.backgroundColor);

    expect(painted).toContain('rgb(243, 231, 225)');
    expect(screen.getByRole<HTMLInputElement>('textbox').disabled).toBe(true);
  });
});

// The browser draws the first of a list as the one chosen when the value is none of them.
describe('a list shows the value the property holds', () => {
  const chosen = (value?: string) => {
    render(
      <StyleInspectorContext value={inspecting({})}>
        <CategoryOption type="select" label="Display" value={value}>
          <option value="block">Block</option>
          <optgroup label="Others">
            <option value="flex">Flex</option>
          </optgroup>
        </CategoryOption>
      </StyleInspectorContext>
    );

    return screen.getByRole<HTMLSelectElement>('combobox').selectedOptions[0].textContent;
  };

  it.each([
    ['flex', 'Flex'],
    ['var(--layout)', 'var(--layout)'],
    [undefined, 'Not set']
  ])('%s reads %s', (value, shown) => {
    expect(chosen(value)).toBe(shown);
  });
});
