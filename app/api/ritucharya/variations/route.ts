import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { bunnyExecute } from '@/lib/bunnyDatabase';

async function ensureVariationsTable() {
  await bunnyExecute(`
    CREATE TABLE IF NOT EXISTS ritucharya_variations_sql (
      id TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT
    )
  `);
}

export async function GET(request: NextRequest) {
  try {
    await ensureVariationsTable();
    const rs = await bunnyExecute('SELECT id, data_json, created_at, updated_at FROM ritucharya_variations_sql ORDER BY created_at DESC');
    const variations = rs.rows.map((row) => {
      const data = JSON.parse(String(row.data_json || '{}'));
      return { _id: String(row.id), ...data, createdAt: row.created_at, updatedAt: row.updated_at || undefined };
    });
    return NextResponse.json({ success: true, variations });
  } catch (error) {
    console.error('Error fetching variations:', error);
    return NextResponse.json({ error: 'Failed to fetch variations' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    await ensureVariationsTable();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    await bunnyExecute({
      sql: 'INSERT INTO ritucharya_variations_sql (id, data_json, created_at) VALUES (?, ?, ?)',
      args: [id, JSON.stringify(body), now],
    });

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('Error creating variation:', error);
    return NextResponse.json({ error: 'Failed to create variation' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { _id, ...updateData } = body;

    if (!_id) {
      return NextResponse.json({ error: 'ID required' }, { status: 400 });
    }

    await ensureVariationsTable();
    const existing = await bunnyExecute({
      sql: 'SELECT data_json FROM ritucharya_variations_sql WHERE id = ?',
      args: [String(_id)],
    });
    const prevData = existing.rows.length > 0 ? JSON.parse(String(existing.rows[0].data_json || '{}')) : {};
    const merged = { ...prevData, ...updateData };

    await bunnyExecute({
      sql: 'UPDATE ritucharya_variations_sql SET data_json = ?, updated_at = ? WHERE id = ?',
      args: [JSON.stringify(merged), new Date().toISOString(), String(_id)],
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating variation:', error);
    return NextResponse.json({ error: 'Failed to update variation' }, { status: 500 });
  }
}
