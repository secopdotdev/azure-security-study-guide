// Build-time topic extractor — parses §B of the appendix
// (99-Appendix.md) into the AZ-500/SC-100 topic coverage map, read-only.
// Emits src/generated/objectives.json for the self-assessment surface.
// This is NOT generated exam content: it surfaces the *authored* topic list
// (our own titles, not Microsoft's objective wording) for self-rating.
// Mirrors card-extract.mjs; the --strict gate fails the build if the parsed
// totals drift from the appendix's own asserted 32 AZ-500 + 36 SC-100.

import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import matter from 'gray-matter';

/** The appendix asserts these counts; the build gate holds the parser to them. */
export const EXPECTED = { 'AZ-500': 32, 'SC-100': 36 };

const APPENDIX = join(process.cwd(), 'obsidian', '99-Appendix.md');

function stableId(exam, unit, text) {
  return createHash('sha256').update(`${exam}\n${unit}\n${text}`).digest('hex').slice(0, 12);
}

/**
 * Parse the objective coverage map out of the appendix markdown.
 * @param {string} markdown  the appendix body (frontmatter already stripped)
 * @returns {{ objectives: object[], counts: object, mismatches: string[] }}
 */
export function parseObjectives(markdown) {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');

  /** @type {object[]} */
  const objectives = [];
  /** @type {string[]} */
  const mismatches = [];

  let inSectionB = false;
  /** @type {'AZ-500'|'SC-100'|null} */
  let exam = null;
  /** @type {number|null} */
  let unit = null;
  let declaredUnitCount = 0;
  let parsedUnitCount = 0;

  const flushUnit = () => {
    if (exam && unit != null && declaredUnitCount !== parsedUnitCount) {
      mismatches.push(`${exam} Unit ${unit}: heading says ${declaredUnitCount}, parsed ${parsedUnitCount}`);
    }
    parsedUnitCount = 0;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();

    // Section boundaries (## …). §B is the coverage map; §C ends it.
    const h2 = line.match(/^##\s+([A-Z])\.\s/);
    if (h2) {
      flushUnit();
      unit = null;
      inSectionB = h2[1] === 'B';
      if (!inSectionB) exam = null;
      continue;
    }
    if (!inSectionB) continue;

    // Exam subsection (### AZ-500 objective → unit / ### SC-100 objective → unit).
    const h3 = line.match(/^###\s+(AZ-500|SC-100)\s+objective/);
    if (h3) {
      flushUnit();
      exam = /** @type {'AZ-500'|'SC-100'} */ (h3[1]);
      unit = null;
      continue;
    }

    // Per-unit heading (#### [[target|Unit N — …]] (count), or [[Unit N — …]]).
    const h4 = line.match(/^####\s+\[\[(?:[^\]|]*\|)?Unit\s+(\d+)\b[^\]]*\]\]\s*\((\d+)\)/);
    if (h4) {
      flushUnit();
      unit = Number(h4[1]);
      declaredUnitCount = Number(h4[2]);
      continue;
    }

    // Objective bullet under an active exam + unit.
    if (exam && unit != null) {
      const bullet = line.match(/^-\s+(.*\S)\s*$/);
      if (bullet) {
        const text = bullet[1].trim();
        parsedUnitCount++;
        objectives.push({
          id: stableId(exam, unit, text),
          exam,
          unit,
          unitUrl: `/units/${String(unit).padStart(2, '0')}/`,
          text,
        });
      }
    }
  }
  flushUnit();

  // Tally.
  const counts = { 'AZ-500': 0, 'SC-100': 0, byUnit: /** @type {Record<string, object>} */ ({}) };
  for (const o of objectives) {
    counts[o.exam]++;
    const u = String(o.unit);
    counts.byUnit[u] ??= { 'AZ-500': 0, 'SC-100': 0 };
    counts.byUnit[u][o.exam]++;
  }

  return { objectives, counts, mismatches };
}

/** Parse the real appendix file. Read-only. */
export function extractObjectives() {
  const { content } = matter(readFileSync(APPENDIX, 'utf8'));
  const { objectives, counts, mismatches } = parseObjectives(content);
  return { generatedAt: new Date().toISOString(), total: objectives.length, counts, objectives, mismatches };
}

export function writeObjectives(outPath) {
  mkdirSync(dirname(outPath), { recursive: true });
  const result = extractObjectives();
  // mismatches are a build-time signal only; don't ship them to the client.
  const { mismatches, ...shipped } = result;
  writeFileSync(outPath, JSON.stringify(shipped, null, 2) + '\n', 'utf8');
  return result;
}

// CLI: `node src/scripts/objectives-extract.mjs [--strict]`
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('objectives-extract.mjs')) {
  const out = join(process.cwd(), 'src', 'generated', 'objectives.json');
  const r = writeObjectives(out);
  const az = r.counts['AZ-500'];
  const sc = r.counts['SC-100'];
  const drift = az !== EXPECTED['AZ-500'] || sc !== EXPECTED['SC-100'] || r.mismatches.length > 0;
  const msg = `objectives: ${r.total} (AZ-500 ${az}/${EXPECTED['AZ-500']}, SC-100 ${sc}/${EXPECTED['SC-100']})`;
  if (drift) {
    console.warn(`  ⚠ ${msg}${r.mismatches.length ? ' — ' + r.mismatches.join('; ') : ''}`);
    if (process.argv.includes('--strict')) process.exit(1);
  } else {
    console.log(`  ✓ ${msg}`);
  }
}
