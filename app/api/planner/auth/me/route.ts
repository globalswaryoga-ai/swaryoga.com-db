import { NextRequest, NextResponse } from 'next/server';
import {
  getStandaloneUserById,
  updateStandaloneUserProfile,
} from '@/lib/bunnyStandalonePlannerRepo';
import { getAuthedPlannerUser } from '@/lib/plannerAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const user = await getStandaloneUserById(authed.userId);
  if (!user) {
    return NextResponse.json({ success: false, error: 'Account not found' }, { status: 404 });
  }
  return NextResponse.json({ success: true, user });
}

export async function PUT(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const body = await req.json();
  const updated = await updateStandaloneUserProfile(authed.userId, {
    name: typeof body?.name === 'string' ? body.name : undefined,
    phone: typeof body?.phone === 'string' ? body.phone : undefined,
    timezone: typeof body?.timezone === 'string' ? body.timezone : undefined,
    whatsappOptIn: typeof body?.whatsappOptIn === 'boolean' ? body.whatsappOptIn : undefined,
    dailyDigestTime: typeof body?.dailyDigestTime === 'string' ? body.dailyDigestTime : undefined,
  });
  return NextResponse.json({ success: true, user: updated });
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.delete('lp_token');
  return res;
}
