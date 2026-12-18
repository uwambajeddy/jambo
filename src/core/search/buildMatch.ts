/**
 * Turns what someone types into an FTS5 MATCH expression (blueprint Section 6).
 *
 * Every word must match; the last word also matches as a prefix, so results appear while the
 * word is still being typed. Words are letters and digits only, each quoted, so punctuation and
 * FTS5 syntax in the input can never change the query. The pack's tokenizer folds case and
 * diacritics, so "Lumière" and "lumiere" find the same verses.
 *
 * Returns null when there is nothing worth searching: no words, or a single character.
 */
export function buildMatch(input: string): string | null {
  const words = (input.match(/[\p{L}\p{N}]+/gu) ?? []).map((w) => w.toLowerCase());
  if (words.length === 0 || input.trim().length < 2) return null;
  return words.map((w, i) => (i === words.length - 1 ? `"${w}"*` : `"${w}"`)).join(' AND ');
}
