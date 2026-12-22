import { parseDate, formatDate, formatDateUTC, formatFromNow } from '../../dates';
import { filterEnvOf } from '../../helpers/twigWrapper';

import type { SupportedLocale } from '../../dates';
import type { DataSourceUtility, DataSourceUtilityParamsValue, Element } from '../../types';

const callback = (
  source: unknown,
  { format = 'dd/MM/yyyy', asAge = false, isUnix = true, isUtc = false, locale = 'en' }: DataSourceUtilityParamsValue,
  _element: Partial<Element>,
  dataSources: Record<string, unknown> = {}
) => {
  if (typeof source !== 'string' && typeof source !== 'number') {
    return source;
  }

  try {
    // Normalize date input using your helper
    const date = parseDate(isUnix ? Number(source) : source);

    if (isNaN(date.getTime())) {
      return source;
    }

    // ---- AGE MODE (e.g. “5 minutes ago”) ----
    if (asAge) {
      // Told by the page's clock (`tellsAge`), so the server and the browser say the same. The clock is the start of its
      // minute: what happened within it has just happened, and is not to come.
      const { now, grain } = filterEnvOf(dataSources);
      const ahead = date.getTime() - now;

      return formatFromNow(
        date,
        locale as SupportedLocale,
        { addSuffix: true },
        ahead > 0 && ahead < grain ? date : now
      );
    }

    // ---- UTC FORMATTING MODE ----
    if (isUtc) {
      return formatDateUTC(date, format as string, locale as SupportedLocale);
    }

    // ---- LOCAL FORMATTING MODE ----
    return formatDate(date, format as string, locale as SupportedLocale);
  } catch {
    return source;
  }
};

const dateConverter: DataSourceUtility = {
  action: 'dateConverter',
  title: 'Date Converter',
  type: 'utility',
  params: {
    format: { defaultValue: 'dd/MM/yyyy', type: 'text' },
    asAge: { defaultValue: false, type: 'checkbox' },
    isUnix: { defaultValue: true, type: 'checkbox' },
    isUtc: { defaultValue: false, type: 'checkbox' },
    locale: {
      defaultValue: 'en',
      type: 'select',
      options: [
        { label: 'en', value: 'en' },
        { label: 'es', value: 'es' },
        { label: 'pt', value: 'pt' }
      ]
    }
  },
  preview: { format: '', asAge: '', isUnix: '', isUtc: '', locale: '' },
  callback
};

export default dateConverter;
