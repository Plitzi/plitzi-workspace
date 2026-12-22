import { fireEvent, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';

import SpaceIssues from './SpaceIssues';

import type { TSpaceIssue } from '@plitzi/sdk-shared/network';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Builder/hooks/useRevealElement', () => ({ default: () => vi.fn() }));

beforeEach(() => {
  vi.mocked(useBuilderStore).mockReturnValue([{}] as unknown as ReturnType<typeof useBuilderStore>);
});

describe('SpaceIssues', () => {
  it('says so when there is nothing wrong', () => {
    const { getByText } = render(
      <SpaceIssues issues={{ errors: [], warnings: [], suggestions: [] }} onDismiss={vi.fn()} />
    );

    expect(getByText('No problems found in the saved space.')).toBeTruthy();
  });

  it('lists the shorter ways: the short way once, what each saves, and the elements it is about', () => {
    const { getByText, getAllByRole } = render(
      <SpaceIssues
        issues={{
          errors: [],
          warnings: [],
          suggestions: [
            {
              code: 'repeated-on-pages',
              message: '6 pages carry the same header',
              elementIds: ['a', 'b', 'c', 'd', 'e', 'f'],
              saves: 35,
              fix: 'a `layout` holding it once',
              plain: null
            }
          ]
        }}
        onDismiss={vi.fn()}
      />
    );

    expect(getByText('No problems found in the saved space.')).toBeTruthy();
    expect(getAllByRole('tab').map(tab => tab.textContent)).toEqual(['To improve1']);
    // A list of one code has nothing to choose between: it starts unfolded.
    expect(getByText('Repeated on pages')).toBeTruthy();
    expect(getByText('The short way:')).toBeTruthy();
    expect(getByText('Saves 35 elements')).toBeTruthy();
    expect(getByText('d')).toBeTruthy();
    expect(getByText('and 2 more')).toBeTruthy();
  });

  it('puts each list in a tab, what stops a publish first, each counted', () => {
    const { getAllByRole, getByText, queryByText } = render(
      <SpaceIssues
        intro="Fix these first"
        issues={{
          errors: [{ code: 'a', message: 'Broken', elementId: null, fixable: false, fix: null, plain: null }],
          warnings: [
            { code: 'b', message: 'Odd', elementId: null, fixable: false, fix: null, plain: null },
            { code: 'c', message: 'Odder', elementId: null, fixable: false, fix: null, plain: null }
          ],
          suggestions: []
        }}
        onDismiss={vi.fn()}
      />
    );

    expect(getAllByRole('tab').map(tab => tab.textContent)).toEqual(['To fix1', 'To check2']);
    expect(getByText('Broken')).toBeTruthy();
    expect(queryByText('Odd')).toBeNull();

    fireEvent.click(getByText('To check'));

    expect(queryByText('Broken')).toBeNull();
    expect(getByText('B')).toBeTruthy();
    expect(getByText('C')).toBeTruthy();
  });

  // Seventeen suggestions of three kinds read as three lines, not as seventeen paragraphs: the long list was unreadable.
  it('folds a list of several codes to a line each, and says what to do once per code', () => {
    const shape = (id: string) => ({
      code: 'repeated-shape',
      message: `Containers like "${id}" are one item written again`,
      elementIds: [id],
      saves: 10,
      fix: 'one `list` over the rows',
      plain: null
    });
    const { getByText, queryByText, getAllByText } = render(
      <SpaceIssues
        issues={{
          errors: [],
          warnings: [],
          suggestions: [
            shape('one'),
            shape('two'),
            {
              code: 'desktop-only',
              message: 'Too wide',
              elementIds: ['wide'],
              saves: 0,
              fix: 'a `mobile` rule',
              plain: null
            }
          ]
        }}
        onDismiss={vi.fn()}
      />
    );

    expect(getByText('Repeated shape')).toBeTruthy();
    expect(getByText('saves 20')).toBeTruthy();
    expect(getByText('Desktop only')).toBeTruthy();
    expect(queryByText(/Containers like/)).toBeNull();

    fireEvent.click(getByText('Repeated shape'));

    expect(getAllByText(/Containers like/)).toHaveLength(2);
    expect(getAllByText('The short way:')).toHaveLength(1);
    expect(getByText('list').tagName).toBe('CODE');
  });

  it('cuts a long message to three lines until asked for the rest', () => {
    const long = `${'A paragraph that names every element. '.repeat(10)}End.`;
    const { getByText } = render(
      <SpaceIssues
        issues={{
          errors: [],
          warnings: [{ code: 'w', message: long, elementId: null, fixable: false, fix: null, plain: null }],
          suggestions: []
        }}
        onDismiss={vi.fn()}
      />
    );

    expect(getByText(/End\./).className).toContain('line-clamp-3');

    fireEvent.click(getByText('Show more'));

    expect(getByText(/End\./).className).not.toContain('line-clamp-3');
    expect(getByText('Show less')).toBeTruthy();
  });

  it('offers to fix what has one reading, then gets out of the way', async () => {
    const onFix = vi.fn(() => Promise.resolve());
    const onDismiss = vi.fn();
    const { getByText } = render(
      <SpaceIssues
        issues={{
          errors: [
            {
              code: 'page-target-url',
              message: 'A URL in page mode',
              elementId: null,
              fixable: true,
              fix: null,
              plain: null
            },
            {
              code: 'template-unreadable',
              message: 'Cannot be read',
              elementId: null,
              fixable: false,
              fix: null,
              plain: null
            }
          ],
          warnings: [],
          suggestions: []
        }}
        onDismiss={onDismiss}
        onFix={onFix}
      />
    );

    fireEvent.click(getByText('Fix 1 automatically'));

    expect(onFix).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1));
  });

  it('offers nothing when nothing has one reading', () => {
    const { queryByText } = render(
      <SpaceIssues
        issues={{
          errors: [{ code: 'x', message: 'Needs a person', elementId: null, fixable: false, fix: null, plain: null }],
          warnings: [],
          suggestions: []
        }}
        onDismiss={vi.fn()}
        onFix={vi.fn(() => Promise.resolve())}
      />
    );

    expect(queryByText(/automatically/)).toBeNull();
  });

  describe('said in plain words', () => {
    const plain = { title: 'An image has no description', text: 'Describe it in a few words.' };
    const image = (elementId: string) => ({
      code: 'image-without-alt',
      message: `\`${elementId}\` declares no alt`,
      elementId,
      fixable: false,
      fix: 'set `alt`',
      plain
    });
    const renderErrors = (errors: TSpaceIssue[]) =>
      render(<SpaceIssues issues={{ errors, warnings: [], suggestions: [] }} onDismiss={vi.fn()} />);

    it('says once what is wrong and what to do, then where, the code folded for developers', () => {
      const { getByText, getAllByText } = renderErrors([image('photo'), image('logo'), image('photo')]);

      expect(getByText(plain.title).getAttribute('title')).toBe('image-without-alt');
      expect(getAllByText(plain.text)).toHaveLength(1);
      // An element found twice is one place to go to.
      expect(getAllByText('photo', { selector: 'span' })).toHaveLength(1);

      const fold = getByText('For developers').closest('details');
      expect(fold?.open).toBe(false);
      expect(fold?.textContent).toContain('declares no alt');
      expect(fold?.textContent).toContain('Write instead: ');
      expect(fold?.textContent).toContain('image-without-alt');
    });

    // A refused publish's issues are read off the error, which an older server sends without the words.
    it('shows the message as it is for a code with none, or an answer that does not carry them', () => {
      const { plain: _plain, ...without } = image('photo');
      const { getByText, queryByText } = renderErrors([without as TSpaceIssue]);

      expect(getByText('Image without alt')).toBeTruthy();
      expect(getByText(/declares no alt/)).toBeTruthy();
      expect(queryByText('For developers')).toBeNull();
    });
  });
});
