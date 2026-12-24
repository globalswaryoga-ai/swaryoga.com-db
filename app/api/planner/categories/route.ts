import { NextRequest, NextResponse } from 'next/server';
import {
  createPlannerCategory,
  deletePlannerCategory,
  listPlannerCategories,
  updatePlannerCategory,
  type PlannerCategorySection,
} from '@/lib/bunnyStandalonePlannerRepo';
import { getAuthedPlannerUser } from '@/lib/plannerAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const categories = await listPlannerCategories(authed.userId);
  return NextResponse.json({ success: true, categories });
}

export async function POST(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name) {
    return NextResponse.json({ success: false, error: 'Category name is required' }, { status: 400 });
  }

  const category = await createPlannerCategory(authed.userId, {
    name,
    section: body?.section as PlannerCategorySection | undefined,
    color: body?.color,
    icon: body?.icon,
    defaultRingtone: body?.defaultRingtone,
  });
  return NextResponse.json({ success: true, category }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const id = typeof body?.id === 'string' ? body.id.trim() : '';
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!id || !name) {
    return NextResponse.json({ success: false, error: 'Category id and name are required' }, { status: 400 });
  }

  const result = await updatePlannerCategory(authed.userId, id, {
    name,
    color: body?.color,
    icon: body?.icon,
    defaultRingtone: body?.defaultRingtone,
  });
  if (!result.category) {
    return NextResponse.json({ success: false, error: 'Category not found' }, { status: 404 });
  }
  return NextResponse.json({
    success: true,
    category: result.category,
    renamedFrom: result.renamedFrom,
  });
}

export async function DELETE(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id') || '';
  if (!id) return NextResponse.json({ success: false, error: 'Missing id' }, { status: 400 });

  await deletePlannerCategory(authed.userId, id);
  return NextResponse.json({ success: true });
}
