import { bunnyExecute } from '@/lib/bunnyDatabase';

interface TimeSlotRecommendation {
  time: string;
  description: string;
  imageUrl?: string;
  videoUrl?: string;
  pdfUrl?: string;
}

interface TimeRecommendationDoc {
  _id?: string;
  rituId: string;
  timeSlots: TimeSlotRecommendation[];
  updatedAt: string;
  createdAt: string;
}

async function ensureTimeRecommendationsTable() {
  await bunnyExecute(`
    CREATE TABLE IF NOT EXISTS ritucharya_time_recommendations_sql (
      ritu_id TEXT PRIMARY KEY,
      time_slots_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rituId = searchParams.get('rituId');

    await ensureTimeRecommendationsTable();

    if (rituId) {
      const rs = await bunnyExecute({
        sql: 'SELECT ritu_id, time_slots_json, created_at, updated_at FROM ritucharya_time_recommendations_sql WHERE ritu_id = ?',
        args: [rituId],
      });
      if (rs.rows.length === 0) return Response.json(null);
      const row = rs.rows[0];
      return Response.json({
        _id: String(row.ritu_id),
        rituId: String(row.ritu_id),
        timeSlots: JSON.parse(String(row.time_slots_json || '[]')),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
      });
    }

    const rs = await bunnyExecute('SELECT ritu_id, time_slots_json, created_at, updated_at FROM ritucharya_time_recommendations_sql');
    const docs: TimeRecommendationDoc[] = rs.rows.map((row) => ({
      _id: String(row.ritu_id),
      rituId: String(row.ritu_id),
      timeSlots: JSON.parse(String(row.time_slots_json || '[]')),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }));
    return Response.json(docs);
  } catch (error) {
    console.error('GET error:', error);
    return Response.json({ error: 'Failed to fetch recommendations' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as TimeRecommendationDoc;
    const { rituId, timeSlots } = body;

    if (!rituId || !Array.isArray(timeSlots)) {
      return Response.json({ error: 'Invalid data' }, { status: 400 });
    }

    await ensureTimeRecommendationsTable();
    const now = new Date().toISOString();

    const existing = await bunnyExecute({
      sql: 'SELECT 1 FROM ritucharya_time_recommendations_sql WHERE ritu_id = ?',
      args: [rituId],
    });

    await bunnyExecute({
      sql: `INSERT INTO ritucharya_time_recommendations_sql (ritu_id, time_slots_json, created_at, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(ritu_id) DO UPDATE SET time_slots_json = excluded.time_slots_json, updated_at = excluded.updated_at`,
      args: [rituId, JSON.stringify(timeSlots), now, now],
    });

    return Response.json({ success: true, matchedCount: existing.rows.length });
  } catch (error) {
    console.error('POST error:', error);
    return Response.json({ error: 'Failed to save recommendations' }, { status: 500 });
  }
}
