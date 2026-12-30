import fs from 'node:fs/promises';
import path from 'node:path';

import chalk from 'chalk';

import { RUNTIME_DIR, RUNTIME_ENTRY } from '../../scaffold/paths';
import { findProject } from '../project/existingProject';
import { projectFormatter } from '../project/projectFormatter';
import { scriptsOf } from '../project/scaffoldRecord';
import { filesWouldWrite, sayDryRun } from '../shared/dryRun';
import { fail, writeFiles } from '../shared/terminal';

import type { DryRunOptions } from '../shared/dryRun';

/**
 * `plitzi runtime add`: the space's runtime — its own server code, run as a process of its own beside the space on the
 * platform (`plitzi space push runtime`) — written where the project's server runs it too (`src/runtime/index.ts`), so what
 * is pushed is what was tried. Only in a server-mode project: a project with no server has nothing to run it in.
 */

export interface AddRuntimeOptions extends DryRunOptions {
  force?: boolean;
}

const RUNTIME_MODULE = `import { defineRuntime } from '@plitzi/sdk-runtime';

/**
 * The space's runtime: its own server code, run as a process of its own beside the space on Plitzi (\`plitzi space push
 * runtime\`), and in this project's server while developing (\`npm start\`). \`start\` is handed its variables — set with
 * \`plitzi runtime vars set\` on the platform, this process's environment here — and answers what it serves:
 *
 * - \`endpoints\`: paths it answers on the space's own host, each with everything beneath it.
 * - \`functions\`: tasks a server action's steps run, and routes under \`/fn/\` (\`defineFunctions\`).
 * - \`close\`: what to close of what \`start\` opened.
 *
 * A file per part beside this one, as it grows.
 */
export default defineRuntime({
  start: () => ({
    endpoints: {
      '/hello': () => Response.json({ hello: 'from the runtime' })
    }
  })
});
`;

/** The scripts of the project's own that watch folders they name: the CLI's (`plitzi-server dev`) watch the runtime. */
const watchingWithoutRuntime = async (root: string): Promise<{ name: string; command: string }[]> => {
  const scripts = scriptsOf(await fs.readFile(path.join(root, 'package.json'), 'utf-8'));

  return Object.entries(scripts)
    .filter(([, command]) => /(?:^|\s)--watch/.test(command) && !/\bplitzi-server\b/.test(command))
    .filter(([, command]) => !command.includes(RUNTIME_DIR))
    .map(([name, command]) => ({ name, command }));
};

const addRuntime = async (options: AddRuntimeOptions): Promise<void> => {
  const project = await findProject(process.cwd());
  const plitzi = project?.plitzi?.kind === 'project' ? project.plitzi : undefined;
  if (!project || !plitzi) {
    fail('not-a-project', 'plitzi runtime add adds to a project plitzi create wrote, and this is not one.');

    return;
  }

  if (plitzi.mode !== 'server') {
    fail(
      'not-a-project',
      'A runtime runs beside a server, and this project has none (`--mode client`): its code would run nowhere here.'
    );

    return;
  }

  const target = path.join(project.root, RUNTIME_ENTRY);
  const exists = await fs.access(target).then(
    () => true,
    () => false
  );
  if (exists && !options.force) {
    fail('exists', `${RUNTIME_ENTRY} is already there: it is the project's runtime. Pass --force to write over it.`);

    return;
  }

  const format = await projectFormatter(project.root);
  const module = await format(RUNTIME_ENTRY, RUNTIME_MODULE);

  if (options.dryRun) {
    sayDryRun('plitzi runtime add', await filesWouldWrite(project.root, [RUNTIME_ENTRY]));

    return;
  }

  await writeFiles(project.root, { [RUNTIME_ENTRY]: module });

  console.log(chalk.green(`\n${RUNTIME_ENTRY} — the space's runtime`));
  console.log(
    '\nThe server runs it — `/hello` answers on this project — and `plitzi space push runtime` sends it to the space: ' +
      'the same module, tried here before it goes. One already running takes it when it is started again.'
  );
  for (const { name, command } of await watchingWithoutRuntime(project.root)) {
    console.log(
      chalk.yellow(
        `\n${name} is yours ("${command}"): add --watch-path=./${RUNTIME_DIR} to it, for a save to the runtime to restart the server.`
      )
    );
  }

  console.log('');
};

export default addRuntime;
