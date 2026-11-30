import BaseCookieConsent from './CookieConsent';
import CookieConsentButton from './CookieConsentButton';
import CookieConsentCategory from './CookieConsentCategory';
import CookieConsentSettings from './CookieConsentSettings';
import declaration from './declaration';

// Its parts are React components, so they are attached here rather than in the data-only declaration.
const CookieConsent = Object.assign(BaseCookieConsent, {
  ...declaration,
  plugins: {
    cookieConsentButton: CookieConsentButton,
    cookieConsentSettings: CookieConsentSettings,
    cookieConsentCategory: CookieConsentCategory
  }
});

export default CookieConsent;
