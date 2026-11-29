import type { StatusTone } from './StatusBadge';

/** Each state's pill: a tint and its text, in light and dark. */
export const TONE_BADGE_CLASS_NAME: Record<StatusTone, string> = {
  success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300',
  caution: 'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300',
  danger: 'bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300',
  info: 'bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300',
  neutral: 'bg-ui-hover text-ui-fg-muted'
};

/** Each state's colour for words and numbers alone, without a tint behind them. */
export const TONE_TEXT_CLASS_NAME: Record<StatusTone, string> = {
  success: 'text-emerald-700 dark:text-emerald-300',
  caution: 'text-amber-700 dark:text-amber-300',
  danger: 'text-red-700 dark:text-red-300',
  info: 'text-sky-700 dark:text-sky-300',
  neutral: 'text-ui-fg-subtle'
};
