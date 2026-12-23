import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { use, useEffect, useEffectEvent } from 'react';

import { ViewNavContext } from '@pmodules/App/components/ViewNav';

import type { ReactNode } from 'react';

export type ViewPageProps = {
  /** Where "Back" goes, and the view's own entry in its menu — a form inside a view: the list it was opened from. */
  onBack?: () => void;
  backLabel?: string;
  /** The thing being edited. A list needs none: the tab above already names it. */
  title?: ReactNode;
  /** What this view is for, in a sentence. */
  description?: ReactNode;
  /** The view's own commands — its primary action last, at the right edge. */
  actions?: ReactNode;
  /** Scroll inside the page, or leave it to a child that pins its own footer. */
  scroll?: boolean;
  /** A page of settings, read down one column: narrower than a list or an editor, which take the width. */
  narrow?: boolean;
  className?: string;
  children?: ReactNode;
};

/**
 * One page of a view that replaces the canvas — Server, Settings: the same column, the same header, the same rhythm,
 * whichever subject is open, so moving between tabs moves nothing but the content.
 */
const ViewPage = ({
  onBack,
  backLabel = 'Back',
  title,
  description,
  actions,
  scroll = true,
  narrow = false,
  className,
  children
}: ViewPageProps) => {
  const { onOpenAgain } = use(ViewNavContext);
  const goBack = useEffectEvent(() => onBack?.());
  const hasBack = onBack !== undefined;
  useEffect(() => (hasBack ? onOpenAgain(() => goBack()) : undefined), [hasBack, onOpenAgain]);

  const hasHeader = [onBack, title, description, actions].some(Boolean);

  return (
    <div className={clsx('flex min-h-0 grow basis-0 flex-col', { 'overflow-y-auto': scroll })}>
      <div
        className={clsx(
          'mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 pt-8 pb-12 2xl:max-w-7xl',
          // Every page of a menu starts at one left edge: a narrow one centred on its own moved the title from one entry
          // to the next.
          { 'min-h-0 grow': !scroll, '*:w-full *:max-w-3xl': narrow },
          className
        )}
      >
        {hasHeader && (
          <header className="flex flex-col gap-3">
            {onBack && (
              <Button
                size="xs"
                intent="secondary"
                border="none"
                className="text-ui-fg-subtle -ml-2 self-start"
                iconPlacement="before"
                onClick={onBack}
              >
                <Button.Icon icon="fa-solid fa-arrow-left" />
                {backLabel}
              </Button>
            )}
            <div className="flex items-start justify-between gap-6">
              <div className="flex min-w-0 flex-col gap-1">
                {title && <h2 className="text-ui-fg truncate text-xl font-semibold tracking-tight">{title}</h2>}
                {description && <p className="text-ui-fg-muted max-w-2xl text-sm leading-relaxed">{description}</p>}
              </div>
              {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
            </div>
          </header>
        )}
        {children}
      </div>
    </div>
  );
};

export default ViewPage;
