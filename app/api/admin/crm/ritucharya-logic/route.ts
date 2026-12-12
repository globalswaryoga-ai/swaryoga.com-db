/**
 * Ritucharya Logic Table API (Bunny Database)
 */
import { NextRequest, NextResponse } from 'next/server';
import { listRitucharyaKvByKind, upsertRitucharyaKv } from '@/lib/bunnyRitucharyaRepository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const rows = await listRitucharyaKvByKind('logic');
    return NextResponse.json({ success: true, rows });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { ritu, phase, ...rest } = body;
    if (!ritu || !phase) {
      return NextResponse.json({ success: false, error: 'ritu and phase required' }, { status: 400 });
    }
    const row = await upsertRitucharyaKv('logic', String(ritu), String(phase), { ritu, phase, ...rest });
    return NextResponse.json({ success: true, row });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { rows } = await req.json();
    if (!Array.isArray(rows)) {
      return NextResponse.json({ success: false, error: 'rows array required' }, { status: 400 });
    }
    await Promise.all(
      rows
        .filter((row: any) => row?.ritu && row?.phase)
        .map((row: any) => upsertRitucharyaKv('logic', String(row.ritu), String(row.phase), row))
    );
    return NextResponse.json({ success: true, saved: rows.length });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
