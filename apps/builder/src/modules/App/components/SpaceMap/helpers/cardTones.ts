import type { SpaceMapOrigin } from '@plitzi/sdk-authoring';

/** The kinds of card the map draws, each in its own colour — the same hue as its frame, stronger. */
export type CardTone = 'page' | 'runs' | 'alone' | 'reach';

/**
 * Each kind of card's colours, light and dark: its surface, its icon and the swatch the legend shows. A page plain, an
 * action the pages run violet (the colour of a flow's arrow), one that runs on its own blue, what actions reach green —
 * so what a card is reads before its words do.
 */
export const CARD_TONES: Record<CardTone, { label: string; card: string; icon: string; swatch: string }> = {
  page: {
    label: 'A page',
    card: 'bg-ui-panel dark:bg-ui-raised border-ui-line-strong hover:border-ui-fg-subtle',
    icon: 'bg-ui-hover text-ui-fg-muted',
    swatch: 'border-ui-line-strong bg-ui-panel dark:bg-ui-raised'
  },
  runs: {
    label: 'An action that pages run',
    card: 'border-primary-300 bg-primary-50 hover:border-primary-400 dark:border-primary-400/40 dark:bg-primary-400/10 dark:hover:border-primary-400/70',
    icon: 'bg-primary-500 text-white dark:bg-primary-400 dark:text-zinc-950',
    swatch: 'border-primary-300 bg-primary-100 dark:border-primary-400/60 dark:bg-primary-400/25'
  },
  alone: {
    label: 'An action that runs on its own',
    card: 'border-sky-300 bg-sky-50 hover:border-sky-400 dark:border-sky-400/40 dark:bg-sky-400/10 dark:hover:border-sky-400/70',
    icon: 'bg-sky-500 text-white dark:bg-sky-400 dark:text-zinc-950',
    swatch: 'border-sky-300 bg-sky-100 dark:border-sky-400/60 dark:bg-sky-400/25'
  },
  reach: {
    label: 'What actions use',
    card: 'border-emerald-300 bg-emerald-50 hover:border-emerald-400 dark:border-emerald-400/40 dark:bg-emerald-400/10 dark:hover:border-emerald-400/70',
    icon: 'bg-emerald-500 text-white dark:bg-emerald-400 dark:text-zinc-950',
    swatch: 'border-emerald-300 bg-emerald-100 dark:border-emerald-400/60 dark:bg-emerald-400/25'
  }
};

/** An action's card colour, by how it starts: what the pages run, or what runs on its own. */
export const toneOfOrigin = (origin: SpaceMapOrigin): CardTone =>
  origin === 'pages' || origin === 'data' ? 'runs' : 'alone';

/** How each way an action starts is drawn — on its card and on its frame alike. */
export const ORIGIN_ICONS: Record<SpaceMapOrigin, string> = {
  pages: 'fa-solid fa-bolt',
  data: 'fa-solid fa-server',
  schedule: 'fa-regular fa-clock',
  webhook: 'fa-solid fa-plug-circle-bolt',
  hook: 'fa-regular fa-bell',
  custom: 'fa-solid fa-gears',
  unused: 'fa-regular fa-circle-pause'
};
