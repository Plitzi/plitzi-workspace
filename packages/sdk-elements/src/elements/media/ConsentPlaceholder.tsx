import clsx from 'clsx';
import { useCallback } from 'react';

import { CONSENT_LABELS, consentGranted, grantConsent } from '@plitzi/sdk-shared/consent';
import { useCommonStore, useCommonStoreSetter } from '@plitzi/sdk-shared/store';

import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';

/**
 * Whether what an element loads from another site may be loaded: always when it needs no consent (`category` empty),
 * and otherwise once the visitor granted its category — from the site's cookie banner, or from the element's own
 * placeholder (`grant`).
 */
export const useConsentGate = (category: OptionalConsentCategory | '' | undefined) => {
  const [decision] = useCommonStore('runtime.consent');
  const setStore = useCommonStoreSetter();
  const allowed = !category || consentGranted(decision, category);

  const grant = useCallback(() => {
    if (category) {
      setStore('runtime.consent', grantConsent(decision, category));
    }
  }, [category, decision, setStore]);

  return { allowed, grant };
};

export type ConsentPlaceholderProps = {
  category: OptionalConsentCategory;
  /** What it says in the place of what is not loaded; empty, the platform's words for the category. */
  message?: string;
  /** Its button's words. */
  action?: string;
  /** The element's `consent` slot. */
  className?: string;
  onGrant: () => void;
};

/**
 * What stands in the place of a frame or a video that sets cookies the visitor has not allowed: what it is waiting for,
 * and a button that allows that category and loads it.
 */
export const ConsentPlaceholder = ({
  category,
  message = '',
  action = '',
  className,
  onGrant
}: ConsentPlaceholderProps) => (
  <div className={clsx('plitzi-component__consent-placeholder', className)} data-consent={category}>
    <span>
      {message ||
        `This content sets ${CONSENT_LABELS[category].toLowerCase()} cookies, which you have not allowed on this site.`}
    </span>
    <button type="button" onClick={onGrant}>
      {action || 'Allow and show'}
    </button>
  </div>
);
