import crypto from 'crypto';
import { bunnyExecute } from '@/lib/bunnyDatabase';

let ritucharyaTablesReady = false;

async function ensureRitucharyaTables() {
  if (ritucharyaTablesReady) return;
  try {
    await bunnyExecute({
      sql: `CREATE TABLE IF NOT EXISTS ritucharya_recipes_sql (
        id TEXT PRIMARY KEY,
        category TEXT,
        is_published INTEGER NOT NULL DEFAULT 1,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      args: [],
    });
    await bunnyExecute({
      sql: `CREATE TABLE IF NOT EXISTS ritucharya_daily_plans_sql (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        plan_date TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      args: [],
    });
    await bunnyExecute({
      sql: `CREATE TABLE IF NOT EXISTS ritucharya_kv_sql (
        pk TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        key_a TEXT NOT NULL,
        key_b TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      args: [],
    });
    ritucharyaTablesReady = true;
  } catch (err) {
    console.warn('[BunnyRitucharyaRepo] ensureTables warning:', err);
    ritucharyaTablesReady = true;
  }
}

function parseJsonSafe(raw: unknown, fallback: any = null) {
  try {
    return raw ? JSON.parse(String(raw)) : fallback;
  } catch {
    return fallback;
  }
}

// ── Recipes ────────────────────────────────────────────────────────────────
export async function listBunnyRecipes(filters: { category?: string | null; published?: boolean }) {
  await ensureRitucharyaTables();
  const rs = await bunnyExecute({
    sql: `SELECT id, category, is_published, data_json, created_at, updated_at
          FROM ritucharya_recipes_sql
          ORDER BY created_at DESC`,
    args: [],
  });
  let list = rs.rows.map((r) => {
    const data = parseJsonSafe(r.data_json, {});
    return {
      _id: String(r.id),
      id: String(r.id),
      ...data,
      category: r.category ?? data.category,
      isPublished: Boolean(Number(r.is_published)),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  });
  if (filters.category) {
    list = list.filter((x) => x.category === filters.category);
  }
  if (filters.published) {
    list = list.filter((x) => x.isPublished);
  }
  return list;
}

export async function getBunnyRecipeById(id: string) {
  await ensureRitucharyaTables();
  const rs = await bunnyExecute({
    sql: `SELECT id, category, is_published, data_json, created_at, updated_at FROM ritucharya_recipes_sql WHERE id = ? LIMIT 1`,
    args: [id],
  });
  const r = rs.rows[0];
  if (!r) return null;
  const data = parseJsonSafe(r.data_json, {});
  return {
    _id: String(r.id),
    id: String(r.id),
    ...data,
    category: r.category ?? data.category,
    isPublished: Boolean(Number(r.is_published)),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function createBunnyRecipe(input: Record<string, any>) {
  await ensureRitucharyaTables();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const isPublished = input.isPublished !== false;
  const payload = {
    ...input,
    createdBy: input.userId || 'admin',
    isPublished,
  };
  await bunnyExecute({
    sql: `INSERT INTO ritucharya_recipes_sql (id, category, is_published, data_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [id, String(input.category || ''), isPublished ? 1 : 0, JSON.stringify(payload), now, now],
  });
  return { _id: id, id, ...payload, createdAt: now, updatedAt: now };
}

export async function updateBunnyRecipe(id: string, patch: Record<string, any>) {
  await ensureRitucharyaTables();
  const existing = await getBunnyRecipeById(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  const merged = { ...existing, ...patch, updatedAt: now };
  const isPublished = merged.isPublished !== false;
  await bunnyExecute({
    sql: `UPDATE ritucharya_recipes_sql SET category = ?, is_published = ?, data_json = ?, updated_at = ? WHERE id = ?`,
    args: [String(merged.category || ''), isPublished ? 1 : 0, JSON.stringify(merged), now, id],
  });
  return merged;
}

export async function deleteBunnyRecipe(id: string): Promise<boolean> {
  await ensureRitucharyaTables();
  const existing = await getBunnyRecipeById(id);
  if (!existing) return false;
  await bunnyExecute({ sql: `DELETE FROM ritucharya_recipes_sql WHERE id = ?`, args: [id] });
  return true;
}

// ── Daily Plans ────────────────────────────────────────────────────────────
export async function getBunnyRitucharyaDailyPlan(userId: string, date?: string | null) {
  await ensureRitucharyaTables();
  const uid = userId.trim().toLowerCase();
  const sql = date
    ? `SELECT id, user_id, plan_date, data_json, created_at, updated_at FROM ritucharya_daily_plans_sql WHERE lower(user_id) = ? AND plan_date = ? ORDER BY updated_at DESC LIMIT 1`
    : `SELECT id, user_id, plan_date, data_json, created_at, updated_at FROM ritucharya_daily_plans_sql WHERE lower(user_id) = ? ORDER BY updated_at DESC LIMIT 1`;
  const args = date ? [uid, date] : [uid];
  const rs = await bunnyExecute({ sql, args });
  const r = rs.rows[0];
  if (!r) return null;
  const data = parseJsonSafe(r.data_json, {});
  return {
    _id: String(r.id),
    id: String(r.id),
    userId: String(r.user_id),
    date: String(r.plan_date),
    ...data,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function upsertBunnyRitucharyaDailyPlan(userId: string, date: string, payload: Record<string, any>) {
  await ensureRitucharyaTables();
  const uid = userId.trim().toLowerCase();
  const pk = `${uid}::${date}`;
  const now = new Date().toISOString();
  const data = {
    location: payload.location || {},
    weather: payload.weather || {},
    meals: payload.meals || {},
    rasaBreakdown: payload.rasaBreakdown || {},
  };
  await bunnyExecute({
    sql: `INSERT INTO ritucharya_daily_plans_sql (id, user_id, plan_date, data_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`,
    args: [pk, uid, date, JSON.stringify(data), now, now],
  });
  return { _id: pk, id: pk, userId: uid, date, ...data, updatedAt: now };
}

// ── Generic KV for Dietary Recommendations, Logic, Diet Plans, Profiles ────
export async function getRitucharyaKv(kind: string, keyA: string, keyB = ''): Promise<Record<string, any> | null> {
  await ensureRitucharyaTables();
  const pk = `${kind}::${keyA}::${keyB}`;
  const rs = await bunnyExecute({
    sql: `SELECT data_json, updated_at FROM ritucharya_kv_sql WHERE pk = ? LIMIT 1`,
    args: [pk],
  });
  const r = rs.rows[0];
  if (!r) return null;
  const parsed = parseJsonSafe(r.data_json, null);
  return parsed ? { ...parsed, updatedAt: String(r.updated_at) } : null;
}

export async function listRitucharyaKvByKind(kind: string): Promise<Record<string, any>[]> {
  await ensureRitucharyaTables();
  const rs = await bunnyExecute({
    sql: `SELECT key_a, key_b, data_json, updated_at FROM ritucharya_kv_sql WHERE kind = ? ORDER BY key_a ASC, key_b ASC`,
    args: [kind],
  });
  return rs.rows
    .map((r) => {
      const parsed = parseJsonSafe(r.data_json, null);
      return parsed ? { ...parsed, updatedAt: String(r.updated_at) } : null;
    })
    .filter(Boolean);
}

export async function upsertRitucharyaKv(
  kind: string,
  keyA: string,
  keyB: string,
  data: Record<string, any>
): Promise<Record<string, any>> {
  await ensureRitucharyaTables();
  const pk = `${kind}::${keyA}::${keyB}`;
  const now = new Date().toISOString();
  const payload: Record<string, any> = { ...data, updatedAt: now };
  await bunnyExecute({
    sql: `INSERT INTO ritucharya_kv_sql (pk, kind, key_a, key_b, data_json, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(pk) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`,
    args: [pk, kind, keyA, keyB, JSON.stringify(payload), now],
  });
  return payload;
}
