import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import Connectors from './Connectors';
import ConnectorsContext from './ConnectorsContext';

import type { ConnectorsContextValue } from './ConnectorsContext';
import type { SpaceConnector } from '@plitzi/sdk-shared';

const { confirm } = vi.hoisted(() => ({ confirm: vi.fn() }));

vi.mock('@plitzi/sdk-style/builder', () => ({ useConfirm: () => confirm }));
vi.mock('@pmodules/Space/components/PlanNotice', () => ({ default: () => null }));
vi.mock('@pmodules/Space/components/SpaceCredentialSelectorModal', () => ({ default: () => null }));
// The editor of the manifest as text: a box to type in, its own behaviour the kit's.
vi.mock('./components/ConnectorAdvancedEditor', () => ({
  default: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <textarea aria-label="Manifest" value={value} onChange={event => onChange(event.target.value)} />
  )
}));

const blog: SpaceConnector = {
  id: 1,
  identifier: 'blog',
  name: 'Blog CMS',
  manifest: { baseUrl: 'https://cms.example.com', endpoints: { read: { list: { path: '/api/posts' } } } },
  createdAt: 1,
  updatedAt: 1
};

const renderWith = (over: Partial<ConnectorsContextValue> = {}) => {
  const value: ConnectorsContextValue = {
    connectors: { blog },
    isLoading: false,
    error: '',
    addConnector: vi.fn().mockResolvedValue(blog),
    updateConnector: vi.fn().mockResolvedValue(blog),
    removeConnector: vi.fn().mockResolvedValue(true),
    sampleConnector: vi.fn().mockResolvedValue({ fields: [] }),
    ...over
  };
  render(
    <ConnectorsContext value={value}>
      <Connectors />
    </ConnectorsContext>
  );

  return value;
};

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

const box = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

beforeEach(() => {
  vi.clearAllMocks();
  // Which sections are open is remembered.
  localStorage.clear();
  confirm.mockResolvedValue(true);
});

describe('Connectors', () => {
  // The write refused, the form closed all the same: a manifest typed for minutes was gone, as if it had been saved.
  it('keeps the form and what was typed when the save is refused', async () => {
    const { updateConnector } = renderWith({ updateConnector: vi.fn().mockResolvedValue(undefined) });
    press(/Blog CMS/);
    fireEvent.change(box('Name'), { target: { value: 'Blog, second try' } });
    press('Save');

    await waitFor(() => expect(updateConnector).toHaveBeenCalledWith('blog', 'Blog, second try', blog.manifest));
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Save' }).disabled).toBe(false));
    expect(box('Name').value).toBe('Blog, second try');
  });

  it('goes back to the list once it is kept', async () => {
    const { updateConnector } = renderWith();
    press(/Blog CMS/);
    press('Save');

    await waitFor(() => expect(updateConnector).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: /New connector/ })).toBeTruthy());
  });

  it('sends nothing without a name, nor a manifest that does not read, and says why', () => {
    const { addConnector } = renderWith();
    press(/New connector/);
    press('Create');
    expect(screen.getByText('A name is required.')).toBeTruthy();

    fireEvent.change(box('Name'), { target: { value: 'Shop' } });
    press('JSON');
    fireEvent.change(box('Manifest'), { target: { value: '{' } });
    press('Create');

    expect(screen.getByText(/The manifest is not valid JSON/)).toBeTruthy();
    expect(addConnector).not.toHaveBeenCalled();
  });

  it('keeps the last manifest that read, leaving the JSON half typed', async () => {
    const { updateConnector } = renderWith();
    press(/Blog CMS/);
    press('JSON');
    fireEvent.change(box('Manifest'), { target: { value: '{"baseUrl"' } });
    press('Guided');

    expect(screen.getByText('The basic editor still shows the last valid version.')).toBeTruthy();
    press('Save');
    await waitFor(() => expect(updateConnector).toHaveBeenCalledWith('blog', 'Blog CMS', blog.manifest));
  });

  it('sends pages every field until somebody chooses, and then the ones ticked of those its records hold', async () => {
    const sampleConnector = vi.fn().mockResolvedValue({
      fields: [
        { name: 'title', type: 'text', sample: 'Opening night' },
        { name: 'authorEmail', type: 'email', sample: 'ana@example.com' }
      ]
    });
    const { updateConnector } = renderWith({ sampleConnector });
    press(/Blog CMS/);
    press(/Fields sent to pages/);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /All fields/ }).checked).toBe(true);

    fireEvent.click(screen.getByRole('radio', { name: /Only the ones I choose/ }));
    expect(screen.getByText(/No field is chosen yet/)).toBeTruthy();
    press('Read its fields');
    expect(await screen.findByText('ana@example.com')).toBeTruthy();
    fireEvent.click(box('title'));
    press('Save');

    await waitFor(() =>
      expect(updateConnector).toHaveBeenCalledWith('blog', 'Blog CMS', { ...blog.manifest, fields: { title: 'text' } })
    );
  });

  it('says why the API’s fields could not be read, takes one by its name, and goes back to all with none left', async () => {
    const problem = 'The API answered 401 for /api/posts. Check the credential and how it is sent.';
    const { updateConnector } = renderWith({ sampleConnector: vi.fn().mockResolvedValue({ fields: [], problem }) });
    press(/Blog CMS/);
    press(/Fields sent to pages/);
    fireEvent.click(screen.getByRole('radio', { name: /Only the ones I choose/ }));
    press('Read its fields');
    expect(await screen.findByText(problem)).toBeTruthy();

    fireEvent.change(box('Another field, by its name'), { target: { value: ' summary ' } });
    press('Add');
    expect(box('summary').checked).toBe(true);

    fireEvent.click(screen.getByRole('radio', { name: /All fields/ }));
    press('Save');
    await waitFor(() => expect(updateConnector).toHaveBeenCalledWith('blog', 'Blog CMS', blog.manifest));
  });

  it('deletes one only once it is confirmed', async () => {
    confirm.mockResolvedValueOnce(false);
    const { removeConnector } = renderWith();
    fireEvent.click(screen.getByTitle('Remove connector'));
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(removeConnector).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTitle('Remove connector'));
    await waitFor(() => expect(removeConnector).toHaveBeenCalledWith('blog'));
  });

  it('says why they could not be read, never that there are none', () => {
    renderWith({ connectors: {}, error: 'The database did not answer.' });

    expect(screen.getByText('The database did not answer.')).toBeTruthy();
    expect(screen.queryByText('No connectors yet')).toBeNull();
  });
});
