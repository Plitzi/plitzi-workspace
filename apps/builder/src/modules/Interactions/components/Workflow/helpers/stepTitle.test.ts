import { describe, expect, it } from 'vitest';

import { stepTitle } from './stepTitle';

// A seeded step's title was its task's id, and the editor drew `transform.template` as its name.
describe('stepTitle', () => {
  it('keeps a step’s own title, and says its kind where it has none', () => {
    expect(stepTitle('Tell the visitor', 'email.send', 'Send an email')).toBe('Tell the visitor');
    expect(stepTitle('transform.template', 'transform.template', 'Template')).toBe('Template');
    expect(stepTitle('  ', 'email.send', 'Send an email')).toBe('Send an email');
    expect(stepTitle('New Task', '', undefined)).toBe('New Task');
  });
});
