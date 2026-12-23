import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { PlitziProvider } from '@plitzi/sdk-shared/hooks';

import ElementContext from './ElementContext';
import ElementWords from './ElementWords';
import { elementEntry } from '../tests/elementTestUtils';

import type { Element } from '@plitzi/sdk-shared';
import type { BuilderContextValue } from '@plitzi/sdk-shared/builder/contexts';
import type { PlitziContextValue } from '@plitzi/sdk-shared/hooks';

const words = (previewMode: boolean, bindings?: Element['definition']['bindings'], readOnly = false) => {
  const updateElement = vi.fn();
  const entry = elementEntry('cta');
  render(
    // The words read only whether they are edited, and write only through `updateElement`.
    <PlitziProvider value={{ settings: { previewMode } } as PlitziContextValue}>
      <BuilderContext value={{ updateElement, readOnly } as unknown as BuilderContextValue}>
        <ElementContext value={{ ...entry, definition: { ...entry.definition, bindings } }}>
          <ElementWords content="See the menu" icon="fa-solid fa-arrow-right" />
        </ElementContext>
      </BuilderContext>
    </PlitziProvider>
  );

  return { updateElement, said: screen.getByText('See the menu') };
};

describe('the words of a button or a link', () => {
  it('are edited where they are, in the builder', () => {
    const { updateElement, said } = words(false);

    fireEvent.doubleClick(said);
    expect(said.getAttribute('contenteditable')).toBe('true');

    said.textContent = 'See what we bake';
    fireEvent.blur(said);

    expect(updateElement).toHaveBeenCalledWith('cta', 'content', 'See what we bake');
  });

  it('are only drawn for who may not write them: typed over, the server refused every word', () => {
    const { said } = words(false, undefined, true);

    fireEvent.doubleClick(said);

    expect(said.getAttribute('contenteditable')).toBeNull();
  });

  it('are only drawn when a binding gives them: what was typed is never what is shown', () => {
    const { said } = words(false, { attributes: [{ id: 'b', to: 'content', source: 'list_menu.item.name' }] });

    fireEvent.doubleClick(said);

    expect(said.getAttribute('contenteditable')).toBeNull();
  });

  it('are bare text on a page', () => {
    const { said } = words(true);

    expect(said.querySelector('.plitzi-element-words')).toBeNull();
    expect(said.classList.contains('plitzi-element-words')).toBe(false);
  });
});
