// Shared client-side learning state (single-user, per-device) in IndexedDB via
// Dexie. One DB for progress, spaced-repetition cards and notes/highlights.
// No backend, no sync — by design.
import Dexie, { type Table } from 'dexie';
import type { Card } from 'ts-fsrs';

export interface ProgressRow {
  url: string; // canonical page url, e.g. "/units/01/"
  read: boolean;
  updatedAt: number;
}

// A ts-fsrs Card with its two Date fields stored as epoch-ms so IndexedDB and
// JSON round-trip cleanly. Derived from Card so it tracks the library's shape.
export type SerializedCard = Omit<Card, 'due' | 'last_review'> & {
  due: number;
  last_review: number | null;
};

export interface CardStateRow {
  id: string; // card id from the build-time extractor (stable content hash)
  due: number; // epoch ms — indexed so "due now" queries don't scan every card
  card: SerializedCard;
  updatedAt: number;
}

export interface ReviewLogRow {
  id?: number; // auto-increment
  cardId: string;
  rating: number; // ts-fsrs Rating value
  review: number; // epoch ms
}

// Notes and highlights. A highlight is anchored to the page by a
// TextQuoteSelector (exact text + bounded context) so it re-locates across
// reloads and vault rebuilds; see src/lib/highlights.ts. The `notes` index set
// (&id, noteSlug, updatedAt) declared in v2 is unchanged — only the row shape
// evolved, so no new schema version is needed for notes.
export interface NoteRow {
  id: string; // stable highlightId(noteSlug, quote) — see src/lib/highlights.ts
  noteSlug: string; // canonical page url, e.g. "/units/01/"
  noteLabel: string; // human page label, for the My Notes aggregation
  exact: string; // the highlighted source text (TextQuoteSelector.exact)
  prefix: string; // bounded left context for disambiguation
  suffix: string; // bounded right context for disambiguation
  color: string; // highlight color key (see HIGHLIGHT_COLORS)
  note: string; // the user's personal annotation (may be '')
  createdAt: number;
  updatedAt: number;
}

// Exam-objective self-assessment. One row per objective the learner
// has rated; un-rated objectives have no row (treated as 'unknown'). The objective
// list itself is built from the appendix at build time (objectives-extract.mjs);
// only the rating is client-side.
export type ObjectiveStatus = 'unknown' | 'learning' | 'confident';
export interface ObjectiveRow {
  id: string; // objective id from the extractor (stable content hash)
  status: ObjectiveStatus;
  unit: number; // 1..8, indexed for per-unit coverage queries
  updatedAt: number;
}

// Practice exam results. One row per question answered in a practice
// session. sessionId groups all rows from one sitting. Compound index on
// [exam+domain] enables fast per-domain accuracy aggregation.
export interface PracticeResultRow {
  id?: number;        // auto-increment PK
  sessionId: string;  // crypto.randomUUID() — one per practice sitting
  questionId: string;
  exam: string;
  domain: string;
  correct: boolean;
  chosenAnswer: string;
  reviewedAt: number; // epoch ms
}

class StudyDB extends Dexie {
  progress!: Table<ProgressRow, string>;
  cards!: Table<CardStateRow, string>;
  reviews!: Table<ReviewLogRow, number>;
  notes!: Table<NoteRow, string>;
  objectives!: Table<ObjectiveRow, string>;
  practiceResults!: Table<PracticeResultRow, number>;

  constructor() {
    super('az500-study');
    // v1 (shipped): progress only. Booleans aren't reliably indexable, so index
    // only the key + time.
    this.version(1).stores({ progress: '&url, updatedAt' });
    // v2 (additive): spaced-repetition + notes. Existing progress data is
    // preserved across the upgrade.
    this.version(2).stores({
      progress: '&url, updatedAt',
      cards: '&id, due',
      reviews: '++id, cardId, review',
      notes: '&id, noteSlug, updatedAt',
    });
    // v3 (additive): exam-objective coverage. Prior data is preserved.
    this.version(3).stores({
      progress: '&url, updatedAt',
      cards: '&id, due',
      reviews: '++id, cardId, review',
      notes: '&id, noteSlug, updatedAt',
      objectives: '&id, status, unit',
    });
    // v4 (additive): practice exam results. Prior data is preserved.
    this.version(4).stores({
      progress: '&url, updatedAt',
      cards: '&id, due',
      reviews: '++id, cardId, review',
      notes: '&id, noteSlug, updatedAt',
      objectives: '&id, status, unit',
      practiceResults: '++id, sessionId, questionId, [exam+domain], reviewedAt',
    });
  }
}

export const db = new StudyDB();
