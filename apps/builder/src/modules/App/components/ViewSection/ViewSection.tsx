import clsx from 'clsx';

import type { ReactNode } from 'react';

export type ViewSectionProps = {
  title: ReactNode;
  /** What the section is for, in a sentence under its title. */
  description?: ReactNode;
  /** Commands that act on this section alone, at the right of its title. */
  actions?: ReactNode;
  /**
   * The section holds `SettingRow`s: each row pads itself and a line parts it from the next. Otherwise what it holds is
   * stacked inside the card's own padding.
   */
  rows?: boolean;
  /** Under what it holds, on a tint of its own: a card's Save, and what saving it does. */
  footer?: ReactNode;
  id?: string;
  className?: string;
  children?: ReactNode;
};

/**
 * One part of a view's page: a card with its title — never a second page title — and, when it says one, what it is
 * for. The same card in every view of the builder, so a subject looks the same wherever it is opened.
 */
const ViewSection = ({
  title,
  description,
  actions,
  rows = false,
  footer,
  id,
  className,
  children
}: ViewSectionProps) => (
  <section
    aria-labelledby={id ? `${id}-title` : undefined}
    className={clsx('border-ui-line bg-ui-panel flex flex-col rounded-xl border', className)}
  >
    <header className="border-ui-line flex items-start justify-between gap-4 border-b px-5 py-3.5">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 id={id ? `${id}-title` : undefined} className="text-ui-fg text-sm font-semibold">
          {title}
        </h3>
        {description && <p className="text-ui-fg-subtle text-xs leading-relaxed">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
    <div className={clsx('@container flex min-w-0 flex-col', rows ? 'divide-ui-line divide-y' : 'gap-3 p-5')}>
      {children}
    </div>
    {footer && (
      <footer className="border-ui-line bg-ui-raised flex items-center gap-3 rounded-b-xl border-t px-5 py-3">
        {footer}
      </footer>
    )}
  </section>
);

export default ViewSection;
