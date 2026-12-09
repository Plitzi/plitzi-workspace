/**
 * `init` for a call to the page's server endpoints — `/_rsc`, an action, a provider's write, a route, a channel — with
 * what names the space there (`serverCredential`), when the page renders it itself with its key on another origin:
 * that host's own space is another, and the key is what chooses this one. The visitor's cookies go as they did.
 */
export const withServerCredential = (credential: string | undefined, init: RequestInit = {}): RequestInit => {
  if (!credential) {
    return init;
  }

  // A plain record, as every caller that adds a header of its own after this spreads it (`csrfFetch`).
  const headers: Record<string, string> = Object.fromEntries(new Headers(init.headers).entries());
  headers.authorization = `Bearer ${credential}`;

  return { ...init, headers };
};
