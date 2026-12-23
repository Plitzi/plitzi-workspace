import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import Data from './Data';
import { STARTER_FILES } from './helpers';

import type { DataDraft, DataSaveResult } from '@plitzi/sdk-shared';

/**
 * The Data panel: the space's JSON, a file at a time, saved whole as the draft — with what the platform refused shown
 * where it is, and a newer copy never overwritten unseen.
 */

const save = vi.fn<(files: Record<string, string>) => Promise<DataSaveResult>>();
let draft: DataDraft | undefined;
let failed = false;
const refresh = vi.fn(() => Promise.resolve());

// Each test is another space: what one leaves unsaved is kept for its own.
const space = vi.hoisted(() => ({ number: 0 }));
vi.mock('@pmodules/FileTree/useKeptKey', () => ({ default: () => `space-${String(space.number)}` }));
vi.mock('./useData', () => ({
  default: () => ({ draft, failed, isLoading: false, refresh, save })
}));

vi.mock('@plitzi/plitzi-ui/Modal', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/plitzi-ui/Modal')>()),
  useModal: () => ({ showModal: () => undefined, showDialog: () => Promise.resolve(true) })
}));

beforeAll(() => {
  // jsdom lays nothing out, and its ranges have no rectangles: CodeMirror measures the text it shows through them.
  Range.prototype.getClientRects = () => document.createElement('div').getClientRects();
  Range.prototype.getBoundingClientRect = () => document.createElement('div').getBoundingClientRect();
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

beforeEach(() => {
  space.number++;
  save.mockReset();
  failed = false;
  draft = { files: {}, version: 'd0' };
});

const filesList = () => within(screen.getByRole('region', { name: 'Files' }));

describe('the Data panel', () => {
  it('starts a space with no data from one file already written, and saves it', async () => {
    save.mockResolvedValue({ ok: true, version: 'd1' });
    render(<Data />);

    fireEvent.click(screen.getByText('Start with an example'));
    await waitFor(() => {
      expect(filesList().getByText('items.json')).toBeDefined();
    });
    fireEvent.click(screen.getByText('Save'));

    await waitFor(() => {
      expect(save).toHaveBeenCalledWith(STARTER_FILES);
    });
  });

  it('shows the query a provider reads the open file by, and whether it is JSON', async () => {
    draft = { files: { 'shop/products.json': '[1, 2]' }, version: 'd1' };
    const { container } = render(<Data />);

    await waitFor(() => expect(container.querySelector('.cm-content')?.textContent).toBe('[1, 2]'));

    expect(screen.getByText('/data/shop/products.json')).toBeDefined();
    expect(screen.getByTitle('Valid JSON')).toBeDefined();
    expect(screen.getByText('Save').closest('button')?.disabled).toBe(true);
  });

  it('shows by file what the save was refused for, and opens the file', async () => {
    draft = { files: { 'a.json': '{}', 'b.json': '[]' }, version: 'd1' };
    save.mockResolvedValue({ ok: false, problems: [{ file: 'b.json', message: 'is not JSON — Unexpected end' }] });
    render(<Data />);

    fireEvent.click(await filesList().findByText('a.json'));
    fireEvent.click(screen.getByTitle('Remove a.json'));
    fireEvent.click(screen.getByText('Save'));

    const problem = await screen.findByText('is not JSON — Unexpected end', { exact: false });
    fireEvent.click(problem);

    expect(screen.getByText('/data/b.json')).toBeDefined();
  });

  it('says why a save was refused when the data changed elsewhere since it was read', async () => {
    draft = { files: { 'a.json': '{}' }, version: 'd1' };
    save.mockResolvedValue({
      ok: false,
      refusal: { status: 409, limit: 'version', error: 'The space’s data changed since this copy was taken' }
    });
    render(<Data />);

    fireEvent.click(await filesList().findByText('a.json'));
    fireEvent.click(screen.getByTitle('New file'));
    fireEvent.change(screen.getByPlaceholderText('shop/products.json'), { target: { value: 'hours' } });
    fireEvent.keyDown(screen.getByPlaceholderText('shop/products.json'), { key: 'Enter' });
    await waitFor(() => expect(filesList().getByText('hours.json')).toBeDefined());
    fireEvent.click(screen.getByText('Save'));

    expect(await screen.findByText('somebody else saved while you were editing', { exact: false })).toBeDefined();
    expect(save).toHaveBeenCalledWith({ 'a.json': '{}', 'hours.json': '{}\n' });
  });

  // It showed the welcome: its example, saved, took the place of everything the space had.
  it('offers no example over data it could not read, and reads it again', () => {
    draft = undefined;
    failed = true;
    render(<Data />);

    expect(screen.queryByText('Start with an example')).toBeNull();
    fireEvent.click(screen.getByText('Try again'));
    expect(refresh).toHaveBeenCalledOnce();
  });

  const addHours = async () => {
    fireEvent.click(screen.getByTitle('New file'));
    fireEvent.change(screen.getByPlaceholderText('shop/products.json'), { target: { value: 'hours' } });
    fireEvent.keyDown(screen.getByPlaceholderText('shop/products.json'), { key: 'Enter' });
    await waitFor(() => expect(filesList().getByText('hours.json')).toBeDefined());
  };

  it('keeps what is not saved through somebody else’s save, and through closing its section', async () => {
    draft = { files: { 'a.json': '{}' }, version: 'd1' };
    const { rerender, unmount } = render(<Data />);
    await addHours();

    draft = { files: { 'a.json': '{}', 'theirs.json': '[]' }, version: 'd2' };
    rerender(<Data />);
    await waitFor(() => expect(filesList().getByText('theirs.json')).toBeDefined());
    expect(filesList().getByText('hours.json')).toBeDefined();

    unmount();
    const leaving = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);

    render(<Data />);
    expect(filesList().getByText('hours.json')).toBeDefined();
    expect(screen.getByText('Unsaved · 1 file')).toBeDefined();
  });

  it('says which file somebody else saved too, and takes theirs when asked', async () => {
    draft = { files: { 'a.json': '{}' }, version: 'd1' };
    const { rerender } = render(<Data />);
    await addHours();

    draft = { files: { 'a.json': '{}', 'hours.json': '["theirs"]' }, version: 'd2' };
    rerender(<Data />);
    fireEvent.click(await screen.findByText('Use theirs'));

    await waitFor(() => expect(screen.queryByText('Use theirs')).toBeNull());
    expect(screen.queryByText('Unsaved · 1 file')).toBeNull();
  });
});
