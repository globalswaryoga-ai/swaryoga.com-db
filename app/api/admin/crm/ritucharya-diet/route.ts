/**
 * Ritucharya Diet Plan API (Bunny Database)
 */
import { NextRequest, NextResponse } from 'next/server';
import {
  getRitucharyaKv,
  listRitucharyaKvByKind,
  upsertRitucharyaKv,
} from '@/lib/bunnyRitucharyaRepository';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const ritu = searchParams.get('ritu');
    const phase = searchParams.get('phase');

    if (ritu && phase) {
      const plan = await getRitucharyaKv('diet_plan', ritu, phase);
      return NextResponse.json({ success: true, plan: plan || null });
    }

    const plans = await listRitucharyaKvByKind('diet_plan');
    return NextResponse.json({ success: true, plans });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { ritu, phase, meals, herbs, lifestyleTips, avoidFoods, specialNotes } = body;
    if (!ritu || !phase) {
      return NextResponse.json({ success: false, error: 'ritu and phase are required' }, { status: 400 });
    }

    const plan = await upsertRitucharyaKv('diet_plan', String(ritu), String(phase), {
      ritu,
      phase,
      meals,
      herbs,
      lifestyleTips,
      avoidFoods,
      specialNotes,
    });

    return NextResponse.json({ success: true, plan });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
