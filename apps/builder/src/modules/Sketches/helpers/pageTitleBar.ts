/**
 * A page's title bar is drawn at the screen's size whatever the zoom, never wider than the page shown — but a page
 * zoomed far out is a few pixels wide. Below these widths it gives up what does not fit, most dispensable first: the
 * problems' words (their count stays), the title (a word cut to a letter says nothing; the page's own ground still
 * selects and carries it), then the count (the inspector still lists them). Play always stays, the bar never narrower.
 */
export const TITLE_BAR = { least: 30, problems: 64, title: 72, problemsInWords: 180 } as const;

export type TitleBar = { maxWidth: number; title: boolean; problems: boolean; problemsInWords: boolean };

/** The title bar of a page `screenWidth` pixels wide on the screen. */
export const titleBarOf = (screenWidth: number): TitleBar => ({
  maxWidth: Math.max(screenWidth, TITLE_BAR.least),
  title: screenWidth >= TITLE_BAR.title,
  problems: screenWidth >= TITLE_BAR.problems,
  problemsInWords: screenWidth >= TITLE_BAR.problemsInWords
});
