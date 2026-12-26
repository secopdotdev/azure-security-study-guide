// Build-time card extractor — scans the immutable Obsidian vault read-only and
// emits flashcard data (cloze highlights + QA callouts) as JSON. Pure function
// of the note list; never writes to the vault. Mirrors link-audit.mjs conventions.

import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import matter from 'gray-matter';
import { notes } from '../lib/vault.mjs';

// ── regexes ──────────────────────────────────────────────────────────────────

const HIGHLIGHT = /==([^=]+?)==/g;
const FENCED    = /```[\s\S]*?```/g;
const INLINE    = /`[^`]*`/g;

// Obsidian callout first-line: > [!card][+-]? optional-title
const CALLOUT_START = /^(?:>?\s*)?\[!card\]([+-])?\s*(.*)$/i;

// ── helpers ───────────────────────────────────────────────────────────────────

/** Strip fenced + inline code so highlights inside code examples are ignored. */
function stripCode(md) {
  return md.replace(FENCED, '').replace(INLINE, '');
}

/**
 * Return a stable 12-hex-char id from (noteId, answer, context).
 * @param {string} noteId
 * @param {string} answer
 * @param {string} context  trimmed source line for cloze; question text for qa
 * @returns {string}
 */
function stableId(noteId, answer, context) {
  return createHash('sha256')
    .update(noteId + '\n' + answer + '\n' + context)
    .digest('hex')
    .slice(0, 12);
}

// ── cloze extraction ──────────────────────────────────────────────────────────

/**
 * Extract all cloze cards from the stripped body of a single note.
 * @param {string} strippedBody  body after stripCode()
 * @param {import('../lib/vault.mjs').Note} note
 * @returns {CardObject[]}
 */
function extractCloze(strippedBody, note) {
  const lines = strippedBody.split('\n');
  /** @type {CardObject[]} */
  const cards = [];

  // Build a map from character offset to line index so we can find which line
  // a regex match fell on without re-scanning the string each time.
  /** @type {number[]} lineStarts[i] = offset of first char of line i */
  const lineStarts = [];
  let pos = 0;
  for (const line of lines) {
    lineStarts.push(pos);
    pos += line.length + 1; // +1 for the \n that split() consumed
  }

  // Find each ==highlight== match and associate it to its source line.
  for (const m of strippedBody.matchAll(new RegExp(HIGHLIGHT.source, 'g'))) {
    const offset = m.index ?? 0;

    // Binary-search for the line index containing this offset.
    let lo = 0, hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((lineStarts[mid] ?? Infinity) <= offset) lo = mid; else hi = mid - 1;
    }
    const lineIdx = lo;
    const sourceLine = (lines[lineIdx] ?? '').trimEnd();
    const trimmedLine = sourceLine.trim();

    // Skip table rows and headings — too noisy for a card.
    if (trimmedLine.startsWith('|') || trimmedLine.startsWith('#')) continue;

    const clozeSpan = m[1]; // the inner ==text==
    const context   = trimmedLine;

    // Build text: this match → […]; other ==highlights== on the same line → inner text.
    const lineText = sourceLine.replace(new RegExp(HIGHLIGHT.source, 'g'), (full, inner, matchOffset) => {
      // matchOffset here is relative to sourceLine, but sourceLine starts at lineStarts[lineIdx].
      // We use value comparison: the current match is the one whose inner text equals clozeSpan
      // AND whose absolute offset matches m.index. Re-derive: absolute = lineStarts[lineIdx] + matchOffset.
      const absOffset = (lineStarts[lineIdx] ?? 0) + matchOffset;
      if (absOffset === offset) return '[…]';
      return inner;
    });
    const text = lineText.trim();

    const id = stableId(note.id, clozeSpan, context);

    cards.push({
      id,
      type: /** @type {'cloze'} */ ('cloze'),
      noteId:    note.id,
      noteUrl:   note.url,
      noteLabel: note.navLabel,
      tier:      note.tier,
      text,
      cloze:     clozeSpan,
    });
  }

  return cards;
}

// ── QA extraction ─────────────────────────────────────────────────────────────

/**
 * Extract all QA cards from the body of a single note.
 * QA detection runs on the ORIGINAL body (not stripped) so callout structure
 * (> lines) is preserved, but is safe: [!card] blocks should not contain code
 * highlights in practice. Still, stripping happens before cloze only; QA uses
 * the raw body so the `>` prefix structure is intact.
 *
 * @param {string} rawBody  original matter().content (no frontmatter)
 * @param {import('../lib/vault.mjs').Note} note
 * @returns {CardObject[]}
 */
function extractQA(rawBody, note) {
  /** @type {CardObject[]} */
  const cards = [];
  const lines = rawBody.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    // Strip optional leading `>` + spaces to get the callout syntax.
    const stripped = line.replace(/^>\s*/, '');
    const cm = stripped.match(CALLOUT_START);

    if (cm) {
      const titleRest = (cm[2] ?? '').trim(); // text after [!card][+-]?
      const bodyLines = /** @type {string[]} */ ([]);

      // Collect continuation blockquote lines.
      let j = i + 1;
      while (j < lines.length) {
        const next = lines[j] ?? '';
        // A continuation line must start with `>` (possibly with whitespace).
        if (/^>\s*/.test(next)) {
          bodyLines.push(next.replace(/^>\s?/, '').trimEnd());
          j++;
        } else {
          break;
        }
      }
      i = j; // advance past the whole callout

      // Determine question and answer.
      const nonEmpty = bodyLines.filter(l => l.trim() !== '');
      let question = titleRest;
      let answerLines = nonEmpty;

      if (!question && nonEmpty.length > 0) {
        // No inline title: first body line becomes the question.
        question = (nonEmpty[0] ?? '').trim();
        answerLines = nonEmpty.slice(1);
      }

      const answer = answerLines.join('\n').trim();
      question = question.trim();

      // Skip cards with empty question or empty answer.
      if (!question || !answer) continue;

      const id = stableId(note.id, answer, question);

      cards.push({
        id,
        type: /** @type {'qa'} */ ('qa'),
        noteId:    note.id,
        noteUrl:   note.url,
        noteLabel: note.navLabel,
        tier:      note.tier,
        question,
        answer,
      });
    } else {
      i++;
    }
  }

  return cards;
}

// ── public API ────────────────────────────────────────────────────────────────

/**
 * @typedef {Object} ClozeCard
 * @property {string} id
 * @property {'cloze'} type
 * @property {string} noteId
 * @property {string} noteUrl
 * @property {string} noteLabel
 * @property {string} tier
 * @property {string} text     line with THIS blank replaced by […], others rendered
 * @property {string} cloze    the hidden span (the answer)
 */

/**
 * @typedef {Object} QACard
 * @property {string} id
 * @property {'qa'} type
 * @property {string} noteId
 * @property {string} noteUrl
 * @property {string} noteLabel
 * @property {string} tier
 * @property {string} question
 * @property {string} answer
 */

/** @typedef {ClozeCard | QACard} CardObject */

/**
 * @typedef {Object} CardResult
 * @property {string} generatedAt  ISO-8601 UTC timestamp
 * @property {number} total
 * @property {number} cloze        count of cloze cards
 * @property {number} qa           count of qa cards
 * @property {number} sources      distinct note ids that produced cards
 * @property {CardObject[]} cards
 */

/**
 * Extract flashcards from a list of notes.
 * Defaults to the real vault notes when called with no argument.
 *
 * @param {import('../lib/vault.mjs').Note[]} [noteList]
 * @returns {CardResult}
 */
export function extractCards(noteList = notes) {
  /** @type {CardObject[]} */
  const all = [];

  for (const note of noteList) {
    const raw = readFileSync(note.file, 'utf8');
    // Normalize line endings: the vault may be edited in Obsidian on Windows
    // (CRLF) and git autocrlf can rewrite fixtures — line-based extraction must
    // not depend on the EOL style or stray \r would leak into card text.
    const { content: rawContent } = matter(raw);
    const content = rawContent.replace(/\r\n?/g, '\n');

    // Cloze: strip code first so highlights inside examples are invisible.
    const stripped = stripCode(content);
    all.push(...extractCloze(stripped, note));

    // QA: parse on the original (un-stripped) body so blockquote structure survives.
    all.push(...extractQA(content, note));
  }

  // Deterministic sort: noteId first, then card id.
  all.sort((a, b) => {
    if (a.noteId < b.noteId) return -1;
    if (a.noteId > b.noteId) return  1;
    if (a.id    < b.id)      return -1;
    if (a.id    > b.id)      return  1;
    return 0;
  });

  const clozeCount  = all.filter(c => c.type === 'cloze').length;
  const qaCount     = all.filter(c => c.type === 'qa').length;
  const sourceSet   = new Set(all.map(c => c.noteId));

  return {
    generatedAt: new Date().toISOString(),
    total:   all.length,
    cloze:   clozeCount,
    qa:      qaCount,
    sources: sourceSet.size,
    cards:   all,
  };
}

/**
 * Extract cards and write them as pretty JSON to `outPath`.
 * Creates the directory if it does not exist.
 *
 * @param {string} outPath
 * @returns {CardResult}
 */
export function writeCards(outPath) {
  mkdirSync(dirname(outPath), { recursive: true });
  const result = extractCards();
  writeFileSync(outPath, JSON.stringify({ generatedAt: result.generatedAt, ...result }, null, 2) + '\n', 'utf8');
  return result;
}

// CLI: `node src/scripts/card-extract.mjs [--strict]`
if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('card-extract.mjs')) {
  const out = join(process.cwd(), 'src', 'generated', 'cards.json');
  const r = writeCards(out);
  const msg = `cards: ${r.total} (${r.cloze} cloze, ${r.qa} qa) from ${r.sources} note(s)`;
  console.log(`  ✓ ${msg}`);
  if (process.argv.includes('--strict') && r.total === 0) process.exit(1);
}
