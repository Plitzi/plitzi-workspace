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

  // Shown as a connector, a page reading its data file looked like one set up wrong.
  it('says a server provider reads a data file, and lets its path be written', () => {
    drawn({ runtime: 'server', query: '/data/products.json' });

    expect(screen.getByLabelText<HTMLSelectElement>('Data source').value).toBe('query');
    expect(screen.getByText('Data file or address')).toBeTruthy();
    expect(screen.queryByText('Select a connector…')).toBeNull();
  });

  it('keeps the data file chosen before its path is written', () => {
    drawn({ runtime: 'server' });
    const source = screen.getByLabelText<HTMLSelectElement>('Data source');
    expect(source.value).toBe('connector');

    fireEvent.change(source, { target: { value: 'query' } });

    expect(source.value).toBe('query');
  });

  it('leaves no connector nor action on a provider the browser asks, which would never ask', () => {
    const onUpdate = vi.fn();
    drawn({ runtime: 'server', action: 'stars', onUpdate });

    fireEvent.change(screen.getByLabelText('Data source'), { target: { value: 'client' } });

    expect(onUpdate).toHaveBeenCalledWith('action', '');
    expect(onUpdate).toHaveBeenCalledWith('notFound', undefined);
  });

  it('clears the address when a connector takes its place', () => {
    const onUpdate = vi.fn();
    drawn({ query: '/data/products.json', onUpdate });

    fireEvent.change(screen.getByLabelText('Data source'), { target: { value: 'connector' } });

    expect(onUpdate).toHaveBeenCalledWith('query', '');
  });
});
