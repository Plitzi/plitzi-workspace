import clsx from 'clsx';
import { use } from 'react';

import BranchChangesContext from './BranchChangesContext';
import { withoutGlyphSize } from '../../helpers';

import type { PanelId } from '@pmodules/App/panels';
import type { HTMLAttributes, ReactNode } from 'react';

export type BranchMarkProps = {
  /** The sidebar panel it is the icon of. */
  panel: PanelId;
  children: ReactNode;
} & HTMLAttributes<HTMLSpanElement>;

/**
 * A sidebar icon, marked with a dot while the branch this builder works on changes something its panel holds — the
 * pages, the variables, the styles: where the branch's work is, at a glance.
 *
 * The sidebar's icon clones what it holds with its size, its click, its role and its focus (`Sidebar.Icon`): every one
 * of them is the mark's own root's, or the icon would draw at no size and open nothing. Its size is the button's
 * (`h-8 w-8`): the `1em` an icon gives the glyph it clones is left out, since this root holds a glyph rather than being
 * one (`withoutGlyphSize`).
 */
const BranchMark = ({ panel, children, className, ...props }: BranchMarkProps) => {
  const { panels } = use(BranchChangesContext);
  const marked = panels.has(panel);

  return (
    <span
      {...props}
      className={clsx(
        'relative inline-flex items-center justify-center [&>svg]:h-full [&>svg]:w-full',
        withoutGlyphSize(className)
      )}
      data-branch-changed={marked || undefined}
    >
      {children}
      {marked && (
        <span
          className="bg-primary-500 ring-ui-panel absolute top-1 right-1 h-1.5 w-1.5 rounded-full ring-2"
          aria-hidden
        />
      )}
    </span>
  );
};

export default BranchMark;
