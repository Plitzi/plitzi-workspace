import { describe, expect, it } from 'vitest';

import { maintenanceWords } from './helpers';

const entry = (environment: string, since: string | null, message: string | null = null) => ({
  environment,
  since,
  until: null,
  message,
  by: null
});

describe('what the header says of the space’s maintenance', () => {
  it('says nothing while no environment is under one', () => {
    expect(maintenanceWords([entry('production', null), entry('main', null)])).toBeUndefined();
  });

  it('names the one environment under it — the draft by what it is — with what its visitors are told', () => {
    expect(maintenanceWords([entry('main', '2026-12-05T10:00:00.000Z', 'Moving the oven')])).toEqual({
      label: 'Maintenance · the draft',
      title:
        'Under maintenance: visitors see the maintenance page and nothing in the space runs.\nthe draft — “Moving the oven”'
    });
  });

  it('counts several, and lists each in the title', () => {
    const words = maintenanceWords([
      entry('production', '2026-12-05T10:00:00.000Z'),
      entry('staging', '2026-12-05T11:00:00.000Z'),
      entry('development', null)
    ]);

    expect(words?.label).toBe('Maintenance · 2 environments');
    expect(words?.title.split('\n').slice(1)).toEqual(['production', 'staging']);
  });
});
