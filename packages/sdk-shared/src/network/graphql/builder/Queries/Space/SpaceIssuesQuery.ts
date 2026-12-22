/** A code in plain words, for somebody who builds by hand: what is wrong, then what a visitor meets and what to do. */
export type TSpaceIssueWords = { title: string; text: string };

/** One thing the saved space would render wrong; `elementId` is the element to take someone to, when it has one. */
export type TSpaceIssue = {
  code: string;
  message: string;
  elementId: string | null;
  fixable: boolean;
  /** What to write instead, from the row of its code — Markdown with `code` in backticks; null when it has no row. */
  fix: string | null;
  /** Said first; `message` and `fix` are for whoever writes the space as code. Null when the code has no plain words. */
  plain: TSpaceIssueWords | null;
};

/** A shorter way to the same page — not a problem: the space renders as written. */
export type TSpaceSuggestion = {
  code: string;
  message: string;
  /** The elements it is about — the copies, the buttons. */
  elementIds: string[];
  /** How many elements taking it would save. */
  saves: number;
  /** The short way, from the row of its code — Markdown with `code` in backticks. */
  fix: string | null;
  /** Said first; `message` and `fix` are for whoever writes the space as code. Null when the code has no plain words. */
  plain: TSpaceIssueWords | null;
};

/** `errors` block publishing; `warnings` render, but most likely not as meant; `suggestions` are a shorter way. */
export type TSpaceIssues = { errors: TSpaceIssue[]; warnings: TSpaceIssue[]; suggestions: TSpaceSuggestion[] };

export type TSpaceIssuesQuery = { SpaceIssues: TSpaceIssues | null };

const SpaceIssuesQuery = /* GraphQL */ `
  query SpaceIssuesQuery($environment: String!, $branch: String) {
    SpaceIssues(environment: $environment, branch: $branch) {
      errors {
        code
        message
        elementId
        fixable
        fix
        plain {
          title
          text
        }
      }
      warnings {
        code
        message
        elementId
        fixable
        fix
        plain {
          title
          text
        }
      }
      suggestions {
        code
        message
        elementIds
        saves
        fix
        plain {
          title
          text
        }
      }
    }
  }
`;

export default SpaceIssuesQuery;
