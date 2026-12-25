import { serverLog } from '@plitzi/sdk-kernel/log';

/**
 * Says that a server which is not developing is rendering with React's development build.
 *
 * React picks its build from `NODE_ENV` when it is first imported, not from anything a server is configured with, so
 * `devMode: false` without `NODE_ENV=production` renders every page with the development build — measured at about 40%
 * fewer pages a second. An `error` because it is the only level a production server shows, and a deployment that
 * never sees this line never learns why it needs twice the CPU. A server somebody is developing with may say
 * `devMode: false` too, and there `NODE_ENV=production` is no answer: the fix names both.
 */
export const reportReactBuild = (devMode: boolean | undefined, nodeEnv = process.env.NODE_ENV): void => {
  if (devMode || nodeEnv === 'production') {
    return;
  }

  serverLog.advise(
    'server',
    {
      code: 'react-development-build',
      message: `devMode is off and NODE_ENV is ${nodeEnv === undefined ? 'unset' : `"${nodeEnv}"`}: React renders with its development build, which is slower`,
      fix: 'Deployed, start the process with NODE_ENV=production; while developing, leave devMode out of the server options'
    },
    'error'
  );
};
