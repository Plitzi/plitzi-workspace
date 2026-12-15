import { describe, expect, it } from 'vitest';

import { pageSchemeCss } from './pageScheme';

const variables = {
  color: {
    background: { light: '#fbf7f3', dark: '#141012', default: '#fbf7f3' },
    primary: { light: '#a8546a', dark: '#e8a2b2' },
    accent: '#b8915f'
  }
};

describe('a page drawn in a scheme of its own', () => {
  it('says every token as it is in that scheme, stronger than the space’s per-scheme rules, and its colour scheme', () => {
    const dark = pageSchemeCss(variables, 'dark');

    expect(dark).toContain(':root:root:root {');
    expect(dark).toContain('--background: #141012;');
    expect(dark).toContain('--primary: #e8a2b2;');
    expect(dark).toContain('--accent: #b8915f;');
    expect(dark).not.toContain('@media');
    expect(dark).toContain('color-scheme:dark');
    expect(pageSchemeCss(variables, 'light')).toContain('--background: #fbf7f3;');
  });
});
