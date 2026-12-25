/// <reference types="vite/client" />

import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

import { nodeLibraryBuild, nodeLibraryDts } from '../sdk-shared/viteBuild.mjs';

const root = new URL('.', import.meta.url).pathname;

export default defineConfig(({ mode }) => ({
  plugins: [dts(nodeLibraryDts)],
  build: nodeLibraryBuild(root, mode)
}));
