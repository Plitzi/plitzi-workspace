import { useMemo } from 'react';

import {
  SpaceRefusedError,
  authorSnippet,
  sketchLinkTargetsOf,
  sketchPageToSnippet,
  sketchSpaceClassesOf
} from '@plitzi/sdk-authoring';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import { authoringIn, freeHoldersOf, previewStyleOf } from '../helpers/convert';

import type { SketchConversion, SketchConvertOptions, SketchConvertPart, SketchLayout } from '@plitzi/sdk-authoring';
import type { Schema, Snippet, Style } from '@plitzi/sdk-shared';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type ConversionChoice = {
  name: string;
  parts: readonly SketchConvertPart[];
  layers: readonly string[];
  layouts: Readonly<Record<string, SketchLayout>>;
  /** The tokens tried that the person takes, by name: the preview is drawn with them. */
  tries: Readonly<Record<string, string>>;
};

export type Conversion = {
  conversion: SketchConversion;
  /** What every page of this sketch converts against: the space's classes and tokens, the pages already made. */
  against: Pick<SketchConvertOptions, 'spaceClasses' | 'spaceVariables' | 'linkTargets'>;
  holders: { id: string; label: string }[];
  /** As authoring writes it, with what it says of it — or why it will not. */
  authored?: { snippet: Snippet; warnings: { code: string; message: string }[] };
  refusal?: string;
  preview?: { schema: Schema; style: Style; definition: { rootId: string } };
};

/**
 * A sketch's page as it would convert with what the person chose — mapped and laid out by sdk-authoring against the
 * space as this builder holds it (its classes, its tokens, the pages its other sketch pages became), written as
 * authoring writes it, and drawn with the space's own style.
 */
const useConversion = (page: SketchPage, pages: Record<string, SketchPage>, choice: ConversionChoice): Conversion => {
  const [[style, spacePages = []]] = useBuilderStore(['style', 'schema.pages']);
  const spaceClasses = useMemo(() => sketchSpaceClassesOf(style.platform), [style.platform]);
  const linkTargets = useMemo(() => sketchLinkTargetsOf(pages, new Set(spacePages)), [pages, spacePages]);

  const conversion = useMemo(
    () =>
      sketchPageToSnippet(page, {
        name: choice.name || page.title,
        parts: choice.parts,
        layers: choice.layers,
        layouts: choice.layouts,
        spaceClasses,
        spaceVariables: style.variables,
        linkTargets
      }),
    [choice.layers, choice.layouts, choice.name, choice.parts, linkTargets, page, spaceClasses, style.variables]
  );

  const written = useMemo(() => {
    try {
      const { snippet, warnings } = authorSnippet(conversion.snippet, authoringIn({ platform: style.platform }));

      return {
        authored: {
          snippet,
          // A link to a page the snippet alone does not hold is said by authoring; the space holds it.
          warnings: warnings
            .filter(warning => warning.code !== 'page-path-unknown')
            .map(warning => ({ code: warning.code, message: warning.message }))
        }
      };
    } catch (error) {
      return { refusal: error instanceof SpaceRefusedError ? error.message : String(error) };
    }
  }, [conversion.snippet, style.platform]);

  const preview = useMemo(() => {
    if (!written.authored) {
      return undefined;
    }

    const { snippet } = written.authored;

    return {
      schema: { ...EMPTY_SCHEMA.schema, flat: snippet.schema.flat, variables: snippet.schema.variables },
      style: previewStyleOf(style, snippet.style, choice.tries),
      definition: { rootId: snippet.definition.baseElementId }
    };
  }, [choice.tries, style, written.authored]);

  const holders = useMemo(() => freeHoldersOf(page, choice.layers), [choice.layers, page]);

  const against = useMemo(
    () => ({ spaceClasses, spaceVariables: style.variables, linkTargets }),
    [linkTargets, spaceClasses, style.variables]
  );

  return { conversion, against, holders, ...written, ...(preview ? { preview } : {}) };
};

export default useConversion;
