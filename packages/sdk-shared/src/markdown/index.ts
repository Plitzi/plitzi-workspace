/**
 * What Plitzi reads of a Markdown document's syntax tree, for whoever draws one — the SDK's `MarkdownDocument` and
 * plitzi-ui's `Markdown`: its words, its headings' ids and its fenced code. Server-safe: no React, no Markdown library.
 */
export * from './fencedCode';
export * from './hastText';
export * from './rehypeHeadingAnchors';
