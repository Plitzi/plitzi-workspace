import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import VariableValue from './VariableValue';

/** A colour's line shows its swatch however it was written: per theme, or once for every theme. */
describe('VariableValue', () => {
  const swatches = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>('[style]')].map(each => each.style.backgroundColor);

  it('draws one swatch per theme, the default first', () => {
    const { container } = render(<VariableValue type="color" value={{ dark: '#000000', default: '#ffffff' }} />);

    expect(swatches(container)).toEqual(['rgb(255, 255, 255)', 'rgb(0, 0, 0)']);
  });

  // An agent writes a colour once for every theme: its swatch showed only after the form saved it again.
  it('draws a colour said once for every theme, with its value', () => {
    const { container, getByText } = render(<VariableValue type="color" value="#ff3b7f" />);

    expect(swatches(container)).toEqual(['rgb(255, 59, 127)']);
    expect(getByText('#ff3b7f')).toBeTruthy();
  });

  // A shadow or a custom value per scheme drew nothing: the list read a text variable as a string alone.
  it('draws a text variable per theme, the default first', () => {
    const { container } = render(
      <VariableValue type="text" value={{ dark: '0 1px 2px #000', default: '0 1px 2px #ccc' }} />
    );

    expect(container.textContent).toBe('d:0 1px 2px #cccd:0 1px 2px #000');
  });
});
