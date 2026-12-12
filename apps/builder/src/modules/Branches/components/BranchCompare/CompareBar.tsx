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
export const PageName = ({ branch, tone, address }: { branch?: string; tone?: LaneTone; address: string }) => (
  <>
    {branch && tone ? (
      <BranchPill name={branch} tone={tone} />
    ) : (
      <span className="text-ui-fg shrink-0 font-medium">The draft</span>
    )}
    <span className="text-ui-fg-subtle min-w-0 truncate font-mono text-[10px]">{address}</span>
  </>
);

export default CompareBar;
