import crypto from 'crypto';
import type { InStatement } from '@libsql/client';
import { bunnyBatch, bunnyExecute } from '@/lib/bunnyDatabase';
import {
  KABIR_CATEGORIES,
  type KabirBookKey,
  type KabirCategoryKey,
  type KabirCategoryMeta,
  type KabirVerseInput,
} from '@/lib/kabirWaniConstants';
import { CURATED_KABIR_WANI_VERSES } from '@/lib/kabirWaniDataset';
import BIJAK_CORPUS_RAW from '@/lib/kabirBijakDataset.json';
import BIJAK_REMAINING_RAW from '@/lib/kabirBijakRemainingDataset.json';

interface BijakJsonVerse extends KabirVerseInput {
  id: string;
}

const BIJAK_CORPUS = BIJAK_CORPUS_RAW as BijakJsonVerse[];
const BIJAK_REMAINING = BIJAK_REMAINING_RAW as BijakJsonVerse[];
const SEED_VERSION = 'bijak-v2-complete';
const CACHE_TTL_MS = 10 * 60 * 1000;

let tablesReady = false;
let curatedSyncedThisBoot = false;
let cachedVerses: { rows: KabirVerseRecord[]; at: number } | null = null;
let cachedCategories: { rows: KabirCategoryMeta[]; at: number } | null = null;
let versesLoadPromise: Promise<KabirVerseRecord[]> | null = null;
let categoriesLoadPromise: Promise<KabirCategoryMeta[]> | null = null;

export function invalidateKabirCache() {
  cachedVerses = null;
  cachedCategories = null;
}

async function ensureKabirTables() {
  if (tablesReady) return;
  try {
    await bunnyBatch([
      {
        sql: `CREATE TABLE IF NOT EXISTS kabir_wani_sql (
          id TEXT PRIMARY KEY,
          book TEXT NOT NULL,
          shlok_number INTEGER NOT NULL DEFAULT 1,
          category TEXT NOT NULL,
          is_published INTEGER NOT NULL DEFAULT 1,
          data_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
        args: [],
      },
      {
        sql: `CREATE INDEX IF NOT EXISTS idx_kabir_book_cat ON kabir_wani_sql (book, category, shlok_number)`,
        args: [],
      },
      {
        sql: `CREATE TABLE IF NOT EXISTS kabir_categories_sql (
          key TEXT PRIMARY KEY,
          sort_order INTEGER NOT NULL DEFAULT 100,
          data_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
        args: [],
      },
      {
        sql: `CREATE TABLE IF NOT EXISTS kabir_meta_sql (
          k TEXT PRIMARY KEY,
          v TEXT NOT NULL
        )`,
        args: [],
      },
    ]);
    tablesReady = true;
  } catch (err) {
    console.warn('[BunnyKabirWaniRepo] ensureKabirTables warning:', err);
    tablesReady = true;
  }
}

export interface KabirVerseRecord extends KabirVerseInput {
  id: string;
  _id: string;
  headingHi: string;
  headingEn: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

function buildVersePayload(input: KabirVerseInput) {
  return {
    headingHi: String(input.headingHi || '').trim(),
    headingEn: String(input.headingEn || '').trim(),
    reference: String(input.reference || '').trim(),
    originalText: String(input.originalText || '').trim(),
    meaningHi: String(input.meaningHi || '').trim(),
    meaningEn: String(input.meaningEn || '').trim(),
    doHi: String(input.doHi || '').trim(),
    dontHi: String(input.dontHi || '').trim(),
    doEn: String(input.doEn || '').trim(),
    dontEn: String(input.dontEn || '').trim(),
  };
}

function rowToVerse(row: Record<string, any>): KabirVerseRecord | null {
  try {
    const parsed = JSON.parse(String(row.data_json || '{}'));
    const id = String(row.id);
    return {
      id,
      _id: id,
      book: String(row.book) as KabirBookKey,
      shlokNumber: Number(row.shlok_number) || 1,
      category: String(row.category) as KabirCategoryKey,
      headingHi: String(parsed.headingHi || ''),
      headingEn: String(parsed.headingEn || ''),
      reference: String(parsed.reference || ''),
      originalText: String(parsed.originalText || ''),
      meaningHi: String(parsed.meaningHi || ''),
      meaningEn: String(parsed.meaningEn || ''),
      doHi: String(parsed.doHi || ''),
      dontHi: String(parsed.dontHi || ''),
      doEn: String(parsed.doEn || ''),
      dontEn: String(parsed.dontEn || ''),
      isPublished: Boolean(Number(row.is_published)),
      createdAt: String(row.created_at || new Date().toISOString()),
      updatedAt: String(row.updated_at || new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

let seedPromise: Promise<number> | null = null;

/**
 * Idempotently syncs curated verses + Archive.org Kabir Bijak corpus using fast Bunny batch writes.
 * Checks `kabir_meta_sql` (`seed_version`) so subsequent requests skip syncing in <40ms.
 */
export async function seedDefaultKabirWaniIfEmpty(force = false): Promise<number> {
  if (!force && curatedSyncedThisBoot) return 0;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    await ensureKabirTables();

    if (!force) {
      const metaRs = await bunnyExecute({
        sql: `SELECT v FROM kabir_meta_sql WHERE k = 'seed_version' LIMIT 1`,
        args: [],
      });
      if (String((metaRs.rows[0] as any)?.v || '') === SEED_VERSION) {
        curatedSyncedThisBoot = true;
        return 0;
      }
    }

    const existingRs = await bunnyExecute({
      sql: `SELECT id, data_json FROM kabir_wani_sql WHERE id LIKE 'seed-%' OR id LIKE 'bijak-%'`,
      args: [],
    });

    const existingMap = new Map<string, Record<string, any>>();
    for (const r of existingRs.rows) {
      const id = String((r as any).id || '');
      if (!id) continue;
      try {
        existingMap.set(id, JSON.parse(String((r as any).data_json || '{}')));
      } catch {
        existingMap.set(id, {});
      }
    }

    const allSeedRecords: Array<{ id: string; item: KabirVerseInput }> = [
      ...CURATED_KABIR_WANI_VERSES.map((item) => ({
        id: `seed-${item.book}-${item.shlokNumber}`,
        item,
      })),
      ...BIJAK_CORPUS.map((item) => ({
        id: item.id,
        item,
      })),
      ...BIJAK_REMAINING.map((item) => ({
        id: item.id,
        item,
      })),
    ];

    const now = new Date().toISOString();
    const statements: InStatement[] = [];

    for (const { id, item } of allSeedRecords) {
      const existingData = existingMap.get(id);

      if (!existingData) {
        const payload = buildVersePayload(item);
        statements.push({
          sql: `INSERT INTO kabir_wani_sql (id, book, shlok_number, category, is_published, data_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO NOTHING`,
          args: [
            id,
            item.book,
            item.shlokNumber,
            item.category,
            item.isPublished === false ? 0 : 1,
            JSON.stringify(payload),
            now,
            now,
          ],
        });
      } else if (
        id.startsWith('seed-') &&
        ((!existingData.headingHi && item.headingHi) || (!existingData.headingEn && item.headingEn))
      ) {
        const merged = {
          ...existingData,
          headingHi: existingData.headingHi || item.headingHi || '',
          headingEn: existingData.headingEn || item.headingEn || '',
        };
        statements.push({
          sql: `UPDATE kabir_wani_sql SET data_json = ?, updated_at = ? WHERE id = ?`,
          args: [JSON.stringify(merged), now, id],
        });
      }
    }

    const CHUNK_SIZE = 80;
    for (let i = 0; i < statements.length; i += CHUNK_SIZE) {
      await bunnyBatch(statements.slice(i, i + CHUNK_SIZE));
    }

    await bunnyExecute({
      sql: `INSERT INTO kabir_meta_sql (k, v) VALUES ('seed_version', ?)
            ON CONFLICT(k) DO UPDATE SET v = excluded.v`,
      args: [SEED_VERSION],
    });

    curatedSyncedThisBoot = true;
    invalidateKabirCache();
    return statements.length;
  })().finally(() => {
    seedPromise = null;
  });

  return seedPromise;
}

export async function listKabirCategories(): Promise<KabirCategoryMeta[]> {
  if (cachedCategories && Date.now() - cachedCategories.at < CACHE_TTL_MS) {
    return cachedCategories.rows;
  }
  if (categoriesLoadPromise) return categoriesLoadPromise;

  categoriesLoadPromise = (async () => {
    await ensureKabirTables();
    const baseMap = new Map<string, KabirCategoryMeta>();
    for (const cat of KABIR_CATEGORIES) {
      baseMap.set(cat.key, cat);
    }

    try {
      const rs = await bunnyExecute({
        sql: `SELECT key, sort_order, data_json FROM kabir_categories_sql ORDER BY sort_order ASC, created_at ASC`,
        args: [],
      });
      for (const row of rs.rows) {
        const key = String((row as any).key || '').trim();
        if (!key) continue;
        try {
          const parsed = JSON.parse(String((row as any).data_json || '{}'));
          baseMap.set(key, {
            key,
            order: Number((row as any).sort_order) || baseMap.size + 1,
            titleEn: String(parsed.titleEn || key),
            titleHi: String(parsed.titleHi || parsed.titleEn || key),
            descriptionEn: String(parsed.descriptionEn || ''),
            descriptionHi: String(parsed.descriptionHi || ''),
            doSummaryEn: String(parsed.doSummaryEn || ''),
            doSummaryHi: String(parsed.doSummaryHi || ''),
            dontSummaryEn: String(parsed.dontSummaryEn || ''),
            dontSummaryHi: String(parsed.dontSummaryHi || ''),
            color: String(parsed.color || 'from-teal-600 to-emerald-700'),
            isCustom: true,
          });
        } catch {
          // skip malformed custom category row
        }
      }
    } catch (err) {
      console.warn('[BunnyKabirWaniRepo] listKabirCategories fallback:', err);
    }

    const sorted = Array.from(baseMap.values()).sort((a, b) => a.order - b.order);
    cachedCategories = { rows: sorted, at: Date.now() };
    return sorted;
  })().finally(() => {
    categoriesLoadPromise = null;
  });

  return categoriesLoadPromise;
}

export async function createOrUpdateCustomCategory(input: {
  key?: string;
  titleHi: string;
  titleEn: string;
  descriptionHi?: string;
  descriptionEn?: string;
  doSummaryHi?: string;
  doSummaryEn?: string;
  dontSummaryHi?: string;
  dontSummaryEn?: string;
}): Promise<KabirCategoryMeta> {
  await ensureKabirTables();
  const existing = await listKabirCategories();
  const maxOrder = existing.reduce((m, c) => Math.max(m, c.order), KABIR_CATEGORIES.length);

  const rawSlug = (input.key || input.titleEn || input.titleHi)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const key = rawSlug || `custom_${crypto.randomBytes(3).toString('hex')}`;
  const order = maxOrder + 1;

  const titleHi = String(input.titleHi || input.titleEn).trim();
  const titleEn = String(input.titleEn || input.titleHi).trim();
  const payload = {
    titleHi: titleHi.match(/^\d+|^[१-९]/) ? titleHi : `${order}. ${titleHi}`,
    titleEn: titleEn.match(/^\d+/) ? titleEn : `${order}. ${titleEn}`,
    descriptionHi: String(input.descriptionHi || '').trim(),
    descriptionEn: String(input.descriptionEn || '').trim(),
    doSummaryHi: String(input.doSummaryHi || '').trim(),
    doSummaryEn: String(input.doSummaryEn || '').trim(),
    dontSummaryHi: String(input.dontSummaryHi || '').trim(),
    dontSummaryEn: String(input.dontSummaryEn || '').trim(),
    color: 'from-teal-600 to-emerald-700',
  };

  const now = new Date().toISOString();
  await bunnyExecute({
    sql: `INSERT INTO kabir_categories_sql (key, sort_order, data_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`,
    args: [key, order, JSON.stringify(payload), now, now],
  });
  invalidateKabirCache();

  return {
    key,
    order,
    ...payload,
    isCustom: true,
  };
}

async function loadAllKabirVersesCached(): Promise<KabirVerseRecord[]> {
  if (cachedVerses && Date.now() - cachedVerses.at < CACHE_TTL_MS) {
    return cachedVerses.rows;
  }
  if (versesLoadPromise) return versesLoadPromise;

  versesLoadPromise = (async () => {
    await seedDefaultKabirWaniIfEmpty();

    const rs = await bunnyExecute({
      sql: `SELECT id, book, shlok_number, category, is_published, data_json, created_at, updated_at
            FROM kabir_wani_sql
            ORDER BY book ASC, shlok_number ASC, created_at ASC`,
      args: [],
    });

    const rows = rs.rows.map(rowToVerse).filter((x): x is KabirVerseRecord => x !== null);
    cachedVerses = { rows, at: Date.now() };
    return rows;
  })().finally(() => {
    versesLoadPromise = null;
  });

  return versesLoadPromise;
}

export async function listKabirVerses(filters?: {
  book?: string | null;
  category?: string | null;
  search?: string | null;
  publishedOnly?: boolean;
}): Promise<KabirVerseRecord[]> {
  let rows = await loadAllKabirVersesCached();

  if (filters?.publishedOnly) {
    rows = rows.filter((x) => x.isPublished);
  }
  if (filters?.book && filters.book !== 'all') {
    rows = rows.filter((x) => x.book === filters.book);
  }
  if (filters?.category && filters.category !== 'all') {
    rows = rows.filter((x) => x.category === filters.category);
  }
  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    rows = rows.filter(
      (x) =>
        x.originalText.toLowerCase().includes(q) ||
        x.headingHi.toLowerCase().includes(q) ||
        x.headingEn.toLowerCase().includes(q) ||
        x.meaningHi.toLowerCase().includes(q) ||
        x.meaningEn.toLowerCase().includes(q) ||
        (x.reference || '').toLowerCase().includes(q) ||
        String(x.shlokNumber).includes(q)
    );
  }

  return rows;
}

export async function createKabirVerse(input: KabirVerseInput): Promise<KabirVerseRecord> {
  await ensureKabirTables();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const payload = buildVersePayload(input);

  const shlokNumber = Math.max(1, Number(input.shlokNumber) || 1);
  const isPublished = input.isPublished !== false;

  await bunnyExecute({
    sql: `INSERT INTO kabir_wani_sql (id, book, shlok_number, category, is_published, data_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.book,
      shlokNumber,
      input.category,
      isPublished ? 1 : 0,
      JSON.stringify(payload),
      now,
      now,
    ],
  });
  invalidateKabirCache();

  return {
    id,
    _id: id,
    book: input.book,
    shlokNumber,
    category: input.category,
    ...payload,
    isPublished,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateKabirVerse(
  id: string,
  patch: Partial<KabirVerseInput>
): Promise<KabirVerseRecord | null> {
  await ensureKabirTables();
  const existingRs = await bunnyExecute({
    sql: `SELECT id, book, shlok_number, category, is_published, data_json, created_at, updated_at
          FROM kabir_wani_sql WHERE id = ? LIMIT 1`,
    args: [id],
  });
  const row = existingRs.rows[0];
  if (!row) return null;
  const existing = rowToVerse(row);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextBook = (patch.book ?? existing.book) as KabirBookKey;
  const nextNum =
    patch.shlokNumber !== undefined ? Math.max(1, Number(patch.shlokNumber) || 1) : existing.shlokNumber;
  const nextCategory = (patch.category ?? existing.category) as KabirCategoryKey;
  const nextPublished = patch.isPublished !== undefined ? Boolean(patch.isPublished) : existing.isPublished;

  const payload = {
    headingHi: patch.headingHi !== undefined ? String(patch.headingHi).trim() : existing.headingHi || '',
    headingEn: patch.headingEn !== undefined ? String(patch.headingEn).trim() : existing.headingEn || '',
    reference: patch.reference !== undefined ? String(patch.reference).trim() : existing.reference || '',
    originalText: patch.originalText !== undefined ? String(patch.originalText).trim() : existing.originalText,
    meaningHi: patch.meaningHi !== undefined ? String(patch.meaningHi).trim() : existing.meaningHi,
    meaningEn: patch.meaningEn !== undefined ? String(patch.meaningEn).trim() : existing.meaningEn,
    doHi: patch.doHi !== undefined ? String(patch.doHi).trim() : existing.doHi || '',
    dontHi: patch.dontHi !== undefined ? String(patch.dontHi).trim() : existing.dontHi || '',
    doEn: patch.doEn !== undefined ? String(patch.doEn).trim() : existing.doEn || '',
    dontEn: patch.dontEn !== undefined ? String(patch.dontEn).trim() : existing.dontEn || '',
  };

  await bunnyExecute({
    sql: `UPDATE kabir_wani_sql
          SET book = ?, shlok_number = ?, category = ?, is_published = ?, data_json = ?, updated_at = ?
          WHERE id = ?`,
    args: [
      nextBook,
      nextNum,
      nextCategory,
      nextPublished ? 1 : 0,
      JSON.stringify(payload),
      now,
      id,
    ],
  });
  invalidateKabirCache();

  return {
    ...existing,
    book: nextBook,
    shlokNumber: nextNum,
    category: nextCategory,
    isPublished: nextPublished,
    ...payload,
    updatedAt: now,
  };
}

export async function deleteKabirVerse(id: string): Promise<boolean> {
  await ensureKabirTables();
  const existing = await bunnyExecute({
    sql: `SELECT id FROM kabir_wani_sql WHERE id = ? LIMIT 1`,
    args: [id],
  });
  if (existing.rows.length === 0) return false;
  await bunnyExecute({ sql: `DELETE FROM kabir_wani_sql WHERE id = ?`, args: [id] });
  invalidateKabirCache();
  return true;
}

export async function bulkImportKabirVerses(items: KabirVerseInput[]): Promise<number> {
  await ensureKabirTables();
  const valid = items.filter((x) => x && x.originalText && x.originalText.trim());
  if (valid.length === 0) return 0;

  const now = new Date().toISOString();
  const statements: InStatement[] = valid.map((item) => ({
    sql: `INSERT INTO kabir_wani_sql (id, book, shlok_number, category, is_published, data_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      crypto.randomUUID(),
      item.book,
      Math.max(1, Number(item.shlokNumber) || 1),
      item.category,
      item.isPublished !== false ? 1 : 0,
      JSON.stringify(buildVersePayload(item)),
      now,
      now,
    ],
  }));

  const CHUNK_SIZE = 80;
  for (let i = 0; i < statements.length; i += CHUNK_SIZE) {
    await bunnyBatch(statements.slice(i, i + CHUNK_SIZE));
  }
  invalidateKabirCache();
  return valid.length;
}
