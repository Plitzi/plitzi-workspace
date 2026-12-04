import { describe, expect, it } from 'vitest';

import { createFunctionsEnvironment } from './functionsEnvironment';
import { workerPathOf } from './paths';
import { describeSource, withNewTask, withTaskLimits } from './source';
import { withCpu } from '../helpers';

const environmentWith = (files: Record<string, string>) => {
  const env = createFunctionsEnvironment();
  Object.entries(files).forEach(([file, code]) => env.createFile(workerPathOf(file), code));

  return env;
};

const FEED = `import type { FunctionTask } from '@plitzi/sdk-runtime';

export const feedTask: FunctionTask<{ window: string }> = {
  namespace: 'seismic',
  action: 'feed',
  title: 'Seismic Feed',
  description: 'Every earthquake in a window.',
  params: {
    window: {
      type: 'select',
      label: 'Window',
      defaultValue: 'day',
      options: [
        { label: 'Day', value: 'day' },
        { label: 'Week', value: 'week' }
      ]
    }
  },
  run: async ({ window }) => window
};
`;

const INDEX = `import { defineFunctions } from '@plitzi/sdk-runtime';

import { feedTask } from './lib/feed';

export default defineFunctions({
  allow: { hosts: ['earthquake.usgs.gov'] },
  limits: { wallMs: 20_000 },
  tasks: [
    feedTask,
    {
      namespace: 'seismic',
      action: 'detail',
      title: 'Seismic Detail',
      params: { id: { type: 'text', label: 'Event id', defaultValue: '' } },
      limits: { cpuMs: 300 },
      run: async ({ id }: { id: string }) => id
    }
  ],
  routes: {
    'GET /quakes/:id': async () => new Response('ok')
  }
});
`;

describe('what the source declares, read as it is written', () => {
  it('reads tasks written in place and the ones a constant in another file holds, with routes, hosts and limits', () => {
    const read = describeSource(environmentWith({ 'index.ts': INDEX, 'lib/feed.ts': FEED }));

    expect(read).toMatchObject({
      defined: true,
      hosts: ['earthquake.usgs.gov'],
      limits: { wallMs: 20000 },
      routes: [{ key: 'GET /quakes/:id', at: { file: 'index.ts' } }],
      unreadable: []
    });
    expect(read.tasks).toMatchObject([
      {
        namespace: 'seismic',
        action: 'feed',
        title: 'Seismic Feed',
        description: 'Every earthquake in a window.',
        params: { window: { type: 'select', defaultValue: 'day', options: [{ value: 'day' }, { value: 'week' }] } },
        at: { file: 'lib/feed.ts', line: 3 }
      },
      { namespace: 'seismic', action: 'detail', limits: { cpuMs: 300 }, at: { file: 'index.ts' } }
    ]);
  });

  it('says what it cannot read without running it, and reads nothing where nothing is defined', () => {
    const built = INDEX.replace('feedTask,', 'makeTask(),').replace(
      /^import \{ feedTask \}.*$/m,
      'const makeTask = () => ({ namespace: "x", action: "y", title: "Y", params: {}, run: () => 1 });'
    );

    expect(describeSource(environmentWith({ 'index.ts': built })).unreadable).toMatchObject([{ what: 'makeTask()' }]);
    expect(describeSource(environmentWith({ 'index.ts': 'export const nothing = 1;' })).defined).toBe(false);
  });
});

describe('a list the source writes some other way', () => {
  const OTHERS = `export const tasks = {
  feed: { namespace: 'seismic', action: 'feed', title: 'Feed', params: {}, run: async () => 1 },
  detail: { namespace: 'seismic', action: 'detail', title: 'Detail', params: {}, run: async () => 2 }
};
`;

  it('reads the tasks of an object handed to Object.values, here or in another file, and the constant a shorthand names', () => {
    const values = describeSource(
      environmentWith({
        'index.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';
import { tasks } from './tasks.ts';

export default defineFunctions({ tasks: Object.values(tasks) });
`,
        'tasks.ts': OTHERS
      })
    );
    const shorthand = describeSource(
      environmentWith({
        'index.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';

const tasks = [{ namespace: 'a', action: 'b', title: 'B', params: {}, run: async () => 1 }];

export default defineFunctions({ tasks });
`
      })
    );

    expect(values.tasks.map(task => task.action)).toEqual(['feed', 'detail']);
    expect(values.unreadable).toEqual([]);
    expect(shorthand.tasks.map(task => task.action)).toEqual(['b']);
  });

  it('reads each param a step can draw, and names the ones built by a call — never hands on what it could not read', () => {
    const read = describeSource(
      environmentWith({
        'index.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';

const json = (label: string) => ({ type: 'codemirror-json' as const, label, defaultValue: '' });
const built = () => ({});

export default defineFunctions({
  tasks: [
    { namespace: 'a', action: 'some', title: 'S', params: { edit: json('The change'), name: { type: 'text', label: 'Name' } }, run: async () => 1 },
    { namespace: 'a', action: 'built', title: 'B', params: built(), run: async () => 2 },
    { namespace: 'a', action: 'odd', title: 'O', params: { when: { type: 'calendar' } }, run: async () => 3 }
  ]
});
`
      })
    );

    expect(read.tasks.map(task => [task.action, task.params, task.unreadParams])).toEqual([
      ['some', { name: { type: 'text', label: 'Name' } }, ['edit']],
      ['built', {}, 'all'],
      ['odd', {}, ['when']]
    ]);
  });

  it('says the hosts are worked out when the code computes one — never reads them as none', () => {
    const hostsOf = (allow: string) =>
      describeSource(
        environmentWith({
          'index.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';

const BACKEND = 'https://api.example.com/v1';

export default defineFunctions({ allow: ${allow} });
`
        })
      );

    expect(hostsOf(`{ hosts: ['api.example.com'] }`)).toMatchObject({ hosts: ['api.example.com'], unreadable: [] });
    expect(hostsOf(`{ hosts: [new URL(BACKEND).hostname] }`).unreadable.map(entry => entry.of)).toEqual(['hosts']);
    expect(hostsOf(`{}`).unreadable).toEqual([]);
  });

  it('says a whole list it cannot read is there — never reads it as none', () => {
    const read = describeSource(
      environmentWith({
        'index.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';

const build = () => [];
const routesOf = () => ({});
const jobsOf = () => ({});

export default defineFunctions({ tasks: build(), routes: routesOf(), jobs: jobsOf() });
`
      })
    );

    expect(read).toMatchObject({ defined: true, tasks: [], routes: [], jobs: [] });
    expect(read.unreadable.map(entry => [entry.of, entry.what])).toEqual([
      ['tasks', 'build()'],
      ['routes', 'routesOf()'],
      ['jobs', 'jobsOf()']
    ]);
  });

  it('follows a spread of an array or an object it can read, and says which one it cannot', () => {
    const read = describeSource(
      environmentWith({
        'index.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';

const more = [{ namespace: 'a', action: 'more', title: 'More', params: {}, run: async () => 1 }];
const moreRoutes = { 'GET /b': async () => new Response('b') };
const built = () => [];
const builtRoutes = () => ({});

export default defineFunctions({
  tasks: [...more, ...built()],
  routes: { 'GET /a': async () => new Response('a'), ...moreRoutes, ...builtRoutes() }
});
`
      })
    );

    expect(read.tasks.map(task => task.action)).toEqual(['more']);
    expect(read.routes.map(route => route.key)).toEqual(['GET /a', 'GET /b']);
    expect(read.unreadable.map(entry => [entry.of, entry.what])).toEqual([
      ['tasks', '...built()'],
      ['routes', '...builtRoutes()']
    ]);
  });
});

describe('the jobs the source declares', () => {
  it('reads each by name — a spread one too — with how long it may run and who may watch it, and says which it cannot read', () => {
    const index = `import { defineFunctions } from '@plitzi/sdk-runtime';

const WATCH = { mode: 'role', permissions: ['spaceView'] } as const;
const more = { nightly: { run: async () => 3 } };
const built = () => ({});

export default defineFunctions({
  jobs: {
    train: { maxSeconds: 3600, watch: WATCH, run: async () => 1 },
    'export-all': { run: async () => 2 },
    ...more,
    ...built()
  }
});
`;
    const read = describeSource(environmentWith({ 'index.ts': index }));

    expect(read.jobs).toMatchObject([
      {
        name: 'train',
        maxSeconds: 3600,
        watch: { mode: 'role', permissions: ['spaceView'] },
        at: { file: 'index.ts', line: 9 }
      },
      { name: 'export-all', at: { file: 'index.ts', line: 10 } },
      { name: 'nightly', at: { file: 'index.ts', line: 4 } }
    ]);
    expect(read.jobs[1]).not.toHaveProperty('maxSeconds');
    expect(read.unreadable).toMatchObject([{ what: '...built()', of: 'jobs' }]);
  });
});

describe('a task asking for its time', () => {
  it('is written a limit before its run, changed in place, and has it taken out to run with the default', () => {
    const env = environmentWith({ 'index.ts': INDEX, 'lib/feed.ts': FEED });
    const [feed, detail] = describeSource(env).tasks;

    const added = withTaskLimits(env, feed.at, { cpuMs: 800 });
    expect(added?.file).toBe('lib/feed.ts');
    expect(added?.code).toContain('  },\n  limits: { cpuMs: 800 },\n  run: async ({ window }) => window');

    const changed = withTaskLimits(env, detail.at, { cpuMs: 1000 });
    expect(changed?.code).toContain('limits: { cpuMs: 1000 },');
    expect(changed?.code).not.toContain('cpuMs: 300');

    const removed = withTaskLimits(env, detail.at, {});
    expect(removed?.code).not.toContain('limits: { cpuMs');
    expect(removed?.code).toContain(`      params: { id: { type: 'text', label: 'Event id', defaultValue: '' } },
      run:`);
  });

  it('is read back as it was written', () => {
    const env = environmentWith({ 'index.ts': INDEX, 'lib/feed.ts': FEED });
    const edit = withTaskLimits(env, describeSource(env).tasks[0].at, { cpuMs: 450 });
    env.updateFile(workerPathOf('lib/feed.ts'), edit?.code ?? '');

    expect(describeSource(env).tasks[0].limits).toEqual({ cpuMs: 450 });
  });

  // The panel sets the CPU alone: the size the code asked for — kept whole for the task by the runner — stays.
  it('keeps the size its code asked for when the panel sets its CPU', () => {
    const env = environmentWith({ 'index.ts': INDEX, 'lib/feed.ts': FEED });
    const asked = withTaskLimits(env, describeSource(env).tasks[0].at, { size: 'medium' });
    env.updateFile(workerPathOf('lib/feed.ts'), asked?.code ?? '');
    const [feed] = describeSource(env).tasks;

    const edit = withTaskLimits(env, feed.at, withCpu(feed.limits, 800));
    env.updateFile(workerPathOf('lib/feed.ts'), edit?.code ?? '');

    expect(edit?.code).toContain("limits: { cpuMs: 800, size: 'medium' },");
    expect(describeSource(env).tasks[0].limits).toEqual({ cpuMs: 800, size: 'medium' });
  });
});

describe('a new task', () => {
  it('goes at the end of the list, and is read back at once', () => {
    const env = environmentWith({ 'index.ts': INDEX, 'lib/feed.ts': FEED });
    const edit = withNewTask(env, { namespace: 'seismic', action: 'stats', title: 'Seismic Stats' });
    env.updateFile(workerPathOf('index.ts'), edit?.code ?? '');

    expect(describeSource(env).tasks.map(task => `${task.namespace}.${task.action}`)).toEqual([
      'seismic.feed',
      'seismic.detail',
      'seismic.stats'
    ]);
  });

  it('writes a list kept on one line again one task a line, in the quotes the file uses', () => {
    const inline = INDEX.replace(/tasks: \[[\s\S]*?\n {2}\],/, 'tasks: [feedTask],');
    const env = environmentWith({ 'index.ts': inline, 'lib/feed.ts': FEED });
    const edit = withNewTask(env, { namespace: 'seismic', action: 'stats', title: 'Today\u0027s stats' });

    expect(edit?.code).toContain(`  tasks: [
    feedTask,
    {
      namespace: 'seismic',
      action: 'stats',
      title: 'Today\\'s stats',`);
    env.updateFile(workerPathOf('index.ts'), edit?.code ?? '');
    expect(describeSource(env).tasks.map(task => task.title)).toEqual(['Seismic Feed', 'Today\u0027s stats']);
  });

  it('starts the list when there is none', () => {
    const empty = `import { defineFunctions } from '@plitzi/sdk-runtime';

export default defineFunctions({
  allow: { hosts: [] }
});
`;
    const env = environmentWith({ 'index.ts': empty });
    const edit = withNewTask(env, { namespace: 'hello', action: 'greet', title: 'Greet' });
    env.updateFile(workerPathOf('index.ts'), edit?.code ?? '');

    expect(describeSource(env).tasks).toMatchObject([{ namespace: 'hello', action: 'greet', title: 'Greet' }]);
  });
});
