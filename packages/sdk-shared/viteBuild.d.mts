import type { BuildOptions } from 'vite';
import type { PluginOptions } from 'vite-plugin-dts';

export declare const skipUnchangedDts: (filePath: string, content: string) => false | undefined;
export declare const nodeLibraryDts: PluginOptions;
export declare const nodeLibraryBuild: (root: string, mode: string) => BuildOptions;
