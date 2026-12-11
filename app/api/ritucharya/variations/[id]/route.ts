import { NextRequest, NextResponse } from 'next/server';
import { bunnyExecute } from '@/lib/bunnyDatabase';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await bunnyExecute(`
      CREATE TABLE IF NOT EXISTS ritucharya_variations_sql (
        id TEXT PRIMARY KEY,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT
      )
    `);

    const result = await bunnyExecute({
      sql: 'DELETE FROM ritucharya_variations_sql WHERE id = ?',
      args: [String(params.id)],
    });

    if (result.rowsAffected === 0) {
      return NextResponse.json({ error: 'Variation not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting variation:', error);
    return NextResponse.json({ error: 'Failed to delete variation' }, { status: 500 });
  }
}
