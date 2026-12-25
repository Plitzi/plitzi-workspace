import fs from 'node:fs/promises';
import path from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { authorSpace } from '@plitzi/sdk-authoring';
import { projectSpaceAt } from '@plitzi/sdk-authoring/node';

import { CREATE_TEMPLATES, scaffold, scaffoldPictures } from '.';
import { SHARE_IMAGE } from './shareImage';
import { writeFiles } from '../commands/shared/terminal';

import type { CreateAnswers } from './types';

/**
 * A new project starts healthy: its terminal lists what to improve, and a list that starts with things its owner never
 * wrote teaches them to skip it. Written inside this package, whose `node_modules` the project's imports resolve from.
 */
const ROOT = path.resolve(import.meta.dirname, '../../tmp/healthy');

const answers = (over: Partial<CreateAnswers>): CreateAnswers => ({
  name: 'demo',
  mode: 'server',
  source: 'local',
  key: '',
  environment: 'main',
  packageManager: 'npm',
  ...over
});

afterAll(() => fs.rm(ROOT, { recursive: true, force: true }));

describe('a new project', () => {
  for (const mode of ['server', 'client'] as const) {
    for (const template of CREATE_TEMPLATES) {
      it(`has nothing to fix nor to improve — ${template}, ${mode}`, async () => {
        const project = answers({ mode, template });
        const dir = path.join(ROOT, `${template}-${mode}`);
        await writeFiles(dir, { ...scaffold(project), ...scaffoldPictures(project) });

        const { space, authoring } = await projectSpaceAt(dir);
        const { warnings, suggestions, schema } = authorSpace(space, authoring);

        expect({ warnings, suggestions }).toEqual({ warnings: [], suggestions: [] });
        // The picture its links show is a file it has: named and missing, each link would show a broken one.
        expect(schema.settings.shareImage).toBe(SHARE_IMAGE);
        await expect(fs.access(path.join(dir, 'public', SHARE_IMAGE))).resolves.toBeUndefined();
      });
    }
  }

  it('brings no picture where the space has its own: read from Plitzi, or made from a space there', () => {
    expect(scaffoldPictures(answers({ source: 'cloud', key: 'k' }))).toEqual({});
    expect(scaffoldPictures(answers({ fromSpace: true }))).toEqual({});
  });
});
