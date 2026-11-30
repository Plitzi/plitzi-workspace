# State that outlives a reload

`render(…, { state })` seeds `runtime.state` when the page starts — the way a host hands a space what it already knows.
`settings: { keepState: true, stateStorage: 'localStorage' }` keeps `runtime.state` across reloads, filed under
whoever is signed in (a guest's state is the browser's; another account never sees it). Keep only what a person would
expect back — favourites, a chosen theme. Everything else goes in `transientState`, which is never written and never
brought back:

```ts
settings: { keepState: true, transientState: ['filter', 'tourStep', 'panelOpen'] }
```

When few keys are kept and many are not — a dismissed notice, and the page's every other key fresh — name the ones
kept instead, with `keptState`: only those are written and brought back. One of the two, never both (`authorSpace`
refuses it), and a `paintedState` key is one of the kept:

```ts
settings: { keepState: true, keptState: ['dismissedShow'] }
```

Do not reset kept state from `onPageLoad` instead: what was kept is restored late — after hydration, once auth knows
who this is — and lands in the middle of that flow, so half of it is undone. A filter restored on the next visit is a
page that looks broken. Keeping state is the SPACE's setting; a page does not take `keepState`.

That lateness shows. Kept state is restored after the server's first paint, so anything kept that changes what is
DRAWN — the tool a toolbar shows as last picked, a name in an avatar, a panel left off — is drawn with its default and
then swapped. List those keys in `paintedState`: they are kept in a cookie too, the server renders with them, and the
page starts from the same values.

```ts
settings: { keepState: true, paintedState: ['shapesPick', 'name', 'color'], transientState: ['panelOpen'] }
```

Only what the first paint shows, and small values: the cookie travels with every request and holds a few kilobytes
(over that, the page falls back to the defaults and the dev tools say so). Never a secret — a key, a token — and never
a key that is also in `transientState` (`authorSpace` refuses it).

Filed under whoever is signed in, what was kept goes when somebody else signs in — the guest's, too, when they sign
in. A choice made of the BROWSER rather than of the person — a notice dismissed on this device — is then asked again on
every change of account. List those keys in `browserState`: kept in an entry of their own that signing in, out or as
somebody else does not take away, and restored without waiting for auth. A key of the browser's is a kept one
(`authorSpace` refuses one that is transient or not in `keptState`), and may be painted too:

```ts
settings: { keepState: true, paintedState: ['noticeDismissed'], browserState: ['noticeDismissed'] }
```

Never something that belongs to an account — a workspace, a name: the next person on the browser would be handed it.

The cookie consent is none of this: `cookieConsent()` asks it and keeps the answer itself — the browser's, drawn by the
server — and a page reads it as `consent` (`{{ consent.marketing }}`). An `embed({ consent: 'marketing' })` waits for it.

## What the space's people set: settings

What the space's people change from its own pages — a support address, a number of days, a threshold — is a setting,
never a constant in its code nor a variable: a server action reads them with
`{ task: 'settings.get', params: { defaults: '{"supportEmail": "support@example.com"}' } }` (`kept.values.supportEmail`;
the default is where it starts) and an admin page's action writes them with `settings.set` — `values`, the same `defaults`, and
`rules` (`email`, `whole` from `least` to `most`): none is written unless all hold; empty or its default, back to it. Every run
reads them, a tenant's included, so never a secret.
