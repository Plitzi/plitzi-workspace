import { describe, expect, it } from 'vitest';

import { authorSpace, container, link, spaceIssues, text } from '../index';

describe('spaceIssues', () => {
  // The Space check's three lists: an error names what to write instead, a suggestion what it saves.
  it('reads a space’s errors, warnings and suggestions as every surface lists them', () => {
    const { schema, style } = authorSpace({
      name: 'Issues',
      permanentUrl: 'issues',
      pages: [
        {
          id: 'home',
          name: 'Home',
          slug: '',
          body: [
            container({ id: 'main', subType: 'main', children: [text({ id: 'title', content: 'Hi' })] }),
            link({ id: 'go', mode: 'page', href: 'home', children: [text({ id: 'go-words', content: 'Home' })] })
          ]
        }
      ]
    });
    schema.flat.title.definition.bindings = { attributes: [{ id: 'b', to: 'content', source: 'list_main.item.name' }] };

    const issues = spaceIssues({ schema, style });

    expect(issues.errors.map(issue => [issue.code, issue.elementId])).toEqual([['MISMATCHED_BINDING_SOURCE', 'title']]);
    // Read off a broken document, a copy is not what will be served: no suggestion until the error is gone.
    expect(issues.suggestions).toEqual([]);

    Reflect.deleteProperty(schema.flat.title.definition, 'bindings');
    const fixed = spaceIssues({ schema, style });
    const shorter = fixed.suggestions.find(suggestion => suggestion.code === 'content-attribute');

    expect(fixed.errors).toEqual([]);
    expect(shorter?.elementIds).toContain('go');
    expect(shorter?.fix).toBeTruthy();
  });

  // "Fix 1 automatically" answered that there was nothing left to fix, with the problem still there.
  it('offers a fix only where fixing changes something', () => {
    const documents = authorSpace({
      name: 'Fixes',
      permanentUrl: 'fixes',
      pages: [{ id: 'home', name: 'Home', slug: '', body: [text({ id: 'title', content: 'Hi' })] }]
    });
    const offered = () => {
      const { errors, warnings } = spaceIssues(documents);

      return [...errors, ...warnings].filter(issue => issue.fixable).map(issue => issue.code);
    };

    expect(offered()).toEqual([]);

    // A bare colour, as an import leaves it: kept as an object by the fix.
    Object.assign(documents.style.variables, { color: { ink: '#111' } });

    expect(offered()).toEqual(['color-variable-not-object']);
  });

  it('reads a space kept with no custom CSS at all', () => {
    const { schema, style } = authorSpace({
      name: 'Bare',
      permanentUrl: 'bare',
      pages: [{ name: 'Home', slug: '', body: [] }]
    });
    Reflect.deleteProperty(schema.settings, 'customCss');

    expect(() => spaceIssues({ schema, style })).not.toThrow();
  });
});
