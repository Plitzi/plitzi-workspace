import clsx from 'clsx';
import { use, useId } from 'react';

import { CONSENT_DESCRIPTIONS, CONSENT_LABELS, isOptionalConsentCategory } from '@plitzi/sdk-shared/consent';
import { HIDDEN_CLASS } from '@plitzi/sdk-shared/style';

import withElement from '../../../../Element/hocs/withElement';
import useElement from '../../../../Element/hooks/useElement';
import RootElement from '../../../../Element/RootElement';
import CookieConsentContext from '../CookieConsentContext';

import type { ConsentCategory } from '@plitzi/sdk-shared/consent';
import type { ChangeEvent, RefObject } from 'react';

export type CookieConsentCategoryProps = {
  ref?: RefObject<HTMLElement | null>;
  className?: string;
  /** The category it asks about. `necessary` is shown ticked and cannot be unticked: it is not asked, only said. */
  category?: ConsentCategory;
  /** Its name; empty, the category's own (`Analytics`). */
  label?: string;
  /** What its cookies are for, in a line; empty, the platform's words for the category. */
  description?: string;
};

/**
 * One category of a cookie banner's settings: a box the visitor ticks, its name and what its cookies are for. A
 * category the banner does not ask about (`categories`) is not shown on the page — the builder shows it, faded, to say so.
 */
const CookieConsentCategory = ({
  ref,
  className = '',
  category = 'analytics',
  label = '',
  description = ''
}: CookieConsentCategoryProps) => {
  const banner = use(CookieConsentContext);
  const {
    definition: { styleSelectors }
  } = useElement();
  const describedBy = useId();
  const optional = isOptionalConsentCategory(category) ? category : undefined;
  const asked = optional === undefined || (banner?.offered.includes(optional) ?? false);
  const checked = optional === undefined || (banner?.picked.has(optional) ?? false);
  const editing = banner?.editing ?? false;

  const onChange =
    optional && banner && !editing
      ? (event: ChangeEvent<HTMLInputElement>) => {
          banner.pick(optional, event.target.checked);
        }
      : undefined;

  return (
    <RootElement
      ref={ref}
      tag="div"
      className={clsx('plitzi-component__cookie-consent-category', className, {
        [HIDDEN_CLASS]: !asked && !editing,
        'plitzi-component__cookie-consent-category--not-asked': !asked
      })}
      data-category={category}
    >
      {/* The box and its name on one line, what its cookies are for on the next: read so with no style at all. */}
      <label className={clsx('plitzi-component__cookie-consent-name', styleSelectors.name)}>
        <input
          type="checkbox"
          className={clsx('plitzi-component__cookie-consent-checkbox', styleSelectors.checkbox)}
          checked={checked}
          disabled={optional === undefined || editing}
          onChange={onChange}
          readOnly={onChange === undefined}
          aria-describedby={describedBy}
        />
        {label || CONSENT_LABELS[category]}
      </label>
      <div
        id={describedBy}
        className={clsx('plitzi-component__cookie-consent-description', styleSelectors.description)}
      >
        {description || CONSENT_DESCRIPTIONS[category]}
      </div>
    </RootElement>
  );
};

export default withElement(CookieConsentCategory);

export { CookieConsentCategory };
