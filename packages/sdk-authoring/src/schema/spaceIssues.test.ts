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
});
