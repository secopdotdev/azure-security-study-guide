// Standalone wikilink audit — a pure function of the immutable vault, using the
// same resolver the renderer uses (src/lib/vault.mjs). Deterministic and
// independent of Astro's build/bundle realm, so it can run in CI and Vitest.
// Writes .astro-link-report.json. Never edits the vault.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { notes, resolveLink } from '../lib/vault.mjs';

const WIKILINK = /\[\[([^\]]+?)\]\]/g;

/** Strip fenced + inline code so we don't flag wikilinks inside examples. */
function stripCode(md) {
  return md.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
}

function parseTarget(inner) {
  let rest = inner;
  const pipe = rest.indexOf('|');
  if (pipe !== -1) rest = rest.slice(0, pipe);
  let heading = '';
  const hash = rest.indexOf('#');
  if (hash !== -1) { heading = rest.slice(hash + 1).trim(); rest = rest.slice(0, hash); }
  return { target: rest.trim(), heading };
}

export function auditLinks() {
  /** @type {Record<string, string[]>} */
  const bySource = {};
  let total = 0, resolved = 0, unresolved = 0;

  for (const note of notes) {
    const body = stripCode(matter(readFileSync(note.file, 'utf8')).content);
    for (const m of body.matchAll(WIKILINK)) {
      total++;
      const { target, heading } = parseTarget(m[1]);
      const res = resolveLink(target, heading, note);
      if (res.found) { resolved++; continue; }
      unresolved++;
      (bySource[note.id] ??= []).push(`[[${m[1]}]]`);
    }
  }
  for (const k of Object.keys(bySource)) bySource[k] = [...new Set(bySource[k])].sort();
  return { total, resolved, unresolved, sources: Object.keys(bySource).length, bySource };
}

export function writeLinkReport(outPath) {
  const r = auditLinks();
  writeFileSync(outPath, JSON.stringify({ generatedAt: new Date().toISOString(), ...r }, null, 2) + '\n', 'utf8');
  return r;
}

// CLI: `node src/scripts/link-audit.mjs [--strict]`
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('link-audit.mjs')) {
  const out = join(process.cwd(), '.astro-link-report.json');
  const r = writeLinkReport(out);
  const msg = `wikilinks: ${r.resolved}/${r.total} resolved, ${r.unresolved} unresolved across ${r.sources} note(s)`;
  if (r.unresolved > 0) console.warn(`  ⚠ ${msg} — see .astro-link-report.json`);
  else console.log(`  ✓ ${msg}`);
  if (process.argv.includes('--strict') && r.unresolved > 0) process.exit(1);
}
