// Normalization for wikilink resolution. The vault links to notes by filename,
// by frontmatter title, by `aliases`, and by several ad-hoc numeric-slug schemes
// (e.g. `30-Data-Storage-KeyVault`). We normalize all of these to a single
// comparable key so the resolver can match across schemes.

/**
 * Lowercase, strip diacritics, replace em/en dashes and punctuation with spaces,
 * drop a leading numeric file-order prefix (e.g. "01-", "30-"), collapse ws.
 * @param {string} input
 * @returns {string}
 */
export function normalizeKey(input) {
  if (!input) return '';
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip combining diacritics
    .toLowerCase()
    .replace(/[—–‒]/g, ' ') // em/en/figure dash -> space
    .replace(/^\s*\d{1,3}[-_.\s]+/, '') // leading numeric order prefix
    .replace(/[^a-z0-9]+/g, ' ') // any other punctuation -> space
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * A looser key that also removes common tier suffixes the vault appends in links
 * ("— Full Guide", "— Cheat", "— High-ROI"), so a title-with-suffix can still
 * match the underlying note when no exact alias exists.
 * @param {string} input
 * @returns {string}
 */
export function normalizeLoose(input) {
  return normalizeKey(input)
    .replace(/\b(full guide|full|cheat sheet|cheat|high roi|high-roi)\b/g, '')
    .trim()
    .replace(/\s+/g, ' ');
}
