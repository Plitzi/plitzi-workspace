import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridge, EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import RedirectSettings from './RedirectSettings';

import type { Element, SpaceRedirect } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));

const eventBridge = new EventBridge();
const emit = vi.spyOn(eventBridge, 'emit').mockResolvedValue([]);

const page = (id: string, name: string, slug: string): Element => ({
  id,
  attributes: { name, slug },
  definition: { type: 'page', label: name, rootId: id, items: [], styleSelectors: { base: '' } }
});

const drawn = (redirects?: SpaceRedirect[]) => {
  const store: Record<string, unknown> = {
    'schema.flat': { plans: page('plans', 'Plans', 'pricing'), about: page('about', 'About', 'about') },
    'schema.pages': ['plans', 'about'],
    'schema.pageFolders': [],
    'schema.settings.redirects': redirects
  };
  vi.mocked(useBuilderStore).mockImplementation(((paths: string[]) => [
    paths.map(path => store[path])
  ]) as unknown as typeof useBuilderStore);

  return render(
    <EventBridgeContext value={{ eventBridge }}>
      <RedirectSettings />
    </EventBridgeContext>
  );
};

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const saved = () => emit.mock.calls.at(-1)?.slice(1);

beforeEach(() => emit.mockClear());

describe('RedirectSettings', () => {
  it('adds one to a page, temporary unless it is said', () => {
    drawn();
    press('Add redirect');
    type('Old address', 'old-plans');
    type('Goes to', 'plans');
    press('Add redirect');

    expect(saved()).toEqual(['schemaUpdateSettings', [{ from: '/old-plans', to: 'plans' }], 'redirects']);
  });

  it('adds a permanent one, and keeps a page typed by its address as the page', () => {
    drawn([{ from: '/old', to: 'about' }]);
    press('Add redirect');
    type('Old address', '/tarifas');
    type('Address or site it goes to', '/pricing#yearly');
    type('Type', '301');
    press('Add redirect');

    expect(saved()?.[1]).toEqual([
      { from: '/old', to: 'about' },
      { from: '/tarifas', to: 'plans#yearly', status: 301 }
    ]);
  });

  it('takes none that would not do what it says, and tells why', () => {
    drawn([{ from: '/old', to: 'about' }]);
    press('Add redirect');
    press('Add redirect');
    expect(screen.getByRole('alert').textContent).toContain('Write the old address');

    type('Old address', '/about');
    type('Goes to', 'plans');
    press('Add redirect');
    expect(screen.getByRole('alert').textContent).toContain('is the address of the page "about"');

    type('Old address', '/OLD/');
    press('Add redirect');
    expect(screen.getByRole('alert').textContent).toContain('already has a redirect');
    expect(emit).not.toHaveBeenCalled();
  });

  it('changes one in its place', () => {
    drawn([
      { from: '/old', to: 'about', status: 301 },
      { from: '/x', to: 'plans' }
    ]);
    press('Edit the redirect from /old');
    type('Goes to', 'plans');
    press('Save redirect');

    expect(saved()?.[1]).toEqual([
      { from: '/old', to: 'plans', status: 301 },
      { from: '/x', to: 'plans' }
    ]);
  });

  it('removes one, and the setting with the last', () => {
    drawn([{ from: '/old', to: 'about' }]);
    press('Remove the redirect from /old');

    expect(saved()).toEqual(['schemaUpdateSettings', undefined, 'redirects']);
  });

  it('says where each goes, and what keeps one from working', () => {
    drawn([
      { from: '/old', to: 'plans' },
      { from: '/gone', to: 'deleted' }
    ]);

    expect(screen.getByText('Plans · /pricing')).toBeTruthy();
    expect(screen.getByText(/which is no page a visitor can open/)).toBeTruthy();
  });

  it('finds one among many by either address', () => {
    drawn(Array.from({ length: 9 }, (_each, at) => ({ from: `/old-${String(at)}`, to: at === 4 ? 'plans' : 'about' })));
    type('Find a redirect', 'pricing');

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('/old-4')).toBeTruthy();
  });
});
