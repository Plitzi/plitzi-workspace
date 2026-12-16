import { isMaintenancePage, isNotFoundPage, isUnavailablePage, pageFolderOf } from '@plitzi/sdk-shared/navigation';

import type { PageReviewStatus } from '@plitzi/sdk-shared/reviews';

/** What a row of the Pages panel is, in its icon: which one, its colour where it stands apart, and its words. */
export type PageMark = {
  icon: string;
  title: string;
  /** Said to a screen reader too: a page of its own kind, not one more page. */
  special: boolean;
  /** Its colour while it is not the row open; none where it is drawn as any row. */
  className?: string;
};

/**
 * A layout, the space's home, the page of every address nobody answers (404), the page visitors are drawn while the
 * space is under maintenance, the page drawn in a page's place when the space cannot be served, or a page.
 */
export const pageMarkOf = (type: string, attributes: Record<string, unknown>): PageMark => {
  if (type === 'layoutContainer') {
    return { icon: 'fa-solid fa-border-all', title: 'Layout', special: false };
  }

  if (attributes.default === true) {
    return { icon: 'fas fa-home', title: 'Page', special: false };
  }

  if (isNotFoundPage(attributes)) {
    return {
      icon: 'fa-solid fa-file-circle-question',
      title: pageFolderOf(attributes)
        ? 'The 404 page of its folder: every address in it no other page answers lands here, sent with status 404'
        : 'The 404 page: every address no other page answers lands here, sent with status 404',
      special: true,
      className: 'text-amber-600 dark:text-amber-400'
    };
  }

  if (isMaintenancePage(attributes)) {
    return {
      icon: 'fa-solid fa-screwdriver-wrench',
      title:
        'The maintenance page: while the space is under maintenance its visitors land here at every address, sent with status 503',
      special: true,
      className: 'text-sky-600 dark:text-sky-400'
    };
  }

  if (isUnavailablePage(attributes)) {
    return {
      icon: 'fa-solid fa-plug-circle-exclamation',
      title:
        'The unavailable page: drawn in a page’s place, sent with status 503, when the space cannot be served — in the cases its settings choose',
      special: true,
      className: 'text-red-600 dark:text-red-400'
    };
  }

  return { icon: 'fa-solid fa-file', title: 'Page', special: false };
};

/**
 * What a page's review mark says, and that it opens the review: as approved, in review, or changed since — for the
 * environment whose publishing asks the approval, a snapshot's review (a branch's never marks the draft's pages).
 */
export const reviewMarkSaid = (status: PageReviewStatus, environment: string | undefined, waiting: boolean): string => {
  const forWhere = environment ? ` for ${environment}` : '';
  switch (status) {
    case 'approved':
      return `As the version approved${forWhere} has it — open its review`;
    case 'in-review':
      return `As the version in review${forWhere} has it — open its review`;
    case 'draft':
      return `Changed since the version ${waiting ? 'in review' : 'approved'}${forWhere} — open its review`;
  }
};

/** Where a page stands toward its review, as a mark beside its name: approved, in review, or changed since. */
export const REVIEW_MARK: Readonly<Record<PageReviewStatus, { icon: string; title: string; className: string }>> = {
  approved: {
    icon: 'fa-solid fa-circle-check',
    title: 'As the approved version has it',
    className: 'text-emerald-600 dark:text-emerald-400'
  },
  'in-review': {
    icon: 'fa-solid fa-hourglass-half',
    title: 'In review: as the version waiting for approval has it',
    className: 'text-amber-600 dark:text-amber-400'
  },
  draft: {
    icon: 'fa-solid fa-pen',
    title: 'Changed since the version approved or in review',
    className: 'text-ui-fg-subtle'
  }
};
