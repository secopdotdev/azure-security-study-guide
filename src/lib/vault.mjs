// Build-time vault model: reads the immutable Obsidian vault, derives the
// canonical IA (8 unit nodes + Cheat + High-ROI + Appendix + Hub), and builds
// the alias + heading indices the wikilink resolver needs. Pure read-only —
// nothing here ever writes back to obsidian/.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import matter from 'gray-matter';
import GithubSlugger from 'github-slugger';
import { normalizeKey, normalizeLoose } from './normalize.mjs';

// Anchor to the project root (stable across dev / check / bundled build) rather
// than the module URL, which moves when Astro bundles this file into dist/.
const VAULT = join(process.cwd(), 'obsidian');

/** @typedef {'hub'|'cheat'|'high-roi'|'appendix'|'full'} Tier */
/**
 * @typedef {Object} Note
 * @property {string} id            collection id, e.g. "03-Full-Guide/01-identity-access-foundations"
 * @property {string} file          absolute path
 * @property {Tier}   tier
 * @property {string} title
 * @property {string[]} aliases
 * @property {string} url           canonical site URL (trailing slash)
 * @property {string} navLabel
 * @property {number} order         sort order in the rail
 * @property {number|null} unit      1..8 for full-guide nodes, else null
 * @property {string[]} headingSlugs
 */

function walk(dir) {
  /** @type {string[]} */
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.md')) out.push(p);
  }
  return out;
}

/** Map a vault file (relative id) to its place in the IA. */
function classify(id, frontmatter) {
  const fm = frontmatter ?? {};
  const title = typeof fm.title === 'string' ? fm.title : id;
  if (id === '00-Strategy-and-Map') return { tier: 'hub', url: '/', navLabel: 'Strategy & Map', order: 0, unit: null };
  if (id === '01-Cheat-Sheet') return { tier: 'cheat', url: '/cheat/', navLabel: 'Cheat Sheet', order: 90, unit: null };
  if (id === '02-High-ROI-Explanations') return { tier: 'high-roi', url: '/high-roi/', navLabel: 'High-ROI Explanations', order: 91, unit: null };
  if (id === '99-Appendix') return { tier: 'appendix', url: '/appendix/', navLabel: 'Appendix & Exam Index', order: 99, unit: null };
  const full = id.match(/03-Full-Guide\/(\d{2})-/);
  if (full) {
    const n = Number(full[1]);
    return { tier: 'full', url: `/units/${full[1]}/`, navLabel: title.replace(/\s+—\s+Full Guide$/i, ''), order: n, unit: n };
  }
  return { tier: 'full', url: `/notes/${id.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}/`, navLabel: title, order: 50, unit: null };
}

function build() {
  /** @type {Note[]} */
  const notes = [];
  for (const file of walk(VAULT)) {
    const id = relative(VAULT, file).split(sep).join('/').replace(/\.md$/, '');
    const raw = readFileSync(file, 'utf8');
    const { data, content } = matter(raw);
    const cls = classify(id, data);
    const slugger = new GithubSlugger();
    const headingSlugs = [];
    for (const m of content.matchAll(/^#{1,6}\s+(.+?)\s*$/gm)) {
      headingSlugs.push(slugger.slug(m[1].replace(/[*_`]/g, '')));
    }
    notes.push({
      id, file,
      tier: cls.tier,
      title: typeof data.title === 'string' ? data.title : id,
      aliases: Array.isArray(data.aliases) ? data.aliases.filter((a) => typeof a === 'string') : [],
      url: cls.url, navLabel: cls.navLabel, order: cls.order, unit: cls.unit,
      headingSlugs,
    });
  }
  notes.sort((a, b) => a.order - b.order);

  // Alias index: normalized key -> note. First writer wins on collision so that
  // exact filenames/titles outrank looser aliases.
  /** @type {Map<string, Note>} */
  const exact = new Map();
  /** @type {Map<string, Note>} */
  const loose = new Map();
  const add = (map, key, note) => { if (key && !map.has(key)) map.set(key, note); };
  for (const n of notes) {
    const base = n.id.split('/').pop() ?? n.id;
    for (const k of [n.id, base, n.title, ...n.aliases]) add(exact, normalizeKey(k), n);
    for (const k of [base, n.title, ...n.aliases]) add(loose, normalizeLoose(k), n);
  }

  return { notes, exact, loose };
}

const model = build();
export const notes = model.notes;

/** Slugify a heading the same way GithubSlugger does (per-call, fresh counter). */
export function headingSlug(text) {
  return new GithubSlugger().slug(String(text).replace(/[*_`]/g, ''));
}

/**
 * Resolve a wikilink target (+ optional heading) to a site URL.
 * @param {string} target  the part before any '#'; '' means same-document
 * @param {string} heading the part after '#', already trimmed (may be '')
 * @param {Note|undefined} current the note the link appears in (for same-doc links)
 * @returns {{ found: boolean, url: string|null, note: Note|null }}
 */
export function resolveLink(target, heading, current) {
  const t = (target ?? '').trim();
  if (!t) {
    // Same-document heading link: [[#Some Heading|label]]
    if (current && heading) return { found: true, url: `${current.url}#${headingSlug(heading)}`, note: current };
    return { found: false, url: null, note: null };
  }
  const note = model.exact.get(normalizeKey(t)) ?? model.loose.get(normalizeLoose(t)) ?? null;
  if (!note) return { found: false, url: null, note: null };
  const url = heading ? `${note.url}#${headingSlug(heading)}` : note.url;
  return { found: true, url, note };
}
