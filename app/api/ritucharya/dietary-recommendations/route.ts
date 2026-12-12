/**
 * API: Manage and fetch Ritucharya dietary recommendations (Bunny Database)
 */
import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { getRitucharyaKv, upsertRitucharyaKv } from '@/lib/bunnyRitucharyaRepository';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const ritu = searchParams.get('ritu');
    const phase = searchParams.get('phase');

    if (!ritu || !phase) {
      return NextResponse.json({ error: 'Missing ritu or phase parameter' }, { status: 400 });
    }

    const recommendation = await getRitucharyaKv('dietary_recommendation', ritu, phase);

    return NextResponse.json(
      {
        success: true,
        data: recommendation || null,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[Dietary Recommendations Bunny API] GET error:', error);
    return NextResponse.json({ error: error?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded?.isAdmin) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const { ritu, phase, title, tasteRecommendations, avoidRecommendations, additionalNotes } = body;

    if (!ritu || !phase) {
      return NextResponse.json({ error: 'Missing ritu or phase' }, { status: 400 });
    }

    const recommendation = await upsertRitucharyaKv('dietary_recommendation', String(ritu), String(phase), {
      ritu: String(ritu),
      phase: String(phase),
      title,
      tasteRecommendations,
      avoidRecommendations,
      additionalNotes,
    });

    return NextResponse.json(
      {
        success: true,
        data: recommendation,
        message: `Recommendations for ${ritu} ${phase} saved successfully`,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('[Dietary Recommendations Bunny API] POST error:', error);
    return NextResponse.json({ error: error?.message || 'Internal server error' }, { status: 500 });
  }
}
