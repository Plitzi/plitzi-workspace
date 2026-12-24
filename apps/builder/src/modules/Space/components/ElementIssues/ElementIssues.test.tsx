import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ElementIssues from './ElementIssues';

import type { TSpaceIssue, TSpaceIssues } from '@plitzi/sdk-shared/network';

const answer = vi.hoisted((): { issues: TSpaceIssues | null } => ({ issues: null }));
const showSpaceIssues = vi.hoisted(() => vi.fn());
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: () => ({ data: { SpaceIssues: answer.issues } }) }));
vi.mock('../../hooks/useShowSpaceIssues', () => ({ default: () => showSpaceIssues }));

const issue = (elementId: string, code: string, plain: TSpaceIssue['plain']): TSpaceIssue => ({
  code,
  message: `The \`runtime\` of ${elementId}`,
  elementId,
  fixable: false,
  fix: null,
  plain
});

const EMPTY = { title: 'A section asks for its data in the wrong place', text: 'Set it to run on the server.' };

beforeEach(() => {
  answer.issues = null;
  showSpaceIssues.mockClear();
});

describe('what is wrong with the element selected, said on it', () => {
  it('says why it stays empty in plain words, once, and nothing of the others', () => {
    answer.issues = {
      errors: [
        issue('feed', 'server-source-in-browser', EMPTY),
        issue('feed', 'server-source-in-browser', EMPTY),
        issue('other', 'link-without-target', { title: 'A link goes nowhere', text: 'Choose where.' })
      ],
      warnings: [],
      suggestions: []
    };
    render(<ElementIssues elementId="feed" />);

    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByText(EMPTY.title)).toBeTruthy();
    expect(screen.getByText(EMPTY.text)).toBeTruthy();
    expect(screen.queryByText('A link goes nowhere')).toBeNull();
  });

  it('says the check’s own message of a problem with no plain words, and opens the space’s list', () => {
    const only = issue('feed', 'element-defer', null);
    answer.issues = { errors: [], warnings: [only], suggestions: [] };
    render(<ElementIssues elementId="feed" />);

    expect(screen.getByText('Element defer')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open the space check' }));
    expect(showSpaceIssues).toHaveBeenCalledWith(answer.issues);
  });

  it('says nothing of an element with nothing to check', () => {
    const { container } = render(<ElementIssues elementId="feed" />);

    expect(container.childElementCount).toBe(0);
  });
});
