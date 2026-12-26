import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/crm-handlers';
import { getAdminLifePlannerReport } from '@/lib/bunnyAdminPlannerReport';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = verifyToken(authHeader.split(' ')[1]);
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid token' }, { status: 401 });
    }

    if (!isSuperAdmin(decoded)) {
      return NextResponse.json({ success: false, error: 'Super Admin access required' }, { status: 403 });
    }

    const report = await getAdminLifePlannerReport();
    return NextResponse.json({
      success: true,
      ...report,
    });
  } catch (err: any) {
    console.error('[Admin Life Planner GET Error]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load Life Planner admin report' },
      { status: 500 }
    );
  }
}
