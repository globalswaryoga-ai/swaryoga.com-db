import { NextRequest, NextResponse } from 'next/server';
import {
  deletePlannerItem,
  importSwarYogaPlannerItemsIfEmpty,
  listPlannerItems,
  savePlannerItem,
  type PlannerItemType,
} from '@/lib/bunnyStandalonePlannerRepo';
import { getAuthedPlannerUser } from '@/lib/plannerAuth';

export const dynamic = 'force-dynamic';

const VALID_TYPES = new Set<PlannerItemType>([
  'vision',
  'action_plan',
  'goal',
  'word',
  'diamond_person',
  'event',
  'day_plan',
  'journal',
  'clock_preset',
  'sadhana_session',
  'wheel_of_life',
  'achievement',
]);

export async function GET(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const rawType = req.nextUrl.searchParams.get('type') as PlannerItemType | null;
  const itemType = rawType && VALID_TYPES.has(rawType) ? rawType : undefined;

  const items = await listPlannerItems(authed.userId, itemType);
  return NextResponse.json({ success: true, items });
}

export async function POST(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();

  if (body?.action === 'import_swaryoga') {
    const imported = await importSwarYogaPlannerItemsIfEmpty(authed.userId, authed.email);
    const items = await listPlannerItems(authed.userId);
    return NextResponse.json({ success: true, imported, items });
  }

  const itemType = body?.itemType as PlannerItemType;
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  if (!VALID_TYPES.has(itemType) || !title) {
    return NextResponse.json(
      { success: false, error: 'Valid itemType and title are required.' },
      { status: 400 }
    );
  }

  const item = await savePlannerItem(authed.userId, {
    id: body?.id,
    itemType,
    title,
    category: body?.category,
    data: body?.data,
    sortOrder: body?.sortOrder,
  });
  return NextResponse.json({ success: true, item }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id') || '';
  if (!id) return NextResponse.json({ success: false, error: 'Missing id' }, { status: 400 });

  await deletePlannerItem(authed.userId, id);
  return NextResponse.json({ success: true });
}
