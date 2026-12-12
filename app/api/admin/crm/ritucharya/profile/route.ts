/**
 * Ritucharya Profile API (Bunny Database)
 */
import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { resolvePlannerOwnerId } from '@/lib/bunnyNotesRepository';
import { getRitucharyaKv, upsertRitucharyaKv } from '@/lib/bunnyRitucharyaRepository';
import { getClimateRitu, getCurrentSeasonByDate, getRituBySeason } from '@/lib/ritucharya/seasons';

export const dynamic = 'force-dynamic';

function auth(req: NextRequest): string | null {
  const token = req.headers.get('authorization')?.split('Bearer ')[1];
  if (!token) return null;
  const decoded = verifyToken(token);
  return resolvePlannerOwnerId(decoded);
}

function resolveRitu(weather: any): string {
  const byWeather = getClimateRitu(
    Number(weather?.temp ?? 25),
    Number(weather?.humidity ?? 50),
    String(weather?.description || '')
  );
  return byWeather || getCurrentSeasonByDate();
}

export async function GET(req: NextRequest) {
  try {
    const userId = auth(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const doc = await getRitucharyaKv('profile', userId);
    if (!doc) return NextResponse.json({ success: true, profile: null });

    const ritu = doc.rituId ? getRituBySeason(doc.rituId) : null;
    return NextResponse.json({ success: true, profile: doc, ritu: ritu || null });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = auth(req);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const existing = (await getRitucharyaKv('profile', userId)) || {};
    const set: any = { ...existing, userId };

    if (body.country !== undefined) set.country = body.country || '';
    if (body.state !== undefined) set.state = body.state || '';
    if (body.city !== undefined) set.city = body.city || '';
    if (body.rituPhase !== undefined) set.rituPhase = body.rituPhase || '';
    if (body.pageState !== undefined) set.pageState = body.pageState || {};

    let rituId = '';
    if (body.weather !== undefined) {
      const weather = body.weather || {};
      rituId = resolveRitu(weather);
      set.weather = {
        temp: Number(weather.temp ?? 25),
        tempMin: Number(weather.tempMin ?? 20),
        tempMax: Number(weather.tempMax ?? 30),
        humidity: Number(weather.humidity ?? 50),
        windSpeed: Number(weather.windSpeed ?? 15),
        aqi: Number(weather.aqi ?? 50),
        description: weather.description || '',
        manuallyCorrected: !!weather.manuallyCorrected,
        fetchedAt: weather.fetchedAt || new Date().toISOString(),
      };
      set.rituId = rituId;
    }
    if (body.profile !== undefined) {
      set.profile = {
        name: body.profile?.name || '',
        age: body.profile?.age != null ? Number(body.profile.age) : undefined,
        gender: body.profile?.gender || '',
        prakriti: body.profile?.prakriti || '',
        healthConditions: Array.isArray(body.profile?.healthConditions) ? body.profile.healthConditions : [],
        notes: body.profile?.notes || '',
      };
    }

    const doc: Record<string, any> = await upsertRitucharyaKv('profile', userId, '', set);
    const ritu = getRituBySeason(rituId || String(doc?.rituId || ''));
    return NextResponse.json({ success: true, profile: doc, ritu: ritu || null });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
