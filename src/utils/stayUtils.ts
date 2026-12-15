/**
 * Removes nightly or multi-night suffixes like "(Night 1)" or "(2 Nights)" from a stay title.
 */
export const stripStayNightSuffix = (title: string): string =>
  title.replace(/\s*\((?:Night\s*\d+|2\s*Nights|3\s*Nights|\d+\s*Nights)[^)]*\)/i, '').trim();
