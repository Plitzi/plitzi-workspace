import fs from 'node:fs/promises';
import path from 'node:path';

import ts from 'typescript';
import { afterAll, describe, expect, it } from 'vitest';

import { CREATE_TEMPLATES, scaffold } from '.';

import type { CreateAnswers } from './types';

/**
 * A new project passes its own `typecheck`, against the packages as they are here: a type the SDK changed broke the
 * entry point `create` writes, and the first thing a newcomer's `verify` said was an error in a file they had not
 * touched. Written inside this package, whose `node_modules` the project's imports resolve from, and read by the
 * packages' sources — the SDK's named here, its `exports` having no `@plitzi/source` — so it needs no build.
 */
const ROOT = path.resolve(import.meta.dirname, '../../tmp/typechecks');
const SDK_SOURCE = path.resolve(import.meta.dirname, '../../../sdk/src/index.tsx');

/** Files read once for every project: they share all but their own. */
const parsed = new Map<string, ts.SourceFile | undefined>();
const hostOf = (options: ts.CompilerOptions): ts.CompilerHost => {
  const host = ts.createCompilerHost(options);

  return {
    ...host,
    getSourceFile: (file, version) => {
      if (!parsed.has(file)) {
        parsed.set(file, host.getSourceFile(file, version));
      }

      return parsed.get(file);
    }
  };
};

const answers = (over: Partial<CreateAnswers>): CreateAnswers => ({
  name: 'demo',
  mode: 'server',
  source: 'local',
  key: '',
  environment: 'main',
  packageManager: 'npm',
  ...over
});

const errorsOf = async (project: CreateAnswers): Promise<string[]> => {
  const dir = path.join(ROOT, `${project.mode}-${project.source}-${project.template ?? 'welcome'}`);
  const files = scaffold(project);
  for (const [file, contents] of Object.entries(files)) {
    const to = path.join(dir, file);
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.writeFile(to, contents);
  }

  const config = ts.getParsedCommandLineOfConfigFile(
    path.join(dir, 'tsconfig.json'),
    { customConditions: ['@plitzi/source'] },
    { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => undefined }
  );
  if (!config) {
    return ['no tsconfig.json'];
  }

  const options = { ...config.options, paths: { ...config.options.paths, '@plitzi/plitzi-sdk': [SDK_SOURCE] } };

  // Its own files alone: a package's sources are held to their own rules, in their own typecheck.
  return ts
    .getPreEmitDiagnostics(ts.createProgram(config.fileNames, options, hostOf(options)))
    .filter(({ file }) => file === undefined || file.fileName.startsWith(dir))
    .map(({ file, messageText }) =>
      [file && path.relative(dir, file.fileName), ts.flattenDiagnosticMessageText(messageText, '\n')].join(': ')
    );
};

afterAll(() => fs.rm(ROOT, { recursive: true, force: true }));

describe('a new project', () => {
  const projects: Partial<CreateAnswers>[] = [
    { mode: 'client', source: 'cloud' },
    ...(['client', 'server'] as const).flatMap(mode => CREATE_TEMPLATES.map(template => ({ mode, template })))
  ];
  for (const project of projects) {
    it(`typechecks as it is written — ${Object.values(project).join(', ')}`, { timeout: 60_000 }, async () => {
      expect(await errorsOf(answers(project))).toEqual([]);
    });
  }
});
