import clsx from 'clsx';
import { use } from 'react';

import { HIDDEN_CLASS } from '@plitzi/sdk-shared/style';

import withElement from '../../../../Element/hocs/withElement';
import RootElement from '../../../../Element/RootElement';
import CookieConsentContext from '../CookieConsentContext';

import type { ReactNode, RefObject } from 'react';

export type CookieConsentSettingsProps = {
  ref?: RefObject<HTMLElement | null>;
  className?: string;
  children?: ReactNode;
};

/**
 * A cookie banner's categories, decided one by one: shown when its `settings` button is pressed and when the visitor
 * comes back to change their choice, hidden otherwise. In the builder, always, to be edited.
 */
const CookieConsentSettings = ({ ref, className = '', children }: CookieConsentSettingsProps) => {
  const banner = use(CookieConsentContext);
  const open = banner?.settingsOpen ?? false;

  return (
    <RootElement
      ref={ref}
      tag="div"
      className={clsx('plitzi-component__cookie-consent-settings', className, { [HIDDEN_CLASS]: !open })}
      role="group"
      aria-label="Cookie categories"
    >
      {open && children}
    </RootElement>
  );
};

export default withElement(CookieConsentSettings);

export { CookieConsentSettings };
