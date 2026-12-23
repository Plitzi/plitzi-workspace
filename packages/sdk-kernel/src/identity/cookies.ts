/**
 * The cookies of a `Cookie` header, by name — the one reading of what a browser sends, whichever part of the server
 * asks. A value that does not decode is left out, as if it had not been sent: any script on a site writes cookies, and
 * one written with a bare `%` (`promo=50%`) ended every request of that visitor in a 500 until it expired. Sent twice,
 * the first is the one: the browser writes the more specific path before.
 */
export const cookiesOf = (header: string | undefined): Record<string, string> => {
  const cookies: Record<string, string> = {};
  for (const part of (header ?? '').split(';')) {
    const separator = part.indexOf('=');
    const name = part.slice(0, separator).trim();
    if (separator === -1 || Object.hasOwn(cookies, name)) {
      continue;
    }

    try {
      cookies[name] = decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      // Not one of ours: what this server writes is always encoded.
    }
  }

  return cookies;
};

export const cookieOf = (header: string | undefined, name: string): string | undefined => {
  const cookies = cookiesOf(header);

  return Object.hasOwn(cookies, name) ? cookies[name] : undefined;
};
