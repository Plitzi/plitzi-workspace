/** The pages a play goes through, by their id: each the canvas shows from the moment the test opens its own. */
export type PagesVisited = {
  /** The test opens its page: what the canvas showed before is none of its — unless it is the page it `stays` on. */
  begin: (stays: string | undefined) => void;
  /** The page the canvas shows now; none where an address leads to no page. */
  at: (page: string | undefined) => void;
  all: () => string[];
};

export const createPagesVisited = (): PagesVisited => {
  const visited = new Set<string>();
  const at = (page: string | undefined) => {
    if (page) {
      visited.add(page);
    }
  };

  return {
    begin: stays => {
      visited.clear();
      at(stays);
    },
    at,
    all: () => [...visited]
  };
};
