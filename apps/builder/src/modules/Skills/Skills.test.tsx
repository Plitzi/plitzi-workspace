import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { skillFileOf, writeSkillFile } from '@plitzi/sdk-shared/instructions';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import Skills from './Skills';

const { mutateNetwork, showDialog, reread } = vi.hoisted(() => ({
  mutateNetwork: vi.fn(),
  showDialog: vi.fn(),
  reread: vi.fn()
}));

// Each test is another space: what one leaves unsaved is kept for its own.
const space = vi.hoisted(() => ({ number: 0 }));
vi.mock('@pmodules/FileTree/useKeptKey', () => ({ default: () => `space-${String(space.number)}` }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate: mutateNetwork }) }));
vi.mock('@plitzi/plitzi-ui/Modal', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/plitzi-ui/Modal')>()),
  useModal: () => ({ showDialog })
}));

const TONE = writeSkillFile({ name: 'tone', description: 'Use it for any text.', body: 'Short sentences.' });
const FILES = { 'AGENTS.md': 'We are a restaurant.', 'skills/tone/SKILL.md': TONE };

const kept = (files: Record<string, string>, version = 'v1') =>
  vi.mocked(useGraphQL).mockReturnValue({
    data: { files, version },
    error: undefined,
    isLoading: false,
    mutate: reread
  });

const answer = (result: object) => ({ success: true, result });
const SAVED = answer({ ok: true, version: 'v2', problems: [], refusal: null });
const STALE = answer({
  ok: false,
  version: null,
  problems: [],
  refusal: { status: 409, limit: 'version', error: 'Changed since' }
});

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const PARTS = ['When to use it', 'Goal', 'Steps', 'Rules', 'Example', 'Before you finish'];
/** From scratch, with what its writer has not said taken out. */
const newBlank = () => {
  press('New skill');
  fireEvent.click(screen.getByRole('button', { name: /^Start from scratch/ }));
  PARTS.forEach(part => type(part, ''));
};
const valueOf = (label: string) => screen.getByLabelText<HTMLTextAreaElement>(label).value;
const savedFile = (file: string) =>
  (mutateNetwork.mock.calls[0] as [string, { files: Record<string, string> }])[1].files[file];

beforeEach(() => {
  space.number++;
  vi.clearAllMocks();
  mutateNetwork.mockResolvedValue(SAVED);
  kept(FILES);
});

describe('Skills', () => {
  it('writes a new skill in plain words, over the copy it was read at', async () => {
    render(<Skills />);
    newBlank();
    type('Name', 'Publish a post');
    type('When to use it', 'Use it: when somebody asks for a post.');
    type('Steps', '1. Copy the last post.');
    press('Create skill');

    await waitFor(() =>
      expect(mutateNetwork).toHaveBeenCalledWith('SpaceSaveInstructions', {
        files: {
          ...FILES,
          [skillFileOf('publish-a-post')]:
            '---\nname: publish-a-post\ndescription: "Use it: when somebody asks for a post."\n---\n\n1. Copy the last post.\n'
        },
        base: 'v1'
      })
    );
    expect(await screen.findByRole('button', { name: 'New skill' })).toBeTruthy();
  });

  it('says what is missing before it asks the server, and what a skill may not do', () => {
    render(<Skills />);
    newBlank();
    type('Steps', 'Then: !`rm -rf .`');
    press('Create skill');
    expect(screen.getByRole('alert').textContent).toContain('Give the skill a name');

    type('Name', 'tone');
    press('Create skill');
    expect(screen.getByRole('alert').textContent).toContain('already a skill called “tone”');

    type('Name', 'clean');
    press('Create skill');
    const said = screen.getAllByRole('alert').map(alert => alert.textContent);
    expect(said.join(' ')).toContain('needs a description');
    expect(said.join(' ')).toContain('has a command an agent runs');
    expect(mutateNetwork).not.toHaveBeenCalled();
  });

  it('starts from a template whole in every part, and says what is left to change in it', async () => {
    kept({});
    render(<Skills />);
    fireEvent.click(screen.getByRole('button', { name: /Write in our voice/ }));

    expect(valueOf('Name')).toBe('Our voice');
    PARTS.forEach(part => expect(valueOf(part), part).not.toBe(''));
    expect(screen.getByRole('status').textContent).toContain('[guests]');

    type('Goal', 'Warm and direct.');
    type('Rules', '## Always\n- Call them guests.');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText(/everything an agent needs/)).toBeTruthy();
    type('Example', '');
    expect(screen.getByRole('button', { name: 'Example, empty' })).toBeTruthy();

    press('Create skill');
    await waitFor(() => expect(mutateNetwork).toHaveBeenCalled());
    const file = savedFile(skillFileOf('our-voice'));
    // A heading of its own stays inside the part it was written in.
    expect(file).toContain('## Goal\n\nWarm and direct.\n\n## Steps\n\n1. ');
    expect(file).toContain('## Rules\n\n### Always\n- Call them guests.\n\n## Before you finish');
  });

  it('starts from scratch with every part shaped, and asks before keeping what is in brackets', async () => {
    render(<Skills />);
    press('New skill');
    fireEvent.click(screen.getByRole('button', { name: /^Start from scratch/ }));
    PARTS.forEach(part => {
      expect(valueOf(part), part).toContain('[');
      expect(screen.getByRole('button', { name: `${part}, unfinished` })).toBeTruthy();
    });

    type('Name', 'Our menu');
    showDialog.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    press('Create skill');
    await waitFor(() => expect(showDialog).toHaveBeenCalledTimes(1));
    expect(mutateNetwork).not.toHaveBeenCalled();
    press('Create skill');
    await waitFor(() => expect(mutateNetwork).toHaveBeenCalledTimes(1));
    expect(savedFile(skillFileOf('our-menu'))).toContain('## Before you finish');
  });

  it('marks each field with something still in brackets where it is written, and says what', () => {
    render(<Skills />);
    press('New skill');
    fireEvent.click(screen.getByRole('button', { name: /^Start from scratch/ }));
    const said = (label: string): string | undefined =>
      (screen.getByRole('textbox', { name: label }).getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map(id => document.getElementById(id)?.textContent ?? '')
        .find(text => text.startsWith('Change to your own words'));

    expect(said('Goal')).toContain('[What there is when it is done, in one sentence.]');
    type('Goal', 'The menu is up to date.');
    expect(said('Goal')).toBeUndefined();
    expect(said('Rules')).toContain('[what every result must have]');

    expect(said('Name')).toBeUndefined();
    type('Name', 'Add a [product]');
    expect(said('Name')).toContain('[product]');
  });

  it('lists every skill with what it has, and keeps the list beside the one open', async () => {
    const body = '## Goal\n\nWarm.\n\n## Steps\n\n1. [Read].';
    const menu = writeSkillFile({ name: 'menu', description: 'Use it for the menu.', body });
    kept({ ...FILES, 'skills/menu/SKILL.md': menu });
    render(<Skills />);
    const row = screen.getByRole('button', { name: /^menu/ });
    expect(row.textContent).toContain('Goal, written');
    expect(row.textContent).toContain('Steps, unfinished');
    expect(row.textContent).toContain('Rules, empty');

    fireEvent.click(row);
    const list = within(screen.getByRole('navigation', { name: 'Your skills' }));
    expect(list.getByRole('button', { name: 'menu' }).getAttribute('aria-current')).toBe('true');
    fireEvent.click(list.getByRole('button', { name: 'tone' }));
    await waitFor(() => expect(valueOf('Name')).toBe('tone'));

    type('Name', 'our tone');
    showDialog.mockResolvedValueOnce(false);
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Your skills' })).getByText('menu'));
    await waitFor(() => expect(showDialog).toHaveBeenCalledTimes(1));
    expect(valueOf('Name')).toBe('our tone');
  });

  it('keeps a skill of another shape as one text, until its writer splits it', async () => {
    const body = '# Deploy\n\nAsk first.\n\n## Notes\n\nOn Fridays, no.\n\n## Rules\n\n- Never alone.';
    kept({ 'skills/deploy/SKILL.md': writeSkillFile({ name: 'deploy', description: 'Use it to deploy.', body }) });
    render(<Skills />);
    fireEvent.click(screen.getByRole('button', { name: /^deploy/ }));
    expect(valueOf('Text')).toBe(body);

    press('Split into parts');
    expect(valueOf('Rules')).toBe('- Never alone.');
    expect(valueOf('Steps')).toBe('### Deploy\n\nAsk first.\n\n### Notes\n\nOn Fridays, no.');

    press('Save');
    await waitFor(() => expect(mutateNetwork).toHaveBeenCalled());
    expect(savedFile('skills/deploy/SKILL.md')).toContain('## Steps\n\n### Deploy');
  });

  it('renames a skill with its folder, and removes one only once confirmed', async () => {
    kept({ ...FILES, 'skills/tone/references/words.md': 'guest' });
    render(<Skills />);
    fireEvent.click(screen.getByRole('button', { name: /^tone/ }));
    type('Name', 'our tone');
    press('Save');
    await waitFor(() => expect(mutateNetwork).toHaveBeenCalled());
    const [, { files }] = mutateNetwork.mock.calls[0] as [string, { files: Record<string, string> }];
    expect(Object.keys(files).sort()).toEqual([
      'AGENTS.md',
      'skills/our-tone/SKILL.md',
      'skills/our-tone/references/words.md'
    ]);

    mutateNetwork.mockClear();
    showDialog.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await screen.findByRole('button', { name: 'New skill' });
    fireEvent.click(screen.getByTitle('Remove tone'));
    await waitFor(() => expect(showDialog).toHaveBeenCalledTimes(1));
    expect(mutateNetwork).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTitle('Remove tone'));
    await waitFor(() =>
      expect(mutateNetwork).toHaveBeenCalledWith('SpaceSaveInstructions', {
        files: { 'AGENTS.md': FILES['AGENTS.md'] },
        base: 'v1'
      })
    );
  });

  it('keeps what somebody else saved meanwhile: another part goes through, this one is asked about', async () => {
    mutateNetwork.mockResolvedValueOnce(STALE);
    const theirs = { ...FILES, 'skills/menu/SKILL.md': TONE.replace('name: tone', 'name: menu') };
    reread.mockResolvedValueOnce({ SpaceInstructions: { files: theirs, version: 'v2' } });
    render(<Skills />);
    type('General instructions for every agent', 'We are a hotel.');
    press('Save');
    await waitFor(() =>
      expect(mutateNetwork).toHaveBeenLastCalledWith('SpaceSaveInstructions', {
        files: { ...theirs, 'AGENTS.md': 'We are a hotel.' },
        base: 'v2'
      })
    );

    mutateNetwork.mockClear();
    mutateNetwork.mockResolvedValueOnce(STALE);
    reread.mockResolvedValueOnce({
      SpaceInstructions: { files: { ...FILES, 'AGENTS.md': 'We are a bar.' }, version: 'v3' }
    });
    type('General instructions for every agent', 'We are a museum.');
    press('Save');
    expect((await screen.findByRole('alert')).textContent).toContain('Somebody else changed this');
    expect(mutateNetwork).toHaveBeenCalledTimes(1);
  });

  it('takes in a SKILL.md, saying what of it was left out', async () => {
    render(<Skills />);
    const file = new File(
      ['---\nname: deploy\ndescription: Use it to deploy.\nallowed-tools: Bash\n---\n\nAsk first.\n'],
      'SKILL.md'
    );
    fireEvent.change(screen.getByLabelText('Import a SKILL.md file'), { target: { files: { item: () => file } } });

    expect((await screen.findByRole('status')).textContent).toContain('allowed-tools');
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('deploy');
  });

  it('keeps a skill half written while another section is open', () => {
    const { unmount } = render(<Skills />);
    press('New skill');
    fireEvent.click(screen.getByRole('button', { name: /^Start from scratch/ }));
    type('Name', 'Write a post');
    unmount();

    render(<Skills />);
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Write a post');
  });
});
