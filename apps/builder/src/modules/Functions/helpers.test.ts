import { describe, expect, it } from 'vitest';

import {
  declaredLabel,
  durationLabel,
  jobControlsOf,
  listedJobs,
  listedHosts,
  listedRoutes,
  listedTasks,
  matchesQuery,
  placeLabel,
  setAsideAfterFailing,
  sourceMarksOf,
  usersByTask,
  watchLabel
} from './helpers';

import type { SourceFunctions, SourcePlace } from './editor/source';
import type { FunctionsManifest, SpaceAction, SpaceJob } from '@plitzi/sdk-shared';

const job = (over: Partial<SpaceJob>): SpaceJob => ({
  id: 'job:1',
  environment: 'main',
  kind: 'function',
  name: 'train',
  status: 'pending',
  attempts: 0,
  maxAttempts: 3,
  dueAt: 1,
  createdAt: 1,
  updatedAt: 1,
  ...over
});

describe('what can be done to a job', () => {
  // Out of attempts it waits for somebody: read its runs, then resume it once fixed or cancel it.
  it('says a job that failed every attempt needs a look, and offers to resume or cancel it', () => {
    const failedOut = job({ status: 'paused', attempts: 3, maxAttempts: 3 });

    expect([setAsideAfterFailing(failedOut), setAsideAfterFailing(job({ status: 'paused', attempts: 1 }))]).toEqual([
      true,
      false
    ]);
    expect(jobControlsOf(failedOut)).toEqual(['resume', 'cancel']);
  });

  it('follows the Queue: pause what moves, resume what is set aside, stop what is not done, rerun what is', () => {
    expect(jobControlsOf(job({ status: 'pending' }))).toEqual(['pause', 'cancel']);
    expect(jobControlsOf(job({ status: 'running', pauseRequested: true }))).toEqual(['cancel']);
    expect(jobControlsOf(job({ status: 'running', cancelRequested: true }))).toEqual(['pause']);
    expect(jobControlsOf(job({ status: 'paused' }))).toEqual(['resume', 'cancel']);
    expect(jobControlsOf(job({ status: 'dead' }))).toEqual(['retry']);
    expect(jobControlsOf(job({ status: 'succeeded' }))).toEqual(['retry']);
  });

  it('never pauses a run of an action: it has nothing to resume from', () => {
    expect(jobControlsOf(job({ kind: 'action', trigger: 'schedule', status: 'running' }))).toEqual(['cancel']);
  });
});

describe('the words the panel says it in', () => {
  it('says a length of time as a person would', () => {
    expect(durationLabel(45)).toBe('45 s');
    expect(durationLabel(20 * 60)).toBe('20 min');
    expect(durationLabel(3600)).toBe('1 h');
    expect(durationLabel(5400)).toBe('1 h 30 min');
  });

  it('says who may watch a job', () => {
    expect(watchLabel(undefined)).toBe('Only whoever started it');
    expect(watchLabel({ mode: 'session' })).toBe('Anyone signed in to the space');
    expect(watchLabel({ mode: 'role', permissions: ['spaceView', 'reports'] })).toBe(
      'Whoever holds spaceView, reports'
    );
  });
});

describe('what the panel lists while the code is read as it is typed', () => {
  const at: SourcePlace = { file: 'index.ts', line: 1, start: 0, end: 1 };
  const manifest: FunctionsManifest = {
    hosts: [],
    tasks: [
      { namespace: 'shop', action: 'read', title: 'Read', params: {} },
      { namespace: 'shop', action: 'built', title: 'Built', params: {} }
    ],
    routes: ['GET /a', 'GET /built'],
    jobs: { train: {}, built: {} }
  };
  const source = (unreadable: SourceFunctions['unreadable']): SourceFunctions => ({
    defined: true,
    tasks: [{ namespace: 'shop', action: 'read', title: 'Read', params: {}, at }],
    routes: [{ key: 'GET /a', at }],
    jobs: [{ name: 'train', at }],
    hosts: [],
    unreadable
  });
  const names = (read: SourceFunctions) => ({
    tasks: listedTasks(read, manifest).map(task => task.action),
    routes: listedRoutes(read, manifest).map(route => route.key),
    jobs: listedJobs(read, manifest).map(job => job.name)
  });

  it('is the last save until the code is read, then the code', () => {
    expect(listedTasks(undefined, manifest).map(task => task.action)).toEqual(['read', 'built']);
    expect(names(source([]))).toEqual({ tasks: ['read'], routes: ['GET /a'], jobs: ['train'] });
  });

  it('takes a param the code builds from the last save, and lists none it could not read', () => {
    const edit = { type: 'codemirror-json' as const, label: 'The change' };
    const name = { type: 'text' as const, label: 'Name' };
    const saved: FunctionsManifest = {
      ...manifest,
      tasks: [{ namespace: 'shop', action: 'read', title: 'Read', params: { edit } }]
    };
    const withTask = (task: Partial<SourceFunctions['tasks'][number]>): SourceFunctions => ({
      ...source([]),
      tasks: [{ namespace: 'shop', action: 'read', title: 'Read', params: {}, at, ...task }]
    });

    expect(listedTasks(withTask({ params: { name }, unreadParams: ['edit'] }), saved)[0]?.params).toEqual({
      name,
      edit
    });
    expect(listedTasks(withTask({ unreadParams: 'all' }), saved)[0]?.params).toEqual({ edit });
    expect(listedTasks(withTask({ action: 'new', unreadParams: 'all' }), saved)[0]?.params).toEqual({});
    expect(listedTasks(withTask({ unreadParams: ['edit'] }), saved)[0]).not.toHaveProperty('unreadParams');
  });

  it('lists the saved hosts where the code works one out', () => {
    const saved = { ...manifest, hosts: ['api.example.com'] };
    const read = { ...source([]), hosts: [] };

    expect(listedHosts(read, saved)).toEqual([]);
    expect(listedHosts({ ...read, unreadable: [{ what: '{ hosts: [h] }', of: 'hosts', at }] }, saved)).toEqual([
      'api.example.com'
    ]);
  });

  it('keeps what was saved where the code cannot be read — never shows it gone', () => {
    const unreadable = (['tasks', 'routes', 'jobs'] as const).map(of => ({ what: 'build()', of, at }));

    expect(names(source(unreadable))).toEqual({
      tasks: ['read', 'built'],
      routes: ['GET /a', 'GET /built'],
      jobs: ['train', 'built']
    });
    expect(listedTasks(source(unreadable), manifest).at(1)).toMatchObject({ saved: true });
    expect(listedTasks(source(unreadable), manifest).at(1)).not.toHaveProperty('at');
  });
});

describe('the panel’s search and its header', () => {
  it('finds an entry by any of its names, case aside, and every entry for nothing typed', () => {
    expect(matchesQuery('MENU', 'Change the menu', 'turnero.editMenu')).toBe(true);
    expect(matchesQuery('editmenu', 'Change the menu', 'turnero.editMenu')).toBe(true);
    expect(matchesQuery('hours', 'Change the menu', 'turnero.editMenu')).toBe(false);
    expect(matchesQuery('  ', 'anything')).toBe(true);
  });

  it('says how many the code declares, one and none said as words', () => {
    expect(declaredLabel({ tasks: 32, routes: 1, jobs: 0 })).toBe('32 tasks · 1 route · no jobs');
  });
});

describe('the code the panel lists, and who runs it', () => {
  const step = (action: string) => ({ type: 'task', action });
  const actionOf = (identifier: string, name: string, steps: string[]) =>
    ({
      identifier,
      name,
      document: { nodes: Object.fromEntries(steps.map((each, index) => [`s${String(index)}`, step(each)])) }
    }) as unknown as SpaceAction; // Only what `usersByTask` reads: a document's steps.

  it('finds the actions with a step that runs each task, each once', () => {
    const users = usersByTask({
      book: actionOf('book', 'Book a visit', ['shop.reserve', 'shop.reserve', 'shop.mail']),
      cancel: actionOf('cancel', 'Cancel', ['shop.release'])
    });

    expect(users.get('shop.reserve')).toEqual([{ identifier: 'book', name: 'Book a visit' }]);
    expect(users.get('shop.mail')).toEqual([{ identifier: 'book', name: 'Book a visit' }]);
    expect(users.get('shop.missing')).toBeUndefined();
  });

  it('marks what is written in the file open — tasks with their lens — and says where each is', () => {
    const at = (file: string, start: number) => ({ file, line: start, start, end: start + 10 });
    const marks = sourceMarksOf({
      file: 'index.ts',
      tasks: [
        { namespace: 'shop', action: 'read', title: 'Read', params: {}, saved: true, at: at('index.ts', 5) },
        { namespace: 'shop', action: 'far', title: 'Far', params: {}, saved: true, at: at('lib/far.ts', 1) },
        {
          namespace: 'shop',
          action: 'new',
          title: '',
          params: {},
          limits: { cpuMs: 300 },
          saved: false,
          at: at('index.ts', 40)
        }
      ],
      routes: [{ key: 'GET /a', at: at('index.ts', 60) }],
      jobs: [{ name: 'train', saved: true, at: at('index.ts', 80) }],
      sharedLimits: undefined,
      users: new Map([['shop.read', [{ identifier: 'a', name: 'A' }]]])
    });

    expect(marks.map(mark => [mark.kind, mark.name, mark.from])).toEqual([
      ['task', 'shop.read', 5],
      ['task', 'shop.new', 40],
      ['route', 'GET /a', 60],
      ['job', 'train', 80]
    ]);
    expect(marks[0]?.lens).toEqual({ cpu: '100 ms', cpuAsked: false, size: 'Small', usedBy: 1, saved: true });
    expect(marks[1]).toMatchObject({
      title: 'shop.new',
      lens: { cpu: '300 ms', cpuAsked: true, usedBy: 0, saved: false }
    });
    expect(marks[2]).not.toHaveProperty('lens');
    expect(placeLabel(at('lib/far.ts', 12))).toBe('lib/far.ts:12');
    expect(placeLabel(undefined)).toBeUndefined();
  });
});
