// Spaced-repetition scheduling (FSRS) over the build-time card deck.
// Card *definitions* come from the immutable vault via the extractor
// (src/generated/cards.json); per-card *review state* lives client-side in
// IndexedDB (db.ts). The vault is never written to.
import { createEmptyCard, fsrs, type Card, type Grade } from 'ts-fsrs';
import { db, type CardStateRow, type SerializedCard } from './db';

/** A card definition as emitted by src/scripts/card-extract.mjs. */
export interface DeckCard {
  id: string;
  type: 'cloze' | 'qa';
  noteId: string;
  noteUrl: string;
  noteLabel: string;
  tier: string;
  // cloze
  text?: string;
  cloze?: string;
  // qa
  question?: string;
  answer?: string;
}

const scheduler = fsrs();

function serialize(card: Card): SerializedCard {
  return {
    ...card,
    due: card.due.getTime(),
    last_review: card.last_review ? card.last_review.getTime() : null,
  };
}

function hydrate(s: SerializedCard): Card {
  const { due, last_review, ...rest } = s;
  return {
    ...rest,
    due: new Date(due),
    last_review: last_review != null ? new Date(last_review) : undefined,
  };
}

/**
 * The cards due for review right now: any card with no stored state (new) or a
 * stored `due` at/earlier than now. Ordered soonest-due first, stable by id.
 */
export async function dueQueue(deck: DeckCard[]): Promise<DeckCard[]> {
  const now = Date.now();
  const rows = await db.cards.bulkGet(deck.map((d) => d.id));
  const queue: { def: DeckCard; due: number }[] = [];
  for (let i = 0; i < deck.length; i++) {
    const def = deck[i];
    if (!def) continue;
    const row = rows[i];
    if (!row) queue.push({ def, due: 0 }); // new card — due immediately
    else if (row.due <= now) queue.push({ def, due: row.due });
  }
  queue.sort((a, b) => a.due - b.due || (a.def.id < b.def.id ? -1 : 1));
  return queue.map((q) => q.def);
}

/** Record a review and advance the card's FSRS schedule. */
export async function rateCard(id: string, grade: Grade): Promise<void> {
  const existing: CardStateRow | undefined = await db.cards.get(id);
  const card = existing ? hydrate(existing.card) : createEmptyCard();
  const { card: next } = scheduler.next(card, new Date(), grade);
  const ser = serialize(next);
  await db.cards.put({ id, due: ser.due, card: ser, updatedAt: Date.now() });
  await db.reviews.add({ cardId: id, rating: grade, review: Date.now() });
}

/** Deck summary for the review header: total cards and how many are due now. */
export async function deckStats(deck: DeckCard[]): Promise<{ total: number; due: number }> {
  const due = await dueQueue(deck);
  return { total: deck.length, due: due.length };
}
