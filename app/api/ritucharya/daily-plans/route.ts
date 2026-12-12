/**
 * Ritucharya Daily Plans API (Bunny Database)
 */
import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { resolvePlannerOwnerId } from '@/lib/bunnyNotesRepository';
import {
  getBunnyRitucharyaDailyPlan,
  upsertBunnyRitucharyaDailyPlan,
} from '@/lib/bunnyRitucharyaRepository';

export const dynamic = 'force-dynamic';

function authOwner(req: NextRequest): string | null {
  const token = req.headers.get('authorization')?.split('Bearer ')[1];
  if (!token) return null;
  const decoded = verifyToken(token);
  return resolvePlannerOwnerId(decoded);
}

export async function GET(req: NextRequest) {
  try {
    const ownerId = authOwner(req);
    if (!ownerId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const date = new URL(req.url).searchParams.get('date');
    const plan = await getBunnyRitucharyaDailyPlan(ownerId, date);
    return NextResponse.json({ success: true, plan: plan || null });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ownerId = authOwner(req);
    if (!ownerId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json();
    if (!body.date) return NextResponse.json({ error: 'Missing date' }, { status: 400 });
    const plan = await upsertBunnyRitucharyaDailyPlan(ownerId, String(body.date), body);
    return NextResponse.json({ success: true, plan });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
