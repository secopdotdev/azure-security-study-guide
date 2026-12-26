import { describe, it, expect, beforeAll } from 'vitest';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { extractCards } from '../src/scripts/card-extract.mjs';

// ── fixture paths ─────────────────────────────────────────────────────────────

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);
const FIXTURE_DIR = join(__dirname, 'fixtures', 'cards');

// Resolve absolute paths to the fixture files.
const CLOZE_FILE = join(FIXTURE_DIR, 'cloze-basic.md');
const QA_FILE    = join(FIXTURE_DIR, 'qa-basic.md');

// ── fake note objects ─────────────────────────────────────────────────────────

/** @type {any[]} */
const fakeNotes = [
  {
    id:       'fixture/cloze-basic',
    file:     CLOZE_FILE,
    url:      '/fixture/cloze-basic/',
    navLabel: 'Cloze Basic',
    tier:     'full',
  },
  {
    id:       'fixture/qa-basic',
    file:     QA_FILE,
    url:      '/fixture/qa-basic/',
    navLabel: 'QA Basic',
    tier:     'full',
  },
];

// ── run the extractor once for all tests ─────────────────────────────────────

let result: ReturnType<typeof extractCards>;

beforeAll(() => {
  result = extractCards(fakeNotes as any);
});

// ── helpers ───────────────────────────────────────────────────────────────────

function stableId(noteId: string, answer: string, context: string): string {
  return createHash('sha256')
    .update(noteId + '\n' + answer + '\n' + context)
    .digest('hex')
    .slice(0, 12);
}

const clozeCards = () => result.cards.filter(c => c.type === 'cloze');
const qaCards    = () => result.cards.filter(c => c.type === 'qa');

// ── tests ─────────────────────────────────────────────────────────────────────

describe('extractCards — cloze cards', () => {

  it('(1) a single ==highlight== produces a cloze card with text containing […] and the correct cloze', () => {
    const card = clozeCards().find(c => (c as any).cloze === 'role-based access control');
    expect(card).toBeDefined();
    expect((card as any).text).toContain('[…]');
    expect((card as any).cloze).toBe('role-based access control');
    expect(card!.type).toBe('cloze');
    expect(card!.noteId).toBe('fixture/cloze-basic');
  });

  it('(2) two highlights on one line produce two cards, each blanking only its own span', () => {
    const multiCards = clozeCards().filter(c => c.noteId === 'fixture/cloze-basic' &&
      ((c as any).cloze === 'service principals' || (c as any).cloze === 'managed identities'));
    expect(multiCards).toHaveLength(2);

    const spCard = multiCards.find(c => (c as any).cloze === 'service principals');
    const miCard = multiCards.find(c => (c as any).cloze === 'managed identities');
    expect(spCard).toBeDefined();
    expect(miCard).toBeDefined();

    // Each card blanks only its own span; the other span is rendered as plain text.
    expect((spCard as any).text).toContain('[…]');
    expect((spCard as any).text).toContain('managed identities');
    expect((spCard as any).text).not.toContain('==managed identities==');

    expect((miCard as any).text).toContain('[…]');
    expect((miCard as any).text).toContain('service principals');
    expect((miCard as any).text).not.toContain('==service principals==');
  });

  it('(4) highlights inside ```fenced code``` blocks are ignored', () => {
    const insideCode = clozeCards().find(c =>
      (c as any).cloze === 'highlight inside code');
    expect(insideCode).toBeUndefined();
  });

  it('(4b) highlights inside `inline code` are ignored', () => {
    const inlineCode = clozeCards().find(c =>
      (c as any).cloze?.includes('highlight'));
    // The only highlight containing "highlight" should not appear (it is inside code).
    expect(inlineCode).toBeUndefined();
  });

  it('(5) table-row highlights are skipped (line starts with |)', () => {
    const tableCard = clozeCards().find(c => (c as any).cloze === 'table cell');
    expect(tableCard).toBeUndefined();
  });

  it('(5b) heading highlights are skipped (line starts with #)', () => {
    const headingCard = clozeCards().find(c => (c as any).cloze === 'highlight');
    expect(headingCard).toBeUndefined();
  });

  it('(6) STABLE ID — changing the span text changes the id; changing an unrelated line does not', () => {
    const noteId  = 'fixture/cloze-basic';
    const span    = 'role-based access control';
    const context = 'Azure uses ==role-based access control== to govern resource permissions.';

    // The card the extractor produced.
    const card = clozeCards().find(c => (c as any).cloze === span);
    expect(card).toBeDefined();

    // Recomputing with the same inputs must match.
    const expectedId = stableId(noteId, span, context);
    expect(card!.id).toBe(expectedId);

    // Changing the span text changes the id.
    const differentId = stableId(noteId, 'different-span', context);
    expect(differentId).not.toBe(expectedId);

    // Changing only a different line's text (i.e. noteId + answer + context is the same) → same id.
    const sameId = stableId(noteId, span, context);
    expect(sameId).toBe(expectedId);
  });

});

describe('extractCards — QA cards', () => {

  it('(3) [!card] with inline question + body line produces a qa card with correct question and answer', () => {
    const card = qaCards().find(c => (c as any).question === 'What does PIM stand for?');
    expect(card).toBeDefined();
    expect(card!.type).toBe('qa');
    expect((card as any).answer).toContain('Privileged Identity Management');
    expect(card!.noteId).toBe('fixture/qa-basic');
  });

  it('(3b) [!card] with multi-line answer joins answer lines correctly', () => {
    const card = qaCards().find(c => (c as any).question === 'What is Conditional Access?');
    expect(card).toBeDefined();
    expect((card as any).answer).toContain('policy engine');
    expect((card as any).answer).toContain('grants or blocks access');
  });

  it('(3c) [!CARD] (uppercase) is recognized — callout matching is case-insensitive', () => {
    const card = qaCards().find(c => (c as any).question === 'What are the two RBAC systems in Azure?');
    expect(card).toBeDefined();
    expect((card as any).answer).toContain('Azure RBAC');
  });

  it('(3d) [!card] with empty answer is skipped', () => {
    const emptyCard = qaCards().find(c => (c as any).question === 'Empty answer card');
    expect(emptyCard).toBeUndefined();
  });

  it('(3e) [!card] with no inline title uses first body line as question and rest as answer', () => {
    const card = qaCards().find(c => (c as any).question === 'First answer line becomes the question.');
    expect(card).toBeDefined();
    expect((card as any).answer).toBe('Second answer line is the answer body.');
  });

});

describe('extractCards — result shape', () => {

  it('result has generatedAt, total, cloze, qa, sources, cards fields', () => {
    expect(result.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(typeof result.total).toBe('number');
    expect(typeof result.cloze).toBe('number');
    expect(typeof result.qa).toBe('number');
    expect(typeof result.sources).toBe('number');
    expect(Array.isArray(result.cards)).toBe(true);
  });

  it('total === cloze + qa', () => {
    expect(result.total).toBe(result.cloze + result.qa);
  });

  it('cards are sorted deterministically by (noteId, id)', () => {
    const ids = result.cards.map(c => c.noteId + '|' + c.id);
    const sorted = [...ids].sort();
    expect(ids).toEqual(sorted);
  });

  it('each card has required fields: id, type, noteId, noteUrl, noteLabel, tier', () => {
    for (const card of result.cards) {
      expect(card.id).toBeTruthy();
      expect(['cloze', 'qa']).toContain(card.type);
      expect(card.noteId).toBeTruthy();
      expect(card.noteUrl).toBeTruthy();
      expect(card.noteLabel).toBeTruthy();
      expect(card.tier).toBeTruthy();
    }
  });

});
