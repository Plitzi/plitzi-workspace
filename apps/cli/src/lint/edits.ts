import type { SpaceSourceFile } from './types';
import type { TextChange } from '../fix/sourceEdits';
import type TypeScript from 'typescript';

type Ts = typeof TypeScript;

/** Whether a comment sits in the text between two offsets: an edit across it would drop it. */
export const commentBetween = (ts: Ts, text: string, start: number, end: number): boolean => {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, text.slice(start, end));
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (token === ts.SyntaxKind.SingleLineCommentTrivia || token === ts.SyntaxKind.MultiLineCommentTrivia) {
      return true;
    }
  }

  return false;
};

/**
 * An object literal's properties rewritten in place: some given new text, some taken out with the comma that went with
 * them — every other property, and every line between them, as it was. Nothing when a comment sits beside a property
 * taken out (above it, or after it on its line): the comment was about it, and a fix that drops a comment is not one.
 */
export const rewriteProperties = (
  ts: Ts,
  source: SpaceSourceFile,
  object: TypeScript.ObjectLiteralExpression,
  replaced: ReadonlyMap<TypeScript.ObjectLiteralElementLike, string>,
  removed: ReadonlySet<TypeScript.ObjectLiteralElementLike>
): TextChange[] | undefined => {
  const properties = object.properties;
  const changes: TextChange[] = [];
  for (const [index, property] of properties.entries()) {
    const next = properties.at(index + 1);
    const after = next ? next.getFullStart() : object.getEnd() - 1;
    if (removed.has(property)) {
      if (commentBetween(ts, source.text, property.getFullStart(), after)) {
        return undefined;
      }

      const keptAfter = properties.slice(index + 1).some(each => !removed.has(each));
      if (keptAfter && next) {
        changes.push({ start: property.getFullStart(), end: next.getFullStart(), text: '' });
      } else {
        const before = properties.at(index - 1);
        if (index === 0 || !before) {
          return undefined;
        }

        changes.push({ start: before.getEnd(), end: property.getEnd(), text: '' });
      }

      continue;
    }

    const text = replaced.get(property);
    if (text !== undefined) {
      changes.push({ start: property.getStart(source.sourceFile), end: property.getEnd(), text });
    }
  }

  return changes;
};
