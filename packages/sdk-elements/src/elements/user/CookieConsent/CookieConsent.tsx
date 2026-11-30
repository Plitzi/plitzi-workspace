import clsx from 'clsx';
import { useCallback, useMemo, useState } from 'react';

import { decideConsent, OPTIONAL_CONSENT_CATEGORIES } from '@plitzi/sdk-shared/consent';
import { useCommonStore, useCommonStoreSetter, useRenderSettings } from '@plitzi/sdk-shared/store';
import { HIDDEN_CLASS } from '@plitzi/sdk-shared/style';

import CookieConsentContext from './CookieConsentContext';
import declaration from './declaration';
import withElement from '../../../Element/hocs/withElement';
import RootElement from '../../../Element/RootElement';

import type { CookieConsentContextValue } from './CookieConsentContext';
import type { InteractionCallback } from '@plitzi/sdk-shared';
import type { ConsentAction } from '@plitzi/sdk-shared/consent';
import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';
import type { ReactNode, RefObject } from 'react';

export type CookieConsentProps = {
  ref?: RefObject<HTMLElement | null>;
  className?: string;
  children?: ReactNode;
  /**
   * The categories the site asks about, besides the necessary ones, which are never asked: only those it sets cookies
   * for — `preferences`, `analytics`, `marketing`. "Accept all" grants these and no other.
   */
  categories?: OptionalConsentCategory[];
  /** Its name for a screen reader, as the region it is. */
  label?: string;
};

/** The categories a list names that are ones a visitor may be asked about, in the platform's order. */
const offeredOf = (categories: unknown): OptionalConsentCategory[] =>
  OPTIONAL_CONSENT_CATEGORIES.filter(
    category => Array.isArray(categories) && categories.some(each => each === category)
  );

/**
 * The site's cookie banner: shown until the visitor decides, and kept out of the page once they did — what they decided
 * is `consent`, kept in a cookie the server reads too, so it is never drawn and then taken away. Its own elements say
 * everything; its buttons (`cookieConsentButton`) decide, its categories (`cookieConsentCategory`) are ticked in its
 * settings (`cookieConsentSettings`). The site's "Cookie settings" link brings it back with `reopenCookieConsent`.
 */
const CookieConsent = ({
  ref,
  className = '',
  children,
  categories = ['preferences', 'analytics', 'marketing'],
  label = 'Cookie consent'
}: CookieConsentProps) => {
  const { builder, previewMode } = useRenderSettings();
  const editing = builder && !previewMode;
  const [decision] = useCommonStore('runtime.consent');
  const setStore = useCommonStoreSetter();
  const offered = useMemo(() => offeredOf(categories), [categories]);
  const [reopened, setReopened] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<OptionalConsentCategory>>(() => new Set(decision?.granted));

  const decide = useCallback(
    (choice: 'all' | 'necessary' | 'custom') => {
      setStore('runtime.consent', decideConsent(choice, offered, picked));
      setReopened(false);
      setSettingsOpen(false);
    },
    [offered, picked, setStore]
  );

  const act = useCallback(
    (action: ConsentAction) => {
      if (action === 'settings') {
        setSettingsOpen(open => !open);
      } else {
        decide(action === 'acceptAll' ? 'all' : action === 'rejectOptional' ? 'necessary' : 'custom');
      }
    },
    [decide]
  );

  const pick = useCallback((category: OptionalConsentCategory, on: boolean) => {
    setPicked(current => {
      const next = new Set(current);
      if (on) {
        next.add(category);
      } else {
        next.delete(category);
      }

      return next;
    });
  }, []);

  const reopen = useCallback(() => {
    setPicked(new Set(decision?.granted));
    setSettingsOpen(true);
    setReopened(true);
  }, [decision]);

  const interactionCallbacks = useMemo<Record<string, InteractionCallback>>(
    () => ({
      acceptAllCookies: { ...declaration.callbacks.acceptAllCookies, callback: () => decide('all') },
      rejectOptionalCookies: { ...declaration.callbacks.rejectOptionalCookies, callback: () => decide('necessary') },
      reopenCookieConsent: { ...declaration.callbacks.reopenCookieConsent, callback: reopen }
    }),
    [decide, reopen]
  );

  const context = useMemo<CookieConsentContextValue>(
    () => ({ offered, picked, pick, settingsOpen: editing || settingsOpen, act, editing }),
    [offered, picked, pick, settingsOpen, act, editing]
  );

  // Asked until the visitor decides, and again only when they come back to change it. Never taken out of the page —
  // its "Cookie settings" step must find it — only emptied.
  const shown = editing || reopened || decision === undefined;

  return (
    <RootElement
      ref={ref}
      tag="section"
      className={clsx('plitzi-component__cookie-consent', className, { [HIDDEN_CLASS]: !shown })}
      aria-label={label || undefined}
      interactionCallbacks={interactionCallbacks}
    >
      {shown && <CookieConsentContext value={context}>{children}</CookieConsentContext>}
    </RootElement>
  );
};

export default withElement(CookieConsent);

export { CookieConsent };
