import { expect, test } from '../../../fixtures';
import { createProject, installPublishedCli, plitzi, serveProject } from '../../../helpers/createdProjects';

/**
 * A project `plitzi create` writes starts healthy, whatever it starts as: `plitzi doctor`, asked while its server runs
 * and its pages have been opened, finds nothing. What it holds went wrong without a word — a template that left out a
 * file its space imports made projects that never started, for forty releases. That each authors with no warning and no
 * suggestion is `apps/cli`'s `scaffold/healthy.test.ts`.
 */

/** Each template, and the addresses of its pages. */
const TEMPLATES = { welcome: ['/'], blank: ['/'], catalog: ['/', '/products', '/products/desk-lamp'] };

/** What the doctor says of a project, but of its packages: linked to the workspace's here, never installed. */
const foundBy = async (dir: string, port?: number): Promise<string[]> => {
  const { output } = await plitzi(['doctor', '--json'], dir, port === undefined ? {} : { PORT: String(port) });
  const { findings } = JSON.parse(output) as {
    findings: { area: string; severity: string; code: string; message: string }[];
  };

  return findings
    .filter(({ area, severity }) => area !== 'packages' && severity !== 'info')
    .map(({ area, code, message }) => `${area}/${code}: ${message}`);
};

test.describe('a new project', () => {
  // One after another, in one worker: they share the CLI installed for them.
  test.describe.configure({ mode: 'default' });
  test.beforeAll(installPublishedCli);

  for (const [template, addresses] of Object.entries(TEMPLATES)) {
    test(`is healthy — ${template}, with a server`, async ({ page, request }) => {
      const dir = await createProject('server', template);
      const project = await serveProject(dir);
      try {
        for (const address of addresses) {
          const response = await page.goto(`${project.origin}${address}`, { waitUntil: 'networkidle' });

          expect(response?.status(), address).toBe(200);
        }

        const picture = await request.get(`${project.origin}/assets/share.png`);

        expect(picture.headers()['content-type']).toBe('image/png');
        // Read by the doctor from the server that runs, so said by none: that it was reached is checked with it.
        expect(await (await request.get(`${project.origin}/health`)).json()).toMatchObject({ advice: [] });
        expect(await foundBy(dir, project.port)).toEqual([]);
        expect(project.said()).not.toContain('Fix: ');
        // Left before the server stops: the page listens to it while developing, and a stream cut is an error it logs.
        await page.goto('about:blank');
      } finally {
        await project.stop();
      }
    });

    test(`is healthy — ${template}, in the browser alone`, async () => {
      expect(await foundBy(await createProject('client', template))).toEqual([]);
    });
  }
});
