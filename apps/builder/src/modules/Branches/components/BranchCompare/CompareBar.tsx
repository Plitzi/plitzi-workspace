import clsx from 'clsx';

import BranchPill from '../BranchPill';

import type { LaneTone } from '../../helpers';
import type { CSSProperties, ReactNode } from 'react';

/** How tall a page's bar is, above it: the canvas's own. */
export const BAR_HEIGHT = 36;

export type CompareBarProps = {
  style: CSSProperties;
  className?: string;
  children: ReactNode;
};

/** The bar above a page, as the canvas draws one: the browser's three dots, then what the page is. */
const CompareBar = ({ style, className, children }: CompareBarProps) => (
  <div
    className={clsx(
      'border-ui-line bg-ui-raised absolute flex min-w-0 items-center gap-2 overflow-hidden border px-3',
      className
    )}
    style={{ height: BAR_HEIGHT, ...style }}
  >
    <span className="flex shrink-0 gap-1" aria-hidden>
      <span className="bg-ui-line-strong h-2 w-2 rounded-full" />
      <span className="bg-ui-line-strong h-2 w-2 rounded-full" />
      <span className="bg-ui-line-strong h-2 w-2 rounded-full" />
    </span>
    {children}
  </div>
);

/** What a page of the comparison is, in its bar: the draft, or the branch by its pill — and the page's address. */
export const PageName = ({
  name = 'The draft',
  branch,
  tone,
  icon,
  address,
  updated = false
}: {
  /** The base side's name: the draft, or the version it is set against. */
  name?: string;
  branch?: string;
  tone?: LaneTone;
  /** The other side's icon: a branch's, unless a version — a snapshot. */
  icon?: string;
  address: string;
  /** Drawn again just now with what changed on it. */
  updated?: boolean;
}) => (
  <>
    {branch && tone ? (
      <BranchPill name={branch} tone={tone} {...(icon ? { icon } : {})} />
    ) : (
      <span className="text-ui-fg shrink-0 font-medium">{name}</span>
    )}
    <span className="text-ui-fg-subtle min-w-0 truncate font-mono text-[11px]">{address}</span>
    {updated && (
      <span className="motion-safe:animate-branch-row-in shrink-0 rounded-full bg-emerald-100 px-1.5 text-[11px] text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200">
        Updated
      </span>
    )}
  </>
);

export default CompareBar;
