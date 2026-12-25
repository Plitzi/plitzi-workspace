import CanvasPane from '../CanvasPane';

import type { ReactNode } from 'react';

export type StudioPaneProps = {
  externalStyle: string;
  /** What the column beside the page is about, for a reader. */
  label: string;
  children: ReactNode;
};

/** The page a test is played on, and beside it, in a column of its own, what plays there. */
const StudioPane = ({ externalStyle, label, children }: StudioPaneProps) => (
  <div className="flex min-h-0 grow gap-4 overflow-hidden px-5 py-4">
    <CanvasPane externalStyle={externalStyle} />
    <section
      aria-label={label}
      className="border-ui-line bg-ui-panel flex min-h-0 w-104 shrink-0 flex-col overflow-hidden rounded-xl border"
    >
      {children}
    </section>
  </div>
);

export default StudioPane;
