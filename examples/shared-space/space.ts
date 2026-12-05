import { authorSpace, container, element, fontAwesome, heading, image, link, paragraph } from '@plitzi/sdk-authoring';

import type { AuthoredSpace, ElementSpec, SpaceSpec } from '@plitzi/sdk-authoring';
import type { ElementRuntime } from '@plitzi/sdk-shared';

/**
 * The sample space every example renders, declared.
 *
 * It used to be 35 KB of exported JSON, which is fine for a machine and useless to a reader: an example that says
 * "this is your space" and then hands over an unreadable blob teaches nothing about what a space IS. This is the
 * same page — every element, every rule, the same variables — written as what a person decides, with the ids,
 * the class names and the breakpoint maps derived.
 *
 * Examples build on it by spreading the spec and replacing its pages, so each one shows its own wiring and
 * inherits the palette rather than restating it.
 */

/**
 * The three elements the examples' own servers feed. Not built-ins: each example ships the components.
 *
 * Named, because a server has to be able to find them. RSC data is keyed by element ID — the opaque one — and an
 * authored space derives those, so an example looks its own elements up by the name it gave them
 * (`elementIdOf(schema, 'rsc-server')`) instead of hard-coding a hash.
 *
 * The `runtime` is the whole subject of what they demonstrate, so it is declared and not defaulted: `server`
 * renders on the server and is never mounted in the browser, `client` is skipped during SSR entirely, and `shared`
 * does both. Left out, every one of them is `shared` — three elements that look identical and prove nothing.
 */
const rscElement = (
  type: 'serverInfo' | 'clientInfo' | 'sharedInfo',
  id: string,
  runtime: ElementRuntime
): ElementSpec => element(type, { id, runtime });

const card = (title: string, body: string, href = '#'): ElementSpec =>
  link({
    href,
    class: 'buttonLink',
    children: [
      container({
        class: 'titleContainer',
        children: [
          heading({ content: title, subType: 'h1', variant: 'title' }),
          fontAwesome({ icon: 'fas fa-arrow-right', size: 'fa-2x', class: 'titleIcon' })
        ]
      }),
      paragraph({ content: body })
    ]
  });

export const sampleSpace: SpaceSpec = {
  name: 'Plitzi Example',
  permanentUrl: 'plitzi-example',
  /** What a browser tab and a shared link call the site, and the language its pages say they are in. */
  settings: { siteName: 'Plitzi Example', language: 'en' },

  /** Both halves of every colour, so a page reads in either scheme instead of only in the one it was written in. */
  variables: {
    color: {
      foreground: { light: '#17171c', dark: '#fafafa', default: '#17171c' },
      'grid-big': { light: '#00000010', dark: '#ffffff10', default: '#00000010' },
      'grid-small': { light: '#0000000A', dark: '#ffffff0A', default: '#0000000A' },
      'background-outer': { light: '#dce6ff', dark: '#000000', default: '#dce6ff' },
      'background-inner': { light: '#ffffff', dark: '#080866', default: '#ffffff' }
    }
  },

  /** What every element of a type looks like before any class applies. */
  elements: {
    heading: {
      base: { color: 'var(--foreground)' },
      variants: { lg: { 'font-size': '50px' }, title: { 'margin-top': '0px', 'margin-bottom': '0px' } }
    },
    text: { base: { color: 'var(--foreground)' } },
    paragraph: { base: { color: 'var(--foreground)' } },
    fontAwesome: { base: { color: 'var(--foreground)' } }
  },

  classes: {
    page: {
      desktop: {
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        'justify-content': 'space-between',
        padding: '100px',
        position: 'relative',
        // The width it is GIVEN, not the window's: embedded beside a host's sidebar, 100vw overflowed it by the sidebar.
        'min-width': '100%',
        'min-height': '100vh',
        'background-image':
          'radial-gradient(circle at 50% 50%, var(--background-inner) -30%, var(--background-outer) 100%)',
        'background-size': 'auto',
        'background-position': '0% 0%',
        'background-repeat': 'no-repeat',
        'background-attachment': 'scroll',
        'background-clip': 'border-box'
      },
      tablet: { 'justify-content': 'flex-start', padding: '60px' },
      mobile: { 'justify-content': 'flex-start', padding: '32px 24px' }
    },

    /** The grid behind everything: two sizes of line, painted with the theme's own colours. */
    backdrop: {
      desktop: {
        inset: '0%',
        position: 'fixed',
        'background-image':
          'linear-gradient(0deg, var(--grid-big) 1px, transparent 1px), linear-gradient(90deg, var(--grid-big) 1px, transparent 1px), linear-gradient(0deg, var(--grid-small) 1px, transparent 1px), linear-gradient(90deg, var(--grid-small) 1px, transparent 1px)',
        'background-size': '100px 100px, 100px 100px, 10px 10px, 10px 10px',
        'background-position': '0% 0%, 0% 0%, 0% 0%, 0% 0%',
        'background-repeat': 'repeat, repeat, repeat, repeat',
        'background-attachment': 'scroll, scroll, scroll, scroll',
        'background-clip': 'border-box, border-box, border-box, border-box',
        'pointer-events': 'none'
      }
    },

    logoFrame: {
      desktop: { width: '75%', height: '75vh', position: 'absolute' },
      mobile: { width: '90%', height: '40vh' }
    },
    logo: { desktop: { width: '100%', height: '100%', opacity: '0.45' } },
    headline: { desktop: { 'z-index': '1', color: 'white', 'margin-bottom': '40px' } },
    rscSection: { desktop: { 'z-index': '1' } },

    cards: {
      desktop: { display: 'flex', 'align-items': 'center', gap: '40px', 'z-index': '1' },
      tablet: {
        'flex-direction': 'column',
        'min-height': 'auto',
        'min-width': 'auto',
        'flex-grow': '1',
        'flex-shrink': '1',
        'flex-basis': '0%',
        'align-items': 'flex-start'
      },
      // Tablet and mobile are separate ranges: without the flex rules a phone gets the desktop's back.
      mobile: {
        'flex-direction': 'column',
        'min-height': 'auto',
        'min-width': 'auto',
        'flex-grow': '1',
        'flex-shrink': '1',
        'flex-basis': '0%',
        'align-items': 'stretch',
        gap: '24px'
      }
    },
    buttonLink: { desktop: { color: 'white', flex: '1 1 0px' } },
    titleContainer: { desktop: { display: 'flex', 'align-items': 'center' } },
    /** The arrow slides while the card it sits in is hovered: the icon's own rule, under its ancestor's state. */
    titleIcon: {
      css: {
        desktop: {
          'margin-left': '10px',
          'transition-property': 'transform',
          'transition-timing-function': 'cubic-bezier(0.4, 0, 0.2, 1)',
          'transition-duration': '150ms'
        }
      },
      ancestors: { buttonLink: { states: { hover: { transform: 'translateX(10px)' } } } }
    }
  },

  /** The server resolves this space's `runtime: 'server'` elements — without it they render from mock data. */
  rsc: { enabled: true },

  pages: [
    {
      name: 'Home',
      // Named for the same reason the RSC elements are: something outside this file addresses them. The e2e suite
      // drafts an edit onto the heading and the MCP takes a `pageRef`/`ref`, and both are names an author wrote —
      // a derived ref is positional, and the document id is a hash nothing should ever be written against.
      id: 'home',
      slug: '',
      body: [
        // The page's content is its `main`, and the page's look is the main's: a landmark a screen reader jumps to.
        container({
          subType: 'main',
          class: 'page',
          children: [
            container({ class: 'backdrop' }),
            container({
              class: 'logoFrame',
              children: [
                image({
                  id: 'logo',
                  src: 'https://cdn.plitzi.com/resources/img/favicon.svg',
                  alt: 'Plitzi',
                  class: 'logo'
                })
              ]
            }),
            container({
              class: 'headline',
              children: [heading({ id: 'mainHeading', content: 'Welcome To Plitzi', subType: 'h1', variant: 'lg' })]
            }),
            // Named, because it is what a deployment WITHOUT the three components renders empty: a suite checking the
            // page there sets the section aside by this name rather than by a number that moves when a section is
            // added.
            container({
              id: 'rsc-section',
              class: 'rscSection',
              children: [
                rscElement('serverInfo', 'rsc-server', 'server'),
                rscElement('clientInfo', 'rsc-client', 'client'),
                rscElement('sharedInfo', 'rsc-shared', 'shared')
              ]
            }),
            container({
              class: 'cards',
              children: [
                card('Docs', 'Find in-depth information about Plitzi features and API.'),
                card('Learn', 'Learn about Plitzi in an interactive course with quizzes!'),
                card('Templates', 'Explore the Plitzi playground'),
                card('Deploy', 'Instantly deploy your Plitzi Space')
              ]
            })
          ]
        })
      ]
    },
    // The page of every address no other page answers, sent with status 404.
    {
      name: 'Not found',
      id: 'not-found',
      type: 'notFound',
      body: [
        // The page's content is its `main`, and the page's look is the main's: a landmark a screen reader jumps to.
        container({
          subType: 'main',
          class: 'page',
          children: [
            container({ class: 'backdrop' }),
            container({
              class: 'headline',
              children: [heading({ id: 'not-found-title', content: 'Page not found', subType: 'h1', variant: 'lg' })]
            }),
            container({
              class: 'cards',
              children: [card('Home', 'There is nothing at this address — the welcome page is.', '/')]
            })
          ]
        })
      ]
    }
  ]
};

/** The space as the two documents every Plitzi renderer consumes, plus whatever the validator had to say. */
/** The element types the examples register themselves — named, so authoring does not take them for typos. */
export const pluginTypes = ['serverInfo', 'clientInfo', 'sharedInfo'];

export const offlineData = (): AuthoredSpace => authorSpace(sampleSpace, { pluginTypes });
