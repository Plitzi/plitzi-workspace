import { describe, expect, it } from 'vitest';

import { stepTitle, titleAfterChoosing } from './stepTitle';

// A seeded step's title was its task's id, and the editor drew `transform.template` as its name.
describe('stepTitle', () => {
  it('keeps a step’s own title, and says its kind where it has none', () => {
    expect(stepTitle('Tell the visitor', 'email.send', 'Send an email')).toBe('Tell the visitor');
    expect(stepTitle('transform.template', 'transform.template', 'Template')).toBe('Template');
    expect(stepTitle('  ', 'email.send', 'Send an email')).toBe('Send an email');
    expect(stepTitle('New Task', '', undefined)).toBe('New Task');
    expect(stepTitle('New Trigger', 'onSubmit', 'On Form Submit')).toBe('On Form Submit');
  });

  // Every step stayed `New Callback` whatever it did, and a flow was read by opening them one by one.
  it('takes the name of the kind chosen, and leaves one a person gave', () => {
    expect(titleAfterChoosing('New step', '', undefined, 'Add Notification')).toBe('Add Notification');
    expect(titleAfterChoosing('Add Notification', 'addNotification', 'Add Notification', 'Go To')).toBe('Go To');
    expect(titleAfterChoosing('Say thanks', 'addNotification', 'Add Notification', 'Go To')).toBe('Say thanks');
  });
});
