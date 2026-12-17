import crypto from 'crypto';
import type { InStatement } from '@libsql/client';
import { bunnyBatch, bunnyExecute } from '@/lib/bunnyDatabase';
import {
  SWARODAYA_CATEGORIES,
  type SwarodayaCategoryKey,
  type SwarodayaCategoryMeta,
  type SwarodayaChapterKey,
  type SwarodayaVerseInput,
} from '@/lib/swarodayaConstants';
import SWARODAYA_CORPUS_RAW from '@/lib/swarodayaDataset.json';

interface SwarodayaJsonVerse extends SwarodayaVerseInput {
  id: string;
}

const SWARODAYA_CORPUS = SWARODAYA_CORPUS_RAW as SwarodayaJsonVerse[];
const SEED_VERSION = 'pavana-v1-no-vashikaran';
const CACHE_TTL_MS = 10 * 60 * 1000;

let tablesReady = false;
let syncedThisBoot = false;
let cachedVerses: { rows: SwarodayaVerseRecord[]; at: number } | null = null;
let cachedCategories: { rows: SwarodayaCategoryMeta[]; at: number } | null = null;
let versesLoadPromise: Promise<SwarodayaVerseRecord[]> | null = null;
let categoriesLoadPromise: Promise<SwarodayaCategoryMeta[]> | null = null;

export function invalidateSwarodayaCache() {
  cachedVerses = null;
  cachedCategories = null;
}

async function ensureSwarodayaTables() {
  if (tablesReady) return;
  try {
    await bunnyBatch([
      {
        sql: `CREATE TABLE IF NOT EXISTS swarodaya_sql (
          id TEXT PRIMARY KEY,
          chapter TEXT NOT NULL,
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
        sql: `CREATE INDEX IF NOT EXISTS idx_swarodaya_chap_cat ON swarodaya_sql (chapter, category, shlok_number)`,
        args: [],
      },
      {
        sql: `CREATE TABLE IF NOT EXISTS swarodaya_categories_sql (
          key TEXT PRIMARY KEY,
          sort_order INTEGER NOT NULL DEFAULT 100,
          data_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
        args: [],
      },
      {
        sql: `CREATE TABLE IF NOT EXISTS swarodaya_meta_sql (
          k TEXT PRIMARY KEY,
          v TEXT NOT NULL
        )`,
        args: [],
      },
    ]);
    tablesReady = true;
  } catch (err) {
    console.warn('[BunnySwarodayaRepo] ensureSwarodayaTables warning:', err);
    tablesReady = true;
  }
}

export interface SwarodayaVerseRecord extends SwarodayaVerseInput {
  id: string;
  _id: string;
  headingHi: string;
  headingEn: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

function buildVersePayload(input: SwarodayaVerseInput) {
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

function rowToVerse(row: Record<string, any>): SwarodayaVerseRecord | null {
  try {
    const parsed = JSON.parse(String(row.data_json || '{}'));
    const id = String(row.id);
    return {
      id,
      _id: id,
      chapter: String(row.chapter) as SwarodayaChapterKey,
      shlokNumber: Number(row.shlok_number) || 1,
      category: String(row.category) as SwarodayaCategoryKey,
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

export async function seedDefaultSwarodayaIfEmpty(force = false): Promise<number> {
  if (!force && syncedThisBoot) return 0;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    await ensureSwarodayaTables();

    if (!force) {
      const metaRs = await bunnyExecute({
        sql: `SELECT v FROM swarodaya_meta_sql WHERE k = 'seed_version' LIMIT 1`,
        args: [],
      });
      if (String((metaRs.rows[0] as any)?.v || '') === SEED_VERSION) {
        syncedThisBoot = true;
        return 0;
      }
    }

    const existingRs = await bunnyExecute({
      sql: `SELECT id FROM swarodaya_sql WHERE id LIKE 'pavana-%'`,
      args: [],
    });
    const existingIds = new Set<string>(existingRs.rows.map((r: any) => String(r.id || '')));

    const now = new Date().toISOString();
    const statements: InStatement[] = [];

    for (const item of SWARODAYA_CORPUS) {
      if (existingIds.has(item.id)) continue;
      statements.push({
        sql: `INSERT INTO swarodaya_sql (id, chapter, shlok_number, category, is_published, data_json, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO NOTHING`,
        args: [
          item.id,
          item.chapter,
          item.shlokNumber,
          item.category,
          item.isPublished === false ? 0 : 1,
          JSON.stringify(buildVersePayload(item)),
          now,
          now,
        ],
      });
    }

    const CHUNK_SIZE = 80;
    for (let i = 0; i < statements.length; i += CHUNK_SIZE) {
      await bunnyBatch(statements.slice(i, i + CHUNK_SIZE));
    }

    if (SWARODAYA_CORPUS.length > 0) {
      await bunnyExecute({
        sql: `INSERT INTO swarodaya_meta_sql (k, v) VALUES ('seed_version', ?)
              ON CONFLICT(k) DO UPDATE SET v = excluded.v`,
        args: [SEED_VERSION],
      });
    }

    syncedThisBoot = true;
    invalidateSwarodayaCache();
    return statements.length;
  })().finally(() => {
    seedPromise = null;
  });

  return seedPromise;
}

export async function listSwarodayaCategories(): Promise<SwarodayaCategoryMeta[]> {
  if (cachedCategories && Date.now() - cachedCategories.at < CACHE_TTL_MS) {
    return cachedCategories.rows;
  }
  if (categoriesLoadPromise) return categoriesLoadPromise;

  categoriesLoadPromise = (async () => {
    await ensureSwarodayaTables();
    const baseMap = new Map<string, SwarodayaCategoryMeta>();
    for (const cat of SWARODAYA_CATEGORIES) {
      baseMap.set(cat.key, cat);
    }

    try {
      const rs = await bunnyExecute({
        sql: `SELECT key, sort_order, data_json FROM swarodaya_categories_sql ORDER BY sort_order ASC, created_at ASC`,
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
            color: String(parsed.color || 'from-teal-600 to-cyan-700'),
            isCustom: true,
          });
        } catch {
          // ignore malformed custom category
        }
      }
    } catch (err) {
      console.warn('[BunnySwarodayaRepo] listSwarodayaCategories fallback:', err);
    }

    const sorted = Array.from(baseMap.values()).sort((a, b) => a.order - b.order);
    cachedCategories = { rows: sorted, at: Date.now() };
    return sorted;
  })().finally(() => {
    categoriesLoadPromise = null;
  });

  return categoriesLoadPromise;
}

export async function createOrUpdateSwarodayaCategory(input: {
  key?: string;
  titleHi: string;
  titleEn: string;
  descriptionHi?: string;
  descriptionEn?: string;
  doSummaryHi?: string;
  doSummaryEn?: string;
  dontSummaryHi?: string;
  dontSummaryEn?: string;
}): Promise<SwarodayaCategoryMeta> {
  await ensureSwarodayaTables();
  const existing = await listSwarodayaCategories();
  const maxOrder = existing.reduce((m, c) => Math.max(m, c.order), SWARODAYA_CATEGORIES.length);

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
    color: 'from-teal-600 to-cyan-700',
  };

  const now = new Date().toISOString();
  await bunnyExecute({
    sql: `INSERT INTO swarodaya_categories_sql (key, sort_order, data_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`,
    args: [key, order, JSON.stringify(payload), now, now],
  });
  invalidateSwarodayaCache();

  return {
    key,
    order,
    ...payload,
    isCustom: true,
  };
}

async function loadAllSwarodayaVersesCached(): Promise<SwarodayaVerseRecord[]> {
  if (cachedVerses && Date.now() - cachedVerses.at < CACHE_TTL_MS) {
    return cachedVerses.rows;
  }
  if (versesLoadPromise) return versesLoadPromise;

  versesLoadPromise = (async () => {
    await seedDefaultSwarodayaIfEmpty();

    const rs = await bunnyExecute({
      sql: `SELECT id, chapter, shlok_number, category, is_published, data_json, created_at, updated_at
            FROM swarodaya_sql
            ORDER BY chapter ASC, shlok_number ASC, created_at ASC`,
      args: [],
    });

    const rows = rs.rows.map(rowToVerse).filter((x): x is SwarodayaVerseRecord => x !== null);
    cachedVerses = { rows, at: Date.now() };
    return rows;
  })().finally(() => {
    versesLoadPromise = null;
  });

  return versesLoadPromise;
}

export async function listSwarodayaVerses(filters?: {
  chapter?: string | null;
  category?: string | null;
  search?: string | null;
  publishedOnly?: boolean;
}): Promise<SwarodayaVerseRecord[]> {
  let rows = await loadAllSwarodayaVersesCached();

  if (filters?.publishedOnly) {
    rows = rows.filter((x) => x.isPublished);
  }
  if (filters?.chapter && filters.chapter !== 'all') {
    rows = rows.filter((x) => x.chapter === filters.chapter);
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

export async function createSwarodayaVerse(input: SwarodayaVerseInput): Promise<SwarodayaVerseRecord> {
  await ensureSwarodayaTables();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const payload = buildVersePayload(input);
  const shlokNumber = Math.max(1, Number(input.shlokNumber) || 1);
  const isPublished = input.isPublished !== false;

  await bunnyExecute({
    sql: `INSERT INTO swarodaya_sql (id, chapter, shlok_number, category, is_published, data_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.chapter,
      shlokNumber,
      input.category,
      isPublished ? 1 : 0,
      JSON.stringify(payload),
      now,
      now,
    ],
  });
  invalidateSwarodayaCache();

  return {
    id,
    _id: id,
    chapter: input.chapter,
    shlokNumber,
    category: input.category,
    ...payload,
    isPublished,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateSwarodayaVerse(
  id: string,
  patch: Partial<SwarodayaVerseInput>
): Promise<SwarodayaVerseRecord | null> {
  await ensureSwarodayaTables();
  const existingRs = await bunnyExecute({
    sql: `SELECT id, chapter, shlok_number, category, is_published, data_json, created_at, updated_at
          FROM swarodaya_sql WHERE id = ? LIMIT 1`,
    args: [id],
  });
  const row = existingRs.rows[0];
  if (!row) return null;
  const existing = rowToVerse(row);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextChapter = (patch.chapter ?? existing.chapter) as SwarodayaChapterKey;
  const nextNum =
    patch.shlokNumber !== undefined ? Math.max(1, Number(patch.shlokNumber) || 1) : existing.shlokNumber;
  const nextCategory = (patch.category ?? existing.category) as SwarodayaCategoryKey;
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
    sql: `UPDATE swarodaya_sql
          SET chapter = ?, shlok_number = ?, category = ?, is_published = ?, data_json = ?, updated_at = ?
          WHERE id = ?`,
    args: [
      nextChapter,
      nextNum,
      nextCategory,
      nextPublished ? 1 : 0,
      JSON.stringify(payload),
      now,
      id,
    ],
  });
  invalidateSwarodayaCache();

  return {
    ...existing,
    chapter: nextChapter,
    shlokNumber: nextNum,
    category: nextCategory,
    isPublished: nextPublished,
    ...payload,
    updatedAt: now,
  };
}

export async function deleteSwarodayaVerse(id: string): Promise<boolean> {
  await ensureSwarodayaTables();
  const existing = await bunnyExecute({
    sql: `SELECT id FROM swarodaya_sql WHERE id = ? LIMIT 1`,
    args: [id],
  });
  if (existing.rows.length === 0) return false;
  await bunnyExecute({ sql: `DELETE FROM swarodaya_sql WHERE id = ?`, args: [id] });
  invalidateSwarodayaCache();
  return true;
}

export async function bulkImportSwarodayaVerses(items: SwarodayaVerseInput[]): Promise<number> {
  await ensureSwarodayaTables();
  const valid = items.filter((x) => x && x.originalText && x.originalText.trim());
  if (valid.length === 0) return 0;

  const now = new Date().toISOString();
  const statements: InStatement[] = valid.map((item) => ({
    sql: `INSERT INTO swarodaya_sql (id, chapter, shlok_number, category, is_published, data_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      crypto.randomUUID(),
      item.chapter,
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
  invalidateSwarodayaCache();
  return valid.length;
}
