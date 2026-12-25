import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import Fonts from './Fonts';

import type { SpaceFont } from '@plitzi/sdk-shared';
import type { BuilderContextValue } from '@plitzi/sdk-shared/builder/contexts';
import type { ReactNode } from 'react';

const { addToast, confirm, state } = vi.hoisted(() => ({
  addToast: vi.fn<(message: ReactNode, options?: object) => void>(),
  confirm: vi.fn<(asked: { title: string; body: string }) => Promise<boolean>>(),
  state: {
    branch: undefined as string | undefined,
    locked: undefined as { label: string; requires: string; upgradeUrl: string } | undefined
  }
}));

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@plitzi/sdk-style/builder', () => ({ useConfirm: () => confirm }));
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@pmodules/Branches', () => ({
  useWorkingBranch: () => state.branch,
  NotOnBranch: ({ what, children }: { what: string; children: ReactNode }) =>
    state.branch ? `${what} works on the draft` : children
}));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({ default: () => ({ locked: () => state.locked }) }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({
    server: { apiServer: 'https://api.test' },
    userKey: 'k',
    webId: 7,
    place: { environment: 'main' }
  })
}));

const GEIST = { family: 'Geist', category: 'sans-serif', weights: [300, 400, 700], styles: ['normal', 'italic'] };
const LIGHT_ONLY = { family: 'Buda', category: 'display', weights: [300], styles: ['normal'] };
const LORA: SpaceFont = {
  source: 'google',
  family: 'Lora',
  fallback: 'Georgia, serif',
  weights: [400, 700],
  styles: ['normal']
};
const ACME: SpaceFont = {
  source: 'hosted',
  family: 'Acme',
  fallback: 'system-ui',
  weights: [400],
  styles: ['normal'],
  files: [{ weight: 400, style: 'normal', format: 'woff2', path: 'acme-400.woff2' }]
};

const addressOf = (asked: RequestInfo | URL): string =>
  typeof asked === 'string' ? asked : asked instanceof URL ? asked.href : asked.url;
const askedOf = (part: string) => vi.mocked(fetch).mock.calls.filter(([asked]) => addressOf(asked).endsWith(part));

const builderHandler = vi.fn();
const answers = { catalog: {} as object, status: 200, posted: {} as object };

const draw = (fonts: SpaceFont[] = [], cache = '') => {
  vi.mocked(useBuilderStore).mockReturnValue([[fonts, cache]] as unknown as ReturnType<typeof useBuilderStore>);

  return render(
    <BuilderContext value={{ builderHandler } as unknown as BuilderContextValue}>
      <Fonts />
    </BuilderContext>
  );
};

const press = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
    await Promise.resolve();
  });
};
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const pickFile = (container: HTMLElement) => {
  const file = new File(['font'], 'acme.woff2');
  // jsdom's file has no `arrayBuffer` in every version it runs on: the bytes are not what is tested.
  Object.defineProperty(file, 'arrayBuffer', { value: () => Promise.resolve(new ArrayBuffer(4)) });
  const input = container.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) {
    throw new Error('No file input');
  }

  Object.defineProperty(input, 'files', { value: [file], configurable: true });
};
/** The last toast's words, as a person reads them. */
const said = () => {
  const { container, unmount } = render(<>{addToast.mock.lastCall?.[0]}</>);
  const words = container.textContent;
  unmount();

  return words;
};

beforeEach(() => {
  vi.clearAllMocks();
  state.branch = undefined;
  state.locked = undefined;
  answers.catalog = { fonts: [GEIST, LIGHT_ONLY], available: true };
  answers.status = 200;
  answers.posted = {};
  vi.spyOn(globalThis, 'fetch').mockImplementation(asked =>
    Promise.resolve(
      addressOf(asked).includes('/catalog')
        ? new Response(JSON.stringify(answers.catalog))
        : new Response(JSON.stringify(answers.posted), { status: answers.status })
    )
  );
});

describe('the fonts a space loads', () => {
  it('says it has none, and lists each with where it comes from and how many rules use it', () => {
    const empty = draw();
    expect(screen.getByText('No fonts yet')).toBeTruthy();
    empty.unmount();

    draw([LORA, ACME], '.a{font-family:"Lora",serif}.b{font-family:Lora}');

    expect(screen.queryByText('No fonts yet')).toBeNull();
    expect(screen.getByText('Uploaded')).toBeTruthy();
    expect(screen.getByText('2 in use')).toBeTruthy();
  });

  it('stops loading one only once confirmed, saying what still uses it', async () => {
    draw([LORA], '.a{font-family:Lora}');
    confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    await press('Used by 1 rule');
    expect(confirm.mock.lastCall?.[0].body).toContain('1 rule still uses this font');
    expect(builderHandler).not.toHaveBeenCalled();
    await press('Used by 1 rule');
    expect(builderHandler).toHaveBeenCalledWith('styleRemoveFont', 'Lora');
  });
});

describe('a font from Google', () => {
  it('is added with the weights chosen and a fallback of its own kind', async () => {
    draw();
    await waitFor(() => screen.getByText('Geist'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Choose weights' })[0]);
    await press('300');
    await press('700');
    await press('Italic');
    await press('Add Geist');

    expect(builderHandler).toHaveBeenCalledWith(
      'styleAddFont',
      expect.objectContaining({
        source: 'google',
        family: 'Geist',
        fallback: 'system-ui, sans-serif',
        weights: [300, 400],
        styles: ['normal', 'italic']
      })
    );
  });

  // Asked for a weight it has not, Google answers an error and no face of the family loads.
  it('is never asked for a weight its family does not have', async () => {
    draw();
    await waitFor(() => screen.getByText('Buda'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Choose weights' })[1]);
    await press('Add Buda');

    expect(builderHandler).toHaveBeenCalledWith('styleAddFont', expect.objectContaining({ weights: [300] }));
  });

  it('sends whoever cannot search it to the other ways', async () => {
    answers.catalog = { fonts: [], available: false, reason: 'no-api-key' };
    draw();

    expect(await screen.findByText(/Google Fonts cannot be searched here/)).toBeTruthy();
  });
});

describe('serving a Google font from here', () => {
  const mirror = () => press(/Copy the files here/);

  it('declares what came back', async () => {
    answers.posted = { ...ACME, family: 'Lora' };
    draw([LORA]);
    await mirror();

    await waitFor(() => expect(builderHandler).toHaveBeenCalledWith('styleUpdateFont', 'Lora', answers.posted));
    expect(said()).toBe('Lora is now served from here');
  });

  it('says why the server refused it, and that nobody answered', async () => {
    answers.status = 400;
    answers.posted = { error: 'No such family.', hint: 'Check its name.' };
    draw([LORA]);
    await mirror();
    await waitFor(() => expect(addToast).toHaveBeenCalledTimes(1));
    expect(said()).toBe('No such family. Check its name.');

    vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    await mirror();
    await waitFor(() => expect(addToast).toHaveBeenCalledTimes(2));
    expect(said()).toContain('Lora could not be copied');
    expect(builderHandler).not.toHaveBeenCalled();
  });

  it('is not asked on a branch, nor on a plan without uploads', async () => {
    state.branch = 'autumn';
    const { unmount } = draw([LORA]);
    await mirror();
    expect(said()).toContain('only works on the draft');
    unmount();

    state.branch = undefined;
    state.locked = { label: 'Uploading files', requires: 'Site', upgradeUrl: 'https://plitzi.test/pricing' };
    draw([LORA]);
    await mirror();
    expect(said()).toContain('Uploading files is included in the Site plan');
    expect(askedOf('/mirror')).toHaveLength(0);
  });
});

describe('a font file uploaded', () => {
  const chooseFace = (family: string, weight = '700', fonts: SpaceFont[] = [ACME]) => {
    answers.posted = { path: 'acme-new.woff2', format: 'woff2' };
    const { container } = draw(fonts);
    tab('Upload');
    type('Family', family);
    fireEvent.change(screen.getByLabelText('Weight'), { target: { value: weight } });

    return container;
  };

  it('extends the family it is of, however its name was typed', async () => {
    pickFile(chooseFace(' Acme '));
    await press('Upload font file');

    await waitFor(() => expect(builderHandler).toHaveBeenCalledTimes(1));
    const [action, family, font] = builderHandler.mock.calls[0] as [string, string, SpaceFont];
    expect([action, family]).toEqual(['styleUpdateFont', 'Acme']);
    expect(font.weights).toEqual([400, 700]);
    expect(font.source === 'hosted' && font.files.map(file => file.path)).toEqual(['acme-400.woff2', 'acme-new.woff2']);
  });

  it('takes the place of the file of the same weight and style', async () => {
    pickFile(chooseFace('Acme', '400'));
    await press('Upload font file');

    await waitFor(() => expect(builderHandler).toHaveBeenCalledTimes(1));
    const [, , font] = builderHandler.mock.calls[0] as [string, string, SpaceFont];
    expect(font.source === 'hosted' && font.files.map(file => file.path)).toEqual(['acme-new.woff2']);
  });

  it('is asked for when none was chosen, and says why the server refused one', async () => {
    const container = chooseFace('Beta', '400', []);
    await press('Upload font file');
    expect(screen.getByRole('alert').textContent).toContain('Choose a font file');
    expect(askedOf('/spaces/7/fonts')).toHaveLength(0);

    answers.status = 413;
    answers.posted = { error: 'The file is too big.', hint: 'Up to 2 MB.' };
    pickFile(container);
    await press('Upload font file');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('The file is too big. Up to 2 MB.'));
    expect(builderHandler).not.toHaveBeenCalled();
  });

  it('is the draft’s alone', () => {
    state.branch = 'autumn';
    draw();
    tab('Upload');
    expect(screen.queryByLabelText('Family')).toBeNull();
  });
});

describe('a font of another address, or of the device', () => {
  it('is added as it was written, and what is wrong with it is said', async () => {
    draw([LORA]);
    tab('External');
    type('Family', 'Founders');
    type('Stylesheet URL', 'http://use.test/a.css');
    await press('Add font');
    expect(screen.getByRole('alert').textContent).toContain('https URL');

    type('Stylesheet URL', 'https://use.test/a.css');
    type('Weights', '400, 500');
    await press('Add font');
    expect(builderHandler).toHaveBeenCalledWith(
      'styleAddFont',
      expect.objectContaining({ source: 'remote', stylesheet: 'https://use.test/a.css', weights: [400, 500] })
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('is not declared twice', async () => {
    draw([LORA]);
    tab('System');
    type('Family', 'Lora');
    await press('Add font');

    expect(builderHandler).not.toHaveBeenCalled();
    expect(said()).toBe('Lora has already been added');
  });
});
