import crypto from 'crypto';
import { bunnyExecute } from '@/lib/bunnyDatabase';

let notesTableReady = false;

async function ensureNotesTable() {
  if (notesTableReady) return;
  try {
    await bunnyExecute({
      sql: `CREATE TABLE IF NOT EXISTS notes_sql (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL,
        is_pinned INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      args: [],
    });
    await bunnyExecute({
      sql: `CREATE INDEX IF NOT EXISTS idx_notes_owner ON notes_sql (owner_id, is_pinned, created_at)`,
      args: [],
    });
    notesTableReady = true;
  } catch (err) {
    console.warn('[BunnyNotesRepo] ensureTable warning:', err);
    notesTableReady = true;
  }
}

export function resolvePlannerOwnerId(decoded: any): string | null {
  if (!decoded) return null;
  const email = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
  const userId = decoded.userId || decoded._id || decoded.id;
  const username = decoded.username ? String(decoded.username).trim().toLowerCase() : '';
  return email || (userId ? String(userId).trim().toLowerCase() : '') || username || null;
}

export interface BunnyNoteRecord {
  _id: string;
  id: string;
  userId: string;
  title: string;
  content: string;
  canvasItems: any[];
  colorTheme: string;
  fontFamily: string;
  fontSize: number;
  mood: string;
  tags: string[];
  linkedTo: Record<string, any>;
  attachments: any[];
  isPinned: boolean;
  wordCount: number;
  readingTimeMinutes: number;
  createdAt: string;
  updatedAt: string;
  lastEditedAt?: string;
}

function rowToNote(row: Record<string, any>): BunnyNoteRecord | null {
  try {
    const parsed = JSON.parse(String(row.data_json || '{}'));
    const id = String(row.id);
    return {
      _id: id,
      id,
      userId: String(row.owner_id),
      title: String(row.title || parsed.title || ''),
      content: String(row.content ?? parsed.content ?? ''),
      canvasItems: Array.isArray(parsed.canvasItems) ? parsed.canvasItems : [],
      colorTheme: String(parsed.colorTheme || 'serenity-blue'),
      fontFamily: String(parsed.fontFamily || 'poppins'),
      fontSize: Number(parsed.fontSize || 16),
      mood: String(parsed.mood || 'neutral'),
      tags: Array.isArray(parsed.tags) ? parsed.tags : [],
      linkedTo: parsed.linkedTo && typeof parsed.linkedTo === 'object' ? parsed.linkedTo : {},
      attachments: Array.isArray(parsed.attachments) ? parsed.attachments : [],
      isPinned: Boolean(Number(row.is_pinned) || parsed.isPinned),
      wordCount: Number(parsed.wordCount || 0),
      readingTimeMinutes: Number(parsed.readingTimeMinutes || 0),
      createdAt: String(row.created_at || parsed.createdAt || new Date().toISOString()),
      updatedAt: String(row.updated_at || parsed.updatedAt || new Date().toISOString()),
      lastEditedAt: parsed.lastEditedAt,
    };
  } catch {
    return null;
  }
}

export async function listBunnyNotes(
  ownerId: string,
  filters: { search?: string; tag?: string; visionId?: string; mood?: string; pinned?: boolean; limit?: number; skip?: number }
): Promise<{ notes: BunnyNoteRecord[]; total: number }> {
  await ensureNotesTable();
  const normalizedOwner = ownerId.trim().toLowerCase();
  const rs = await bunnyExecute({
    sql: `SELECT id, owner_id, title, content, data_json, is_pinned, created_at, updated_at
          FROM notes_sql
          WHERE lower(owner_id) = ?
          ORDER BY is_pinned DESC, created_at DESC`,
    args: [normalizedOwner],
  });

  let notes = rs.rows.map(rowToNote).filter((n): n is BunnyNoteRecord => n !== null);

  if (filters.search) {
    const q = filters.search.toLowerCase();
    notes = notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => String(t).toLowerCase().includes(q))
    );
  }
  if (filters.tag) {
    notes = notes.filter((n) => n.tags.includes(filters.tag!));
  }
  if (filters.visionId) {
    notes = notes.filter((n) => n.linkedTo?.visionId === filters.visionId);
  }
  if (filters.mood) {
    notes = notes.filter((n) => n.mood === filters.mood);
  }
  if (filters.pinned) {
    notes = notes.filter((n) => n.isPinned);
  }

  const total = notes.length;
  const skip = Math.max(0, filters.skip || 0);
  const limit = Math.min(100, Math.max(1, filters.limit || 50));
  return { notes: notes.slice(skip, skip + limit), total };
}

export async function createBunnyNote(ownerId: string, input: Record<string, any>): Promise<BunnyNoteRecord> {
  await ensureNotesTable();
  const normalizedOwner = ownerId.trim().toLowerCase();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const safeContent = typeof input.content === 'string' ? input.content : '';
  const wordCount = safeContent.trim() ? safeContent.trim().split(/\s+/).length : 0;
  const readingTimeMinutes = Math.ceil(wordCount / 200);

  const payload = {
    canvasItems: Array.isArray(input.canvasItems) ? input.canvasItems : [],
    colorTheme: input.colorTheme || 'serenity-blue',
    fontFamily: input.fontFamily || 'poppins',
    fontSize: Number(input.fontSize || 16),
    mood: input.mood || 'neutral',
    tags: Array.isArray(input.tags) ? input.tags : [],
    linkedTo: input.linkedTo || {},
    attachments: Array.isArray(input.attachments) ? input.attachments : [],
    isPinned: Boolean(input.isPinned),
    wordCount,
    readingTimeMinutes,
    lastEditedAt: now,
  };

  await bunnyExecute({
    sql: `INSERT INTO notes_sql (id, owner_id, title, content, data_json, is_pinned, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      normalizedOwner,
      String(input.title || '').trim(),
      safeContent,
      JSON.stringify(payload),
      payload.isPinned ? 1 : 0,
      now,
      now,
    ],
  });

  return {
    _id: id,
    id,
    userId: normalizedOwner,
    title: String(input.title || '').trim(),
    content: safeContent,
    ...payload,
    createdAt: now,
    updatedAt: now,
  };
}

export async function updateBunnyNote(
  ownerId: string,
  noteId: string,
  patch: Record<string, any>
): Promise<BunnyNoteRecord | null> {
  await ensureNotesTable();
  const normalizedOwner = ownerId.trim().toLowerCase();
  const existingRs = await bunnyExecute({
    sql: `SELECT id, owner_id, title, content, data_json, is_pinned, created_at, updated_at
          FROM notes_sql WHERE id = ? AND lower(owner_id) = ? LIMIT 1`,
    args: [noteId, normalizedOwner],
  });

  const existingRow = existingRs.rows[0];
  if (!existingRow) return null;
  const existing = rowToNote(existingRow);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextTitle = patch.title !== undefined ? String(patch.title).trim() : existing.title;
  const nextContent = patch.content !== undefined ? String(patch.content) : existing.content;
  const wordCount = nextContent.trim() ? nextContent.trim().split(/\s+/).length : 0;
  const readingTimeMinutes = Math.ceil(wordCount / 200);
  const nextPinned = patch.isPinned !== undefined ? Boolean(patch.isPinned) : existing.isPinned;

  const nextPayload = {
    canvasItems: patch.canvasItems !== undefined ? (Array.isArray(patch.canvasItems) ? patch.canvasItems : []) : existing.canvasItems,
    colorTheme: patch.colorTheme !== undefined ? patch.colorTheme : existing.colorTheme,
    fontFamily: patch.fontFamily !== undefined ? patch.fontFamily : existing.fontFamily,
    fontSize: patch.fontSize !== undefined ? Number(patch.fontSize) : existing.fontSize,
    mood: patch.mood !== undefined ? patch.mood : existing.mood,
    tags: patch.tags !== undefined ? (Array.isArray(patch.tags) ? patch.tags : []) : existing.tags,
    linkedTo: patch.linkedTo !== undefined ? patch.linkedTo : existing.linkedTo,
    attachments: patch.attachments !== undefined ? (Array.isArray(patch.attachments) ? patch.attachments : []) : existing.attachments,
    isPinned: nextPinned,
    wordCount,
    readingTimeMinutes,
    lastEditedAt: now,
  };

  await bunnyExecute({
    sql: `UPDATE notes_sql
          SET title = ?, content = ?, data_json = ?, is_pinned = ?, updated_at = ?
          WHERE id = ? AND lower(owner_id) = ?`,
    args: [
      nextTitle,
      nextContent,
      JSON.stringify(nextPayload),
      nextPinned ? 1 : 0,
      now,
      noteId,
      normalizedOwner,
    ],
  });

  return {
    ...existing,
    title: nextTitle,
    content: nextContent,
    ...nextPayload,
    updatedAt: now,
  };
}

export async function deleteBunnyNote(ownerId: string, noteId: string): Promise<boolean> {
  await ensureNotesTable();
  const normalizedOwner = ownerId.trim().toLowerCase();
  const existing = await bunnyExecute({
    sql: `SELECT id FROM notes_sql WHERE id = ? AND lower(owner_id) = ? LIMIT 1`,
    args: [noteId, normalizedOwner],
  });
  if (existing.rows.length === 0) return false;

  await bunnyExecute({
    sql: `DELETE FROM notes_sql WHERE id = ? AND lower(owner_id) = ?`,
    args: [noteId, normalizedOwner],
  });
  return true;
}
