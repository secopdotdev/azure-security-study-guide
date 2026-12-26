// Read-progress tracking. Thin wrapper over the shared Dexie store (db.ts).
// Public API (isRead/setRead/readUrls) is unchanged — Base.astro imports it.
import { db } from './db';
export type { ProgressRow } from './db';

export async function isRead(url: string): Promise<boolean> {
  return (await db.progress.get(url))?.read ?? false;
}

export async function setRead(url: string, read: boolean): Promise<void> {
  await db.progress.put({ url, read, updatedAt: Date.now() });
}

export async function readUrls(): Promise<Set<string>> {
  const all = await db.progress.toArray();
  return new Set(all.filter((r) => r.read).map((r) => r.url));
}
