import { act, fireEvent, render, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EventBridge, EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { ViewNavContext } from '@pmodules/App/components/ViewNav';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import SecuritySettings from './SecuritySettings';

import type { Schema, SpaceSecurity } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: vi.fn() }));

const eventBridge = new EventBridge();
const emit = vi.spyOn(eventBridge, 'emit').mockResolvedValue([]);
const mutate = vi.fn();
const refetch = vi.fn();
const open = vi.fn();

const renderWith = (security: Partial<SpaceSecurity>, settings: Partial<Schema['settings']> = {}) => {
  vi.mocked(useBuilderStore).mockReturnValue([[{ customCss: '', ...settings }]] as unknown as ReturnType<
    typeof useBuilderStore
  >);
  vi.mocked(useGraphQL).mockReturnValue({
    data: { scriptPolicy: null, serverScriptPolicy: 'report-only', reports: [], ...security },
    mutate: refetch
  } as unknown as ReturnType<typeof useGraphQL>);
  vi.mocked(useBuilderNetwork).mockReturnValue({ mutate } as unknown as ReturnType<typeof useBuilderNetwork>);

  return render(
    <ViewNavContext value={{ openId: 'security', open }}>
      <EventBridgeContext value={{ eventBridge }}>
        <SecuritySettings />
      </EventBridgeContext>
    </ViewNavContext>
  );
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('SecuritySettings', () => {
  it('saves the site’s script policy apart from the draft', async () => {
    mutate.mockResolvedValue({ success: true, result: { scriptPolicy: 'enforce' } });
    const { container, getByRole } = renderWith({});
    const section = within(getByRole('region', { name: 'Script policy' }));

    expect(section.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
    const enforce = container.querySelector<HTMLInputElement>('input[name="scriptPolicy"][value="enforce"]');
    if (!enforce) {
      throw new Error('No enforce choice');
    }

    fireEvent.click(enforce);
    await act(async () => {
      fireEvent.click(section.getByRole('button', { name: 'Save' }));
      await Promise.resolve();
    });

    // The site's security is no environment's: it is sent without the builder's place.
    expect(mutate).toHaveBeenCalledWith('SpaceSetScriptPolicy', { scriptPolicy: 'enforce' }, true, false);
    expect(refetch).toHaveBeenCalled();
    expect(section.getByText('Saved. Every published page is held to it now.')).toBeTruthy();
  });

  it('warns before enforcing a policy that reported scripts this week, and lists them', () => {
    const { container, getByText } = renderWith({
      reports: [
        {
          environment: 'production',
          page: 'https://shop.example/',
          blocked: 'inline',
          directive: 'script-src-elem',
          source: '',
          sample: '',
          disposition: 'report',
          firstSeenAt: 1,
          lastSeenAt: 2,
          times: 4
        }
      ]
    });

    expect(getByText('Would be refused')).toBeTruthy();
    const enforce = container.querySelector<HTMLInputElement>('input[name="scriptPolicy"][value="enforce"]');
    if (!enforce) {
      throw new Error('No enforce choice');
    }

    fireEvent.click(enforce);
    expect(getByText(/1 script reported this week would be refused/)).toBeTruthy();
  });

  // What one domain holds its pages to is set with that domain: Security sends there, and holds none of it.
  it('sends each domain’s own security to Domains', () => {
    const { getByRole } = renderWith({});

    fireEvent.click(getByRole('button', { name: 'Open Domains' }));
    expect(open).toHaveBeenCalledWith('domains');
  });

  it('keeps security.txt and the dev tools in the draft, as the rest of Settings', () => {
    const { getByLabelText } = renderWith({}, { securityTxt: 'Contact: mailto:a@example.com' });

    fireEvent.change(getByLabelText('Where to report a flaw (security.txt)'), { target: { value: '' } });
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', undefined, 'securityTxt');
    fireEvent.click(getByLabelText('Dev tools on the published site'));
    expect(emit).toHaveBeenCalledWith('main', 'schemaUpdateSettings', true, 'debugMode');
  });
});
