import { describe, expect, it } from 'vitest';

import { pageFlowDefinitions } from './pageFlowDefinitions';

import type { InteractionCallback } from '@plitzi/sdk-shared';

const definition = (type: InteractionCallback['type'], title: string, elementId?: string): InteractionCallback => ({
  type,
  title,
  action: title,
  elementId,
  params: {},
  preview: {}
});

describe('pageFlowDefinitions', () => {
  it('lists the element’s own first, and says whose action every other is', () => {
    const titles = pageFlowDefinitions(
      [
        definition('callback', 'Toggle', 'faq'),
        definition('callback', 'Toggle', 'menu'),
        definition('callback', 'Reset', 'contact'),
        definition('utility', 'Wait'),
        definition('globalCallback', 'Add Notification', 'space'),
        definition('trigger', 'On Form Submit', 'contact'),
        definition('trigger', 'On Click', 'contact')
      ],
      'contact'
    ).map(({ title }) => title);

    expect(titles).toEqual([
      'On Click',
      'On Form Submit',
      'Reset',
      'Add Notification',
      'Wait',
      'Toggle · faq',
      'Toggle · menu'
    ]);
  });
});
