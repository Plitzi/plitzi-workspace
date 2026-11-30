import clsx from 'clsx';
import { use } from 'react';

import ElementWords from '../../../../Element/ElementWords';
import withElement from '../../../../Element/hocs/withElement';
import RootElement from '../../../../Element/RootElement';
import CookieConsentContext from '../CookieConsentContext';

import type { ConsentAction } from '@plitzi/sdk-shared/consent';
import type { ReactNode, RefObject } from 'react';

export type CookieConsentButtonProps = {
  ref?: RefObject<HTMLElement | null>;
  className?: string;
  children?: ReactNode;
  /**
   * What pressing it decides: `acceptAll` grants every category the banner asks about, `rejectOptional` only what is
   * necessary, `save` the categories ticked in its settings, and `settings` shows or hides those categories.
   */
  action?: ConsentAction;
  /** Its words. */
  content?: string;
};

/** One of a cookie banner's answers: a button that decides, or that shows the categories to decide one by one. */
const CookieConsentButton = ({
  ref,
  className = '',
  children,
  action = 'acceptAll',
  content = ''
}: CookieConsentButtonProps) => {
  const banner = use(CookieConsentContext);
  // Edited in the builder, pressing it selects it: nothing is decided for the author.
  const onClick = banner && !banner.editing ? () => banner.act(action) : undefined;

  return (
    <RootElement
      ref={ref}
      tag="button"
      type="button"
      className={clsx('plitzi-component__cookie-consent-button', className)}
      data-action={action}
      aria-expanded={action === 'settings' && banner ? banner.settingsOpen : undefined}
      onClick={onClick}
    >
      <ElementWords content={content}>{children}</ElementWords>
    </RootElement>
  );
};

export default withElement(CookieConsentButton);

export { CookieConsentButton };
