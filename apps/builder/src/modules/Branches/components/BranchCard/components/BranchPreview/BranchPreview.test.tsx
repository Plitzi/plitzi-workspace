import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { use } from 'react';
import { describe, expect, it, vi } from 'vitest';

import CommentsContext from '@pmodules/Comments/CommentsContext';

import BranchPreview from './BranchPreview';

import type { ReviewLink } from '@plitzi/sdk-shared/comments';
import type { ReactNode } from 'react';

const link: ReviewLink = {
  id: 'l1',
  label: 'Acme',
  createdBy: { userId: 1, name: 'ana' },
  createdAt: 1,
  branch: 'spring-menu',
  url: 'https://cafe--b-spring-menu-k3y.plitzi.app/?plitzi-review=t0k',
  threads: 0,
  messages: 0
};

/** The comments' context as the builder holds it, with making a link seen. */
const Provider = ({ makeLink, children }: { makeLink: () => Promise<ReviewLink>; children: ReactNode }) => {
  const base = use(CommentsContext);

  return <CommentsContext value={{ ...base, makeLink }}>{children}</CommentsContext>;
};

// A branch's client link was its preview address, without comments: handed to a client, they could only look.
describe('BranchPreview', () => {
  it('makes a client link a review link of the branch, to copy and hand over', async () => {
    const makeLink = vi.fn(() => Promise.resolve(link));
    render(
      <Provider makeLink={makeLink}>
        <BranchPreview branch="spring-menu" url="https://cafe--b-spring-menu-k3y.plitzi.app/" />
      </Provider>
    );

    fireEvent.change(screen.getByRole('textbox', { name: 'Who a client link to spring-menu is for' }), {
      target: { value: 'Acme' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Make client link' }));

    await waitFor(() => expect(screen.getByText(/For Acme: they comment on the branch/)).toBeTruthy());
    expect(makeLink).toHaveBeenCalledWith('Acme', 'spring-menu');
    expect(screen.getByRole('link', { name: 'Preview' }).getAttribute('href')).toBe(
      'https://cafe--b-spring-menu-k3y.plitzi.app/'
    );
  });
});
