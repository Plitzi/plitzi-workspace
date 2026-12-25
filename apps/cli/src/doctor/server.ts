import { adviceOfHealth, PROJECT_LAYOUT_CODES } from '@plitzi/sdk-shared/project';

import { sayer } from './types';
import { projectOrigin, readHealth } from '../browser';
import { projectRun } from '../scaffold/packageManager';

import type { Check } from './types';

const say = sayer('server');

/**
 * What the project's running server says is worth changing — a certificate that names an old address, a policy that
 * would stop a plugin — as its terminal does (`serverLog.advise`): most of it is met only as pages are opened, so no
 * reading of the files finds it. Not running is said, never a problem. What the layout check says of the files is its own.
 */
export const checkServer: Check = async ({ root, project }) => {
  if (project.mode === 'client') {
    return [];
  }

  const served = await projectOrigin(root, project);
  if ('problem' in served) {
    return [
      say.info(
        'server-not-running',
        `Not running, so what it finds as pages are opened is not here: ${projectRun('start:dev')}, open the pages, and run doctor again.`
      )
    ];
  }

  return adviceOfHealth(await readHealth(served.origin))
    .filter(({ code }) => !Object.hasOwn(PROJECT_LAYOUT_CODES, code))
    .map(({ code, message, at, fix, file }) =>
      say.warning(code, at === undefined ? message : `${message} — ${at}`, { fix, ...(file ? { file } : {}) })
    );
};
