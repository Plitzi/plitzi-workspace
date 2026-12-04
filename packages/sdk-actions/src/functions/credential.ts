/**
 * Where a function's request carries one of the space's secrets: only in what `credential` names — its headers, query
 * parameters and form fields, each `{{ <key> }}` one of its values. The rest of a request is the code's text, a visitor's text in
 * it, and never a template.
 */

/** A credential's value where a template of `credential` names it: `{{ apiKey }}`, nothing else of a template. */
const CREDENTIAL_TOKEN = /\{\{\s*([^{}\s]+)\s*\}\}/g;

/** The credential named the way it was before `{ name, headers, query }`, said as it is written now. */
export const oldCredentialMessage = (name: string, headers: Record<string, string> = {}): string => {
  const placed = Object.entries(headers)
    .filter(([, value]) => value.includes('{{'))
    .map(([header, value]) => `${header}: '${value.replace(/\{\{\s*credential\.([^{}\s]+)\s*\}\}/g, '{{ $1 }}')}'`);
  const example = `credential: { name: '${name}', headers: { ${placed.length > 0 ? placed.join(', ') : "authorization: 'Bearer {{ apiKey }}'"} } }`;

  return (
    `A credential is named with where its values go — \`${example}\` — never as a name alone, with ` +
    '`{{ credential.<key> }}` in the request: the URL, the headers and the body are sent as the code wrote them.'
  );
};

/** A template of `credential` with its values written in — refused, naming what it holds, for a key it does not. */
export const withValues = (template: string, name: string, values: Record<string, string>): string =>
  template.replace(CREDENTIAL_TOKEN, (_token, key: string) => {
    if (!Object.hasOwn(values, key)) {
      throw new Error(
        `Credential "${name}" holds no "${key}" (it holds ${Object.keys(values).join(', ') || 'nothing'})`
      );
    }

    return values[key];
  });

const FORM = 'application/x-www-form-urlencoded';

/**
 * A form body with a credential's fields added, each encoded as a form field is — beside the fields the code sent,
 * which are read as they are and never as a template. Refused on a body that says it is not a form, and for a field
 * the code already sent.
 */
export const withFormFields = (
  body: string | undefined,
  headers: Record<string, string>,
  fields: Record<string, string>,
  name: string,
  values: Record<string, string>
): string => {
  const typeHeader = Object.keys(headers).find(header => header.toLowerCase() === 'content-type');
  const type = typeHeader ? headers[typeHeader].split(';')[0].trim().toLowerCase() : undefined;
  if (type !== undefined && type !== FORM) {
    throw new Error(`Credential "${name}" writes form fields, into a body sent as ${FORM} — this request says ${type}`);
  }

  if (!typeHeader) {
    headers['content-type'] = FORM;
  }

  const sent = new URLSearchParams(body ?? '');
  const added = new URLSearchParams();
  for (const [field, template] of Object.entries(fields)) {
    if (sent.has(field)) {
      throw new Error(`The form field "${field}" is in the body and in credential "${name}": keep one`);
    }

    added.append(field, withValues(template, name, values));
  }

  // Added to the code's text, never re-encoded: what the code sent goes out byte for byte.
  return body ? `${body}&${added.toString()}` : added.toString();
};
