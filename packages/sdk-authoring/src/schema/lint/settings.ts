import { settingProblems } from '@plitzi/sdk-shared/schema';

import type { LintContext } from './context';

/** The space's settings, held to what reads each: one written as another thing is refused, one nothing reads is said. */
export const lintSettings = (ctx: LintContext): void => {
  for (const { code, setting, message } of settingProblems(ctx.schema.settings)) {
    if (code === 'setting-unknown') {
      ctx.warn(code, message, undefined, { setting });
    } else {
      ctx.error(code, message);
    }
  }
};
