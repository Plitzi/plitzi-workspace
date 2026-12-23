/** What an address's hash names; a hash that does not decode (`#100%`) is taken as it is written. */
export const hashName = (hash: string): string => {
  const written = hash.slice(1);
  try {
    return decodeURIComponent(written);
  } catch {
    return written;
  }
};
