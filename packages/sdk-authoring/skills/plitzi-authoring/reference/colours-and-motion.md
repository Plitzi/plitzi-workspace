# Colours, themes and motion

## Animations

- **Keyframes go in the space's `keyframes`** (`keyframes: { marquee: { to: { transform: 'translateX(-50%)' } } }`)
  and the class names them: `animation: 'marquee 30s linear infinite'`. A name no keyframes declare is warned
  (`animation-name-unknown`).
- **An element hidden by `visible` is `display: none`**, so an animation in its class runs again every time it is
  shown — the way to animate a slide in (see recipes/every-few-seconds.ts).
- **Pause on hover** from the element around it: `ancestors: { [band.name]: { states: { hover:
  { 'animation-play-state': 'paused' } } } }`.
- **A stagger** — rows arriving one after another — is `animation-delay` per `:nth-child` in `customCss`, against the
  row's class.
- Keep motion for meaning. Whoever asks their machine for less motion gets it without a word from you: the SDK cuts
  every animation and transition to an instant for them. Write a `prefers-reduced-motion` rule only for what that does
  not cover — a hover that moves a card (`transform: none`), a decoration better not shown at all.
- **A `video` with `autoPlay`** stays on its `poster`, with its controls, for that visitor, and `onVideoEnd` runs at
  once — a flow chained to it goes on. `reducedMotion: 'play'` starts it anyway: only for a video that is the content
  itself (a demo), never a backdrop or an intro.

## Motion — good practices

Only `opacity` and `transform` (`translate`, `scale`, `rotate`) animate off the main thread: they stay smooth while
the page hydrates and on a slow phone. Everything else repaints, or lays the page out again, on every frame.

- **A preset first:** `motion: { enter: 'fade-up', on: 'view' }` on any element, `stagger: 60` for children one by one,
  `easing: 'ease-in-out'` and `distance: 20` (px) for a reference's own curve and travel — not keyframes of your own —,
  `loop: 'float'` — played by the SDK, cheap and stilled for reduced motion by construction (`npx plitzi explain motion` lists them; `MOTION_ENTERS` and `MOTION_LOOPS` in code).
  `on: 'view'` plays once, the first time the element comes into view, and it stays; `on: 'scroll'` follows the scroll
  both ways — it goes back out as the reader scrolls up past it — so keep it for an effect that is about the scroll.

- **Slide, grow, fade** with `transform` and `opacity` — never `left`, `top`, `width`, `height` or `margin`. Something
  that travels across a box is `transform: translate(%)` on an element as large as the box.
- **No animated blur:** no `filter: blur()` in an entrance or a loop, no `backdrop-filter` over moving content. A soft
  shape is a `radial-gradient` fading to transparent.
- **Fake the expensive ones:** a growing shadow is a second shadow on a pseudo-element whose `opacity` changes; a
  pulsing glow is a static gradient whose `opacity` or `scale` changes.
- **Main-thread decoration waits for hydration:** a sweep on a custom property, a `background-position` seam — start
  it paused, run it once the SDK's root says `data-hydrated`:
  `'.glow { animation: glow 8s linear infinite paused; } [data-hydrated] .glow { animation-play-state: running; }'`.
  That is for loops. An entrance of your own that plays once — `transform`/`opacity` only — plays from the first paint
  with `backwards`, as the presets do: gated on `[data-hydrated]` it jumps when the page goes live. The builder's canvas
  is hydrated in preview and Play only: while it is edited, such loops stand still there on purpose.
- **Entrances:** `opacity` + a small `translateY`, under ~600ms, staggered by tens of ms.
- **One ambient loop per screen**, slow — not one per card. `infinite` runs on every visitor's battery for as long
  as the page is open.
- **Name what transitions:** `transition: 'transform 200ms, opacity 200ms'`, never `all` (a hover that changes
  `padding` becomes a layout animation).
- **`will-change`** only on the few elements about to move, never on every item of a list.

**Between pages:** `settings.viewTransitions: true` draws each move as one view becoming the next — the pages cross-fade,
and an element named the same on both (`viewTransitionName: 'product-photo'` in its class) moves from where it was to
where it lands; give that name to one element per page. None where the browser has none or motion is reduced.

`authorSpace` suggests `heavy-animation` for keyframes a class or `customCss` runs off the compositor, naming each
property and the way out. Run on purpose (an original's one entrance), it is quieted on each element wearing the class
(`quiet: ['heavy-animation']`); one `customCss` runs names no element.

## Colours and themes

Every colour is a **variable** with both values, and elements say `var(--name)`:

```ts
variables: {
  color: {
    foreground: { light: '#0c0c14', dark: '#ededf3', default: '#0c0c14' },
    card: { light: '#ffffff', dark: '#101019', default: '#ffffff' },
    primary: { light: '#5b3df5', dark: '#6e52f7', default: '#5b3df5' }
  }
}
```

- **Every value is text, or text per scheme.** A colour is always `{ default, light?, dark? }` — a bare `'#3e6a39'` is
  warned `color-variable-not-object` and fixed as its default. `spacing`, `shadow` and `custom` take one value
  (`'8px'`, never `8`) or one per scheme (a shadow deeper in the dark: `{ default, dark }`). The categories are
  `color`, `spacing`, `shadow` and `custom`, and a name is a custom property's without its `--` (`brand-ink`, `2xl`): anything
  else is refused — `style-variable-category`, `style-variable-name`, `style-variable-value` — since the page would never
  read it. A space variable (`schema.variables`) holds what its type does: `number` a number, `switch`/`checkbox` a
  boolean, the rest text, its sub-values too (`VARIABLE_VALUE_TYPE`).
- **`tokens(variables)`** names them for a rule: declare the variables once (`satisfies SpaceSpec['variables']`), hand
  the same object to the space, and `const t = tokens(variables)` gives `t.primary === 'var(--primary)'` — a name the
  space does not declare is a type error. A `var(--x)` written by hand that nothing declares is warned
  `unknown-variable`; one that may be missing on purpose takes a fallback, `var(--x, 8px)`. The other way round, a token
  nothing reads is suggested `unused-token`, and a class painted from the palette that types one of its colours out
  `literal-colour` — see [efficiency](efficiency.md#what-it-declares-and-never-uses).
- Choose each value against its own background: a colour picked on white is not the same colour on near-black.
- Fixed colours are only for surfaces that are fixed in both themes (a brand panel that is always dark) — and then
  the text on them is fixed too. Theme-following text on a fixed background is the bug.
- A tint of a token is `color-mix(in srgb, var(--primary) 12%, transparent)`, which follows the theme for free.
- `themeToggle()` is the switch; `theme.resolved` (`light`/`dark`) is a global source for anything else that needs it.
