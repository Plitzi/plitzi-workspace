/** What a page is called now, when it was renamed: a rename leaves the pages as they were but for one name. */
export const pageRenamedTo = (id: string, before: readonly string[], now: readonly string[]): string | undefined => {
  const at = before.indexOf(id);
  const others = before.every((page, index) => index === at || page === now[index]);

  return at !== -1 && before.length === now.length && others && now[at] !== id ? now[at] : undefined;
};
