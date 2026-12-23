/** Query-string or form fields as they arrive from a client: every name is optional, and an absent one is not
 *  distinguishable from an empty one — both mean "the client did not send this". One that is no text (a body may be
 *  JSON, a name repeated in a query a list) is not one either. */
export type OAuthParams = Record<string, string | undefined>;

export const field = (params: OAuthParams, name: string): string => {
  const sent: unknown = Object.hasOwn(params, name) ? params[name] : undefined;

  return typeof sent === 'string' ? sent : '';
};

export const optionalField = (params: OAuthParams, name: string): string | undefined =>
  field(params, name) || undefined;
