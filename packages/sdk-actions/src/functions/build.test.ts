import { describe, expect, it } from 'vitest';

import { buildFunctions, FunctionsBuildError, MAX_FUNCTIONS_BYTES } from './build';

const INDEX = `import { defineFunctions } from '@plitzi/sdk-runtime';
import { label } from './lib/label';

export default defineFunctions({
  tasks: [{ namespace: 'feed', action: 'label', title: 'Label', params: {}, run: () => label(2) }]
});
`;

const problemsOf = async (source: Record<string, string>) => {
  const error: unknown = await buildFunctions(source).then(
    () => undefined,
    (caught: unknown) => caught
  );
  if (!(error instanceof FunctionsBuildError)) {
    throw new Error('The build was expected to fail');
  }

  return error.problems;
};

describe('building a space’s functions', () => {
  it('bundles its own files and the contract into one module', async () => {
    const { code, bytes } = await buildFunctions({
      'index.ts': INDEX,
      'lib/label.ts': 'export const label = (count: number): string => `${String(count)} items`;'
    });
    const module = (await import(`data:text/javascript,${encodeURIComponent(code)}`)) as {
      default: { tasks: { run: () => string }[] };
    };

    expect(bytes).toBe(Buffer.byteLength(code));
    expect(code).not.toMatch(/^import /m);
    expect(module.default.tasks[0]?.run()).toBe('2 items');
  });

  it('refuses a package, a built-in and a file that is not there, saying where', async () => {
    const problems = await problemsOf({
      'index.ts':
        'import fs from "node:fs";\nimport lodash from "lodash";\nimport { x } from "./missing";\nexport default { fs, lodash, x };'
    });

    expect(problems.map(({ file, line }) => `${file ?? ''}:${String(line)}`)).toEqual([
      'index.ts:1',
      'index.ts:2',
      'index.ts:3'
    ]);
    expect(problems[0]?.message).toContain('"node:fs" cannot be imported');
    expect(problems[2]?.message).toContain('is not a file');
  });

  /** The project's data is beside its functions, and the one thing outside them code reaches for: it is read, not built in. */
  it('refuses the contract from where it was, naming where it is', async () => {
    const problems = await problemsOf({
      'index.ts':
        "import { defineFunctions } from '@plitzi/sdk-server/functions';\nexport default defineFunctions({ tasks: [] });"
    });

    expect(problems.map(problem => problem.message)).toEqual([
      'The contract is imported from @plitzi/sdk-runtime now, not @plitzi/sdk-server/functions: change the import (`plitzi upgrade` does it in a project)'
    ]);
  });

  it('names the boundary, and ctx.data, for an import that climbs out of functions/', async () => {
    const problems = await problemsOf({
      'index.ts': 'import "./lib/feed";\nexport default {};',
      'lib/feed.ts':
        'import products from "../../data/shop/products.json";\nimport "../../config";\nexport { products };'
    });

    expect(problems.map(({ file }) => file)).toEqual(['lib/feed.ts', 'lib/feed.ts']);
    expect(problems[0]?.message).toContain(
      '"../../data/shop/products.json" is outside functions/: functions import only files under functions/'
    );
    expect(problems[0]?.message).toMatch(/read the space's data with ctx\.data\('shop\/products\.json'\)$/);
    expect(problems[1]?.message).toMatch(/^"\.\.\/\.\.\/config" is outside functions\/: .* ctx\.data\('<file>'\)$/);
  });

  it('refuses importing the data by its alias as it does by its path, naming ctx.data', async () => {
    const problems = await problemsOf({
      'index.ts': 'import posts from "@data/blog/posts.json";\nexport default { posts };'
    });

    expect(problems.map(problem => problem.message)).toEqual([
      "\"@data/blog/posts.json\" is the space's data: functions read it with ctx.data('blog/posts.json') — import it only for its type, typeof import('@data/blog/posts.json')"
    ]);
  });

  it('builds code that types its data by its path too, the alias’s equal: a type is never resolved', async () => {
    const built = await buildFunctions({
      'index.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';
import type { Count } from './lib/count';
export default defineFunctions({ tasks: [{ namespace: 'blog', action: 'count', title: 'Count', params: {}, run: async (): Promise<Count> => 1 }] });
`,
      'lib/count.ts': `type Posts = typeof import('../../data/posts.json');\nexport type Count = Posts['length'];\n`
    });

    expect(built.code).not.toContain('posts.json');
  });

  it('builds code that types its data by the alias: a type is never resolved, nor bundled', async () => {
    const built = await buildFunctions({
      'index.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';
type Posts = typeof import('@data/posts.json');
const count = (posts: Posts): number => posts.length;
export default defineFunctions({ tasks: [{ namespace: 'blog', action: 'count', title: 'Count', params: {}, run: async (_p, ctx) => count((await ctx.data('posts.json')) as Posts) }] });
`
    });

    expect(built.code).not.toContain('@data');
    expect(built.code).toContain('ctx.data("posts.json")');
  });

  it('points at a syntax error in the file it is in', async () => {
    const problems = await problemsOf({
      'index.ts': 'import "./broken";\nexport default {};',
      'broken.ts': 'const = 1;'
    });

    expect(problems[0]).toMatchObject({ file: 'broken.ts', line: 1 });
  });

  it('needs a file at the top of functions/, and paths that stay inside it', async () => {
    const problems = await problemsOf({ 'lib/helper.ts': '', '../escape.ts': '' });

    expect(problems.map(({ message }) => message)).toEqual([
      expect.stringContaining('relative path under functions/'),
      expect.stringContaining('the files at the top of functions/')
    ]);
  });

  // Every domain appended to one index.ts, and four conflicts and three integration tasks were that list.
  describe('a domain a file, with nothing listing them', () => {
    const domain = (namespace: string, extra = '') => `import { defineFunctions } from '@plitzi/sdk-runtime';

export default defineFunctions({
  tasks: [{ namespace: '${namespace}', action: 'list', title: 'List', params: {}, run: () => '${namespace}' }]${extra}
});
`;
    const load = async (source: Record<string, string>) => {
      const { code } = await buildFunctions(source);

      return (
        (await import(`data:text/javascript,${encodeURIComponent(code)}`)) as {
          default: { tasks: { namespace: string; run: () => string }[]; allow?: { hosts: string[] } };
        }
      ).default;
    };

    it('merges every top-level file’s definition — a test, a helper in a folder and a module of types left out', async () => {
      const merged = await load({
        'rooms.ts': domain('rooms', ", allow: { hosts: ['www.youtube.com'] }"),
        'queue.ts': domain('queue', ", allow: { hosts: ['www.youtube.com', 'oembed.example'] }"),
        'types.ts': 'export type Room = { slug: string };',
        'queue.test.ts': "import { test } from 'node:test';",
        'lib/helper.ts': 'export default { tasks: [] };'
      });

      expect(merged.tasks.map(task => task.namespace).sort()).toEqual(['queue', 'rooms']);
      expect(merged.allow?.hosts.sort()).toEqual(['oembed.example', 'www.youtube.com']);
    });

    // A run's testing.ts: a helper of its tests, at the top, reading node:fs — bundled as a definition, every build failed.
    it('leaves out a top-level file that exports no definition, whatever it imports', async () => {
      const merged = await load({
        'rooms.ts': domain('rooms'),
        'testing.ts': "import { readFile } from 'node:fs/promises';\nexport const fixture = () => readFile('x');"
      });

      expect(merged.tasks.map(task => task.namespace)).toEqual(['rooms']);
    });

    it('keeps one index.ts that lists them as it was', async () => {
      const merged = await load({ 'index.ts': INDEX, 'lib/label.ts': 'export const label = () => `ok`;' });

      expect(merged.tasks.map(task => task.namespace)).toEqual(['feed']);
    });

    it('refuses a task two files define, naming both', async () => {
      await expect(load({ 'a.ts': domain('rooms'), 'b.ts': domain('rooms') })).rejects.toThrow(
        'The task rooms.list is defined twice: in a.ts and in b.ts'
      );
    });

    // tasks keyed by name, as routes and jobs are, read as "object is not iterable": nothing an agent could fix by.
    it('refuses tasks that are not a list, and a task without its namespace and action, saying the shape', async () => {
      await expect(
        load({
          'garden.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';
export default defineFunctions({ tasks: { 'garden.tip': { run: async () => 'Water early' } } });`
        })
      ).rejects.toThrow(
        "garden.ts: tasks is a list — defineFunctions({ tasks: [{ namespace: 'garden', action: 'tip', title, params: {}, run }] }), never an object keyed by name"
      );
      await expect(
        load({
          'garden.ts': `import { defineFunctions } from '@plitzi/sdk-runtime';
export default defineFunctions({ tasks: [{ title: 'Tip', params: {}, run: async () => 'x' }] });`
        })
      ).rejects.toThrow('garden.ts: task 1 needs its namespace and action, each a word');
    });

    it('says none when no top-level file exports a definition', async () => {
      await expect(load({ 'types.ts': 'export type Room = { slug: string };' })).rejects.toThrow(
        'Functions are the files at the top of functions/, each exporting its definition by default'
      );
    });
  });

  it('refuses a bundle over the size a runner takes', async () => {
    const problems = await problemsOf({
      'index.ts': `export default ${JSON.stringify('x'.repeat(MAX_FUNCTIONS_BYTES))};`
    });

    expect(problems[0]?.message).toContain('at most');
  });
});
