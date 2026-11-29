import { fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridge, EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import AdvancedSettings from './AdvancedSettings';

import type { Element } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));

const eventBridge = new EventBridge();
const emit = vi.spyOn(eventBridge, 'emit').mockResolvedValue([]);

const page = (id: string, label: string, attributes: Record<string, unknown> = {}): Element => ({
  id,
  attributes,
  definition: { rootId: id, label, type: 'page', items: [], styleSelectors: { base: '' } }
});

const store: Record<string, unknown> = {
  'schema.settings': { customCss: '' },
  'style.mode': 'desktop-first',
  'schema.flat': {
    home: page('home', 'Home'),
    staff: page('staff', 'Staff', { access: { permissions: ['adminManage'] } }),
    noAccess: page('noAccess', 'No access')
  },
  'schema.pages': ['home', 'staff', 'noAccess'],
  'schema.settings.customCss': ''
};

beforeEach(() => {
  emit.mockClear();
  // Each read as the panel asks for it, by its paths: the panel's own, and the notifications' beneath it.
  vi.mocked(useBuilderStore).mockImplementation(((paths: string[]) => [
    paths.map(path => store[path])
  ]) as unknown as typeof useBuilderStore);
});

// A space whose pages read each other's elements had no way in the builder to ask for every page at once.
describe('AdvancedSettings — every page with the first one', () => {
  it('writes the whole document when checked, and leaves the setting out when unchecked', () => {
    const { container, getByText, queryByText } = render(
      <EventBridgeContext value={{ eventBridge }}>
        <AdvancedSettings />
      </EventBridgeContext>
    );
    const checkbox = container.querySelector<HTMLInputElement>('input[name="wholeDocument"]');
    if (!checkbox) {
      throw new Error('No wholeDocument field');
    }

    expect(checkbox.checked).toBe(false);
    expect(queryByText(/downloads all 3 pages/u)).toBeNull();
    fireEvent.click(checkbox);
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', true, 'wholeDocument');
    expect(getByText(/downloads all 3 pages/u)).toBeTruthy();
    fireEvent.click(checkbox);
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', undefined, 'wholeDocument');
  });
});
