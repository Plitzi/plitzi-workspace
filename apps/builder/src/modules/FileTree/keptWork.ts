/** Every piece of unsaved work kept, whichever editor's: while there is one, the browser asks before the tab closes. */
const held = new Set<string>();

const askFirst = (event: BeforeUnloadEvent) => event.preventDefault();

/**
 * What is being written in an editor that is not saved as it is typed — functions, data, a skill —, kept while its
 * section is closed: opening another one for a moment threw it away. Kept in this tab alone, by the space and the
 * place it is of (`useKeptKey`).
 */
export const createKeptWork = <T>() => {
  const kept = new Map<string, T>();

  return {
    keep: (key: string, work: T): void => {
      kept.set(key, work);
      if (held.size === 0) {
        window.addEventListener('beforeunload', askFirst);
      }

      held.add(key);
    },
    drop: (key: string): void => {
      kept.delete(key);
      if (held.delete(key) && held.size === 0) {
        window.removeEventListener('beforeunload', askFirst);
      }
    },
    find: (key: string): T | undefined => kept.get(key)
  };
};
