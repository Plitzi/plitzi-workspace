import { fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridge, EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import SearchSettings from './SearchSettings';

import type { Schema } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));

const eventBridge = new EventBridge();
const emit = vi.spyOn(eventBridge, 'emit').mockResolvedValue([]);

const fieldOf = (container: HTMLElement, name: string): HTMLInputElement | HTMLTextAreaElement => {
  const field = container.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`);
  if (!field) {
    throw new Error(`No field ${name}`);
  }

  return field;
};

const renderWith = (settings: Partial<Schema['settings']>) => {
  // The store's tuple of one read, as the panel asks for it: the space's settings.
  vi.mocked(useBuilderStore).mockReturnValue([[{ customCss: '', ...settings }]] as unknown as ReturnType<
    typeof useBuilderStore
  >);

  return render(
    <EventBridgeContext value={{ eventBridge }}>
      <SearchSettings />
    </EventBridgeContext>
  );
};

beforeEach(() => {
  emit.mockClear();
});

describe('SearchSettings', () => {
  it('edits the robots.txt crawlers read', () => {
    const { container } = renderWith({});

    fireEvent.change(fieldOf(container, 'robotsTxt'), { target: { value: 'User-agent: *\nDisallow: /admin' } });
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', 'User-agent: *\nDisallow: /admin', 'robotsTxt');
  });

  // Left empty, the site writes its own from its pages: an empty text is the setting left out, not an empty index.
  it('edits the llms.txt assistants read, and leaves it to the site when emptied', () => {
    const { container } = renderWith({ llmsTxt: '# Lumen' });

    fireEvent.change(fieldOf(container, 'llmsTxt'), { target: { value: '# Lumen\n\n> Coffee.' } });
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', '# Lumen\n\n> Coffee.', 'llmsTxt');
    fireEvent.change(fieldOf(container, 'llmsTxt'), { target: { value: '' } });
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', undefined, 'llmsTxt');
  });
});

// One switch for every AI crawler kept assistants out of a product whose way in is an agent: each kind is its own.
describe('SearchSettings — AI crawlers', () => {
  it('keeps one kind out when its switch is turned off, and leaves the setting out when none is', () => {
    const { container } = renderWith({ blockAiCrawlers: ['training'] });
    const training = fieldOf(container, 'blockAiCrawlers-training') as HTMLInputElement;
    const search = fieldOf(container, 'blockAiCrawlers-search') as HTMLInputElement;

    expect(training.checked).toBe(false);
    expect(search.checked).toBe(true);
    fireEvent.click(search);
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', ['training', 'search'], 'blockAiCrawlers');
    fireEvent.click(training);
    fireEvent.click(fieldOf(container, 'blockAiCrawlers-search'));
    expect(emit).toHaveBeenLastCalledWith('main', 'schemaUpdateSettings', undefined, 'blockAiCrawlers');
  });
});
