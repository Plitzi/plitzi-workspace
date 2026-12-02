import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import Settings from './Settings';

const drawn = (props: Parameters<typeof Settings>[0]) =>
  render(
    <StoreProvider
      value={{
        navigation: { routeParams: {}, queryParams: {} },
        connectors: {},
        pageDefinitions: {},
        hasServerRendering: true
      }}
    >
      <Settings {...props} />
    </StoreProvider>
  );

describe('an api container’s settings', () => {
  // How long the page waits for its data is a server element's alone: left on a browser one, Space Issues refuses it
  // (`element-defer`).
  it('removes `defer` when the data source becomes the browser', () => {
    const onUpdate = vi.fn();
    drawn({ runtime: 'server', action: 'stars', onUpdate });

    fireEvent.change(screen.getByLabelText('Data source'), { target: { value: 'client' } });

    expect(onUpdate).toHaveBeenCalledWith('runtime', 'client', true);
    expect(onUpdate).toHaveBeenCalledWith('defer', undefined, true);
  });

  it('leaves `defer` as it is between the server’s own sources', () => {
    const onUpdate = vi.fn();
    drawn({ runtime: 'server', action: 'stars', onUpdate });

    fireEvent.change(screen.getByLabelText('Data source'), { target: { value: 'connector' } });

    expect(onUpdate).toHaveBeenCalledWith('runtime', 'server', true);
    expect(onUpdate.mock.calls.some(([key]) => key === 'defer')).toBe(false);
  });
});
