// Hermetic Dexie schema-upgrade test. The shipped DB has evolved v1 → v2 → v3
// additively; a device that already holds v1 progress (or v2 cards/notes) must
// keep that data when the app opens at v3. fake-indexeddb gives a real IndexedDB
// in Node so we can seed an old version and reopen at the current one for real.
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import Dexie from 'dexie';

const DB_NAME = 'az500-study';

beforeEach(async () => {
  await Dexie.delete(DB_NAME); // isolate each test on a clean origin
});

describe('Dexie v1 → v4 additive upgrade', () => {
  it('preserves v1 progress data and exposes all new tables through v4', async () => {
    // Seed a v1 database exactly as originally shipped: progress only.
    const v1 = new Dexie(DB_NAME);
    v1.version(1).stores({ progress: '&url, updatedAt' });
    await v1.open();
    await v1.table('progress').put({ url: '/units/05/', read: true, updatedAt: 111 });
    v1.close();

    // Open through the real, current module (declares v1–v4) — Dexie runs the
    // additive upgrades against the existing store.
    const { db } = await import('../src/lib/db');
    await db.open();

    // Prior progress survived the full upgrade chain.
    const row = await db.progress.get('/units/05/');
    expect(row?.read).toBe(true);
    expect(row?.updatedAt).toBe(111);

    // The v3 objectives table is usable.
    await db.objectives.put({ id: 'obj-1', status: 'confident', unit: 1, updatedAt: 222 });
    expect((await db.objectives.get('obj-1'))?.status).toBe('confident');

    // The new v4 practiceResults table is usable.
    const practiceId = await db.practiceResults.add({
      sessionId: 'sess-test',
      questionId: 'q001',
      exam: 'AZ-500',
      domain: 'Identity',
      correct: true,
      chosenAnswer: 'A',
      reviewedAt: 333,
    });
    const pr = await db.practiceResults.get(practiceId);
    expect(pr?.correct).toBe(true);
    expect(pr?.exam).toBe('AZ-500');

    // All six learning stores exist at v4.
    const stores = db.tables.map((t) => t.name).sort();
    expect(stores).toEqual([
      'cards', 'notes', 'objectives', 'practiceResults', 'progress', 'reviews',
    ]);
    db.close();
  });
});
