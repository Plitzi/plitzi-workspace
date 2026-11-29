/**
 * What the system's picker opens on: the colour when it is a hex it can show (`#abc` widened), black otherwise — a
 * token or a name stays as typed in the field beside it.
 */
export const pickerValueOf = (value: string): string => {
  const hex = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(hex)) {
    return hex.toLowerCase();
  }

  if (/^#[0-9a-f]{3}$/i.test(hex)) {
    return `#${hex.slice(1).replace(/./g, digit => digit + digit)}`.toLowerCase();
  }

  return '#000000';
};
