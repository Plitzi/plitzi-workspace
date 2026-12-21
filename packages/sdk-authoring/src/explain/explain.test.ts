import { describe, expect, it } from 'vitest';

import { BUILDER_SIGNATURES } from './builders';
import {
  BUILDER_NAMES,
  EXPLAIN_KINDS,
  GLOBAL_CALLBACK_BUILDERS,
  explain,
  explainKindOf,
  explainList,
  explainSearch,
  explanationText
} from './explain';
import { AUTHORING_HELPERS } from './helpers';
import * as authoring from '../index';

describe('explain', () => {
  it('says what an element takes, fires and answers, and how it is written', () => {
    const [container] = explain('container');

    expect(container).toMatchObject({ kind: 'element', factory: 'container({ … })', holdsChildren: true });
    const subType =
      container.kind === 'element' ? container.attributes.find(({ name }) => name === 'subType') : undefined;
    expect(subType?.values).toEqual(expect.arrayContaining(['section', 'span']));
    expect(container.kind === 'element' && container.callbacks).toEqual(
      expect.arrayContaining(['scrollBy', 'setState'])
    );
  });

  // A page has no reset besides: one rebuilt from elsewhere has to know a heading arrives with margins of its own.
  it('says what an element is drawn with before any class, and what each sub-type is drawn with instead', () => {
    const text = explanationText(explain('heading')[0]);

    expect(text).toContain(
      'Drawn with, before any class (no reset besides: write a 0 to take one off): margin-top: 25px'
    );
    expect(text).toMatch(/\n {2}as h1: font-size: 38px/);
    expect(explanationText(explain('container')[0])).not.toContain('Drawn with');
  });

  it('says a step’s params and the function that writes it', () => {
    const [navigate] = explain('navigate');

    expect(navigate).toMatchObject({ kind: 'step', type: 'globalCallback', builder: 'navigate' });
    expect(navigate.kind === 'step' && navigate.params.map(param => param.name)).toEqual(
      expect.arrayContaining(['urlType', 'url'])
    );
  });

  /** Asked by the name the code writes it with: `reloadApi(…)` is the `performQuery` step, `cancelApi(…)` `cancelQuery`. */
  it('answers a builder named otherwise than its step with the step it writes', () => {
    expect(explain('reloadApi')).toEqual([
      expect.objectContaining({ kind: 'step', name: 'performQuery', builder: 'reloadApi' })
    ]);
    expect(explain('cancelApi')).toEqual([
      expect.objectContaining({ kind: 'step', name: 'cancelQuery', builder: 'cancelApi' })
    ]);
    expect(explain('whileRunning')).toEqual([expect.objectContaining({ kind: 'helper', name: 'whileRunning' })]);
  });

  /** The auth builders keep a prefix their actions do not have: `authLogin(…)` writes `auth.login`. */
  it('names the auth builders after the actions they write, and answers them by either name', () => {
    expect(explain('authLogin')).toEqual([
      expect.objectContaining({ kind: 'step', name: 'login', builder: 'authLogin' })
    ]);
    expect(explain('login')).toEqual([expect.objectContaining({ kind: 'step', name: 'login', builder: 'authLogin' })]);
    expect(explainText('logout')).toContain('Written: authLogout()');
    expect(explainText('refreshDetails')).toContain('Written: authRefreshDetails()');
    // Left out, `mode` is the catalogue's default — the builder takes it as optional too.
    expect(explainText('login')).toContain("mode?: 'normal' | 'token' | 'mfa' = \"normal\"");
  });

  /** What a step publishes is what a later step reads, and the only thing a `when` can ask it. */
  it('says what a step publishes for a later step to read', () => {
    const [login] = explain('login');

    expect(login.kind === 'step' && login.reads).toEqual(expect.arrayContaining(['ok', 'reason', 'mfaToken']));
    expect(login.kind === 'step' && login.reads.includes('status')).toBe(false);
    expect(explainText('runServerAction')).toContain('Reads: runId, status, output, reason, error');
    expect(explainText('webHook')).toContain('Reads: response');
    expect(explainText('navigate')).toContain('Reads: (nothing)');
  });

  /** A builder called with arguments of its own is written as it is called, not with the document's param names. */
  it('writes a step the way its builder is called', () => {
    const written = (name: string): string => explain(name).map(explanationText).join('\n');

    expect(written('delayTime')).toContain('Written: delay(ms)');
    expect(written('navigate')).toContain('Written: navigate({ … })');
    expect(written('onInterval')).toContain('Written: onInterval(ms)');
  });

  it('holds every builder signature to an export taking those arguments', () => {
    const exports: Record<string, unknown> = { ...authoring };
    /** The signature's arguments, and how many of them are required (no `?`). */
    const argumentsOf = (signature: string): { all: number; required: number } => {
      const args: string[] = [];
      let depth = 0;
      let quoted = false;
      let current = '';
      for (const character of signature.slice(signature.indexOf('(') + 1, signature.lastIndexOf(')'))) {
        quoted = character === "'" ? !quoted : quoted;
        depth += character === '{' ? 1 : character === '}' ? -1 : 0;
        if (character === ',' && depth === 0 && !quoted) {
          args.push(current.trim());
          current = '';
        } else {
          current += character;
        }
      }

      const all = [...args, current.trim()].filter(arg => arg !== '');

      return { all: all.length, required: all.filter(arg => !arg.endsWith('?')).length };
    };

    for (const [name, signature] of Object.entries(BUILDER_SIGNATURES)) {
      const builder = exports[name];
      expect(typeof builder, name).toBe('function');
      // A function's `length` stops at its first parameter with a default, and counts an optional one without.
      const length = typeof builder === 'function' ? builder.length : -1;
      const { all, required } = argumentsOf(signature);
      expect(length >= required && length <= all, `${signature} — the builder takes ${String(length)}`).toBe(true);
    }
  });

  it('says both meanings of a name that has two', () => {
    expect(explain('setState').map(entry => entry.kind === 'step' && [entry.type, entry.builder])).toEqual([
      ['globalCallback', 'setState'],
      ['callback', 'updateElement']
    ]);
  });

  it('says what a trigger hands its flow, and what fires it', () => {
    expect(explain('onScroll')).toEqual([
      expect.objectContaining({
        kind: 'trigger',
        builder: 'onScroll',
        reads: ['x', 'y', 'atStart', 'atEnd'],
        firedBy: 'every element'
      })
    ]);
    expect(explain('onSubmit')).toEqual([expect.objectContaining({ kind: 'trigger', firedBy: ['form'] })]);
  });

  it('says what a problem’s code means and what to write instead', () => {
    expect(explanationText(explain('class-and-css')[0])).toMatch(/^class-and-css — refused: .*\nWrite instead: /);
    expect(explanationText(explain('content-attribute')[0])).toMatch(
      /^content-attribute — suggested: .*\nThe short way: /
    );
  });

  it('says nothing about a name that is nothing', () => {
    expect(explain('teleport')).toEqual([]);
  });

  it('lists every name of a kind, each with a line', () => {
    for (const plural of Object.values(EXPLAIN_KINDS)) {
      const kind = explainKindOf(plural);
      if (!kind) {
        throw new Error(`no kind is listed as ${plural}`);
      }

      const listed = explainList(kind);

      expect(listed.length).toBeGreaterThan(3);
      expect(listed.every(entry => entry.summary !== '')).toBe(true);
    }
  });

  // A builder renamed without this table is a step `explain` would say is written by a function that does not exist.
  it('names only builders the package exports', () => {
    for (const builder of [...Object.values(BUILDER_NAMES), ...Object.values(GLOBAL_CALLBACK_BUILDERS)]) {
      expect(authoring, builder).toHaveProperty(builder);
    }
  });

  /** The helpers an agent otherwise looks up in the `.d.ts`: each one a function the package exports. */
  it('says what a helper is for and how it is written — only helpers the package exports', () => {
    for (const helper of Object.keys(AUTHORING_HELPERS)) {
      expect(typeof (authoring as Record<string, unknown>)[helper], helper).toBe('function');
    }

    expect(explainText('bindTemplate')).toContain(
      "Written: bindTemplate(to, source, template, { returns?: 'text' | 'value', category? })"
    );
    expect(explainList('helper').map(entry => entry.name)).toContain('scope');
  });

  /** `motion` is a field, not a function: said from the presets the SDK plays, so the list cannot fall behind. */
  it('says what motion takes, from the presets themselves', () => {
    expect(explainText('motion')).toContain("enter?: 'fade' | 'fade-up'");
    expect(explainText('motion')).toContain("loop?: 'float'");
    expect(authoring.MOTION_ENTERS).toContain('fade-up');
    expect(authoring.MOTION_LOOPS).toContain('float');
  });

  // `setState`'s value takes text, a number, a flag or JSON: true/false is only the control the builder shows for a flag.
  it('says the values a param takes only when it is a choice', () => {
    expect(explainText('setState')).toMatch(/^ {2}value\?: json — /m);
    expect(explainText('setState')).not.toContain("value?: 'true' | 'false'");
  });
});

const explainText = (name: string): string => explain(name).map(explanationText).join('\n');

// A developer asked `explain host`, `explain theme` and `explain max`, and was told they were nothing.
describe('explain, of what a template reads and calls', () => {
  it('says every global source, with the fields the platform decides of it', () => {
    expect(explainText('theme')).toContain('theme — global source, read by every template by its name');
    expect(explainText('theme')).toContain('Fields: mode, resolved — no other');
    expect(explainText('host')).toContain('an application embedding the space');
    expect(explainText('time')).toContain('Fields: now, today — no other');
    expect(explainText('tenant')).toContain('Fields: id, slug, name, brand, plan, features — no other');
    expect(explainText('consent')).toContain(
      'Fields: decided, choice, necessary, preferences, analytics, marketing — no other'
    );
    expect(explainText('maintenance')).toContain('Fields: on, since, until, message — no other');
    expect(explainText('unavailable')).toContain('Fields: on, reason, providers — no other');
    expect(explainList('source').map(entry => entry.name)).toEqual([
      'auth',
      'computed',
      'consent',
      'experiments',
      'flags',
      'host',
      'maintenance',
      'navigation',
      'state',
      'tenant',
      'theme',
      'time',
      'unavailable',
      'variables'
    ]);
  });

  it('says a carousel’s steps by the builder that writes them, with how far a press moves', () => {
    expect(explain('carouselNext').map(each => `${each.kind}:${each.name}`)).toEqual(['step:next']);
    expect(explainText('carouselNext')).toContain("Written: carouselNext('carousel-id', 'page')");
    expect(explainText('carouselNext')).toContain("by?: 'slide' | 'page'");
  });

  it('says every template function, written as it is called', () => {
    expect(explainText('max')).toContain('max — template function: The largest of the numbers given');
    expect(explainText('max')).toContain('Written: {{ max(a, b, …) | max(list) }}');
    expect(explainKindOf('functions')).toBe('function');
    expect(explainList('function').map(entry => entry.name)).toEqual(['cycle', 'max', 'min', 'range']);
  });
});

// Agents read the bundle's types to learn whether a carousel could say where it stands, or `checked` was a
// state — a question in words, answered by name.
describe('explain --search', () => {
  it('finds what the words describe, best first — a field an element publishes, a state, a source, a function', () => {
    const first = (words: string) => {
      const hit = explainSearch(words, 1).at(0);

      return hit ? `${hit.kind}:${hit.name}` : 'nothing';
    };

    expect(first('carousel end')).toBe('field:carousel_<id>.atEnd');
    expect(first('checked state')).toBe('state:checked');
    expect(first('who is signed in')).toBe('source:auth');
    expect(first('largest number')).toBe('function:max');
    // A name asked whole ranks over one that only shares a word with the question.
    expect(explainSearch('date time ago relative filter', 3).map(hit => `${hit.kind}:${hit.name}`)).toContain(
      'filter:ago'
    );
    expect(explainSearch('the of in')).toEqual([]);
    // Asked four ways by two agents of a run, none answered first: whether a form was submitted, as they put it.
    for (const words of [
      'form errors shown after submit touched field',
      'form validation error before submit',
      'form submitted'
    ]) {
      expect(explainSearch(words, 3).map(hit => `${hit.kind}:${hit.name}`)).toContain(
        'field:apiContainer_<id>.submitted'
      );
    }
  });

  it('says an element’s source, field by field', () => {
    expect(explainText('carousel')).toContain('Its source, carousel_<id>, holds:');
    expect(explainText('carousel')).toContain('.atEnd — At its last');
  });
});

// `explain active` failed nine times, and the open tab was lit with `active` — the press — where `current` is
// the chosen one; a tab's `aria-selected` was read off the served HTML.
describe('explain, of a state a class styles and what an element marks its node with', () => {
  it('says a state by its name, and that active is the press', () => {
    expect(explainText('active')).toContain('active — a state a class styles (Active): while it is pressed');
    expect(explainText('active')).toContain('never the chosen one of a set: that is current');
    expect(explainText('current')).toContain('the selected tab (aria-selected)');
    // A run's designer lit a nav LED through a custom property, told a state could not style a ::before.
    expect(explainText('current')).toContain("pseudos: { before: { states: { 'current': { … } } } }");
    expect(explainList('state').map(each => each.name)).toContain('expanded');
  });

  it('says what an element writes on its node, and how a class lights it', () => {
    const tab = explainText('tabContainerItem');
    expect(tab).toContain('On the page:');
    expect(tab).toContain('aria-selected — on the open tab — what a class’s `current` state lights');
    expect(tab).toContain('hash = ""');
    expect(explainText('dropdown')).toContain('openDropdown');
  });
});

// encore-10: `plitzi explain unauthorizedRedirect` found nothing, and the rule a page's field names went unread.
describe('a page’s field, explained', () => {
  it('says it is a page’s, where its meaning is written, and where more of it is', () => {
    const [field] = explain('unauthorizedRedirect');
    expect(field).toEqual({
      kind: 'pageField',
      name: 'unauthorizedRedirect',
      see: expect.stringContaining('reference/auth.md') as unknown
    });
    expect(explanationText(field)).toContain('a field of a page (PageSpec)');
    expect(explain('seoTitle')).toEqual([{ kind: 'pageField', name: 'seoTitle' }]);
  });
});
