import { NextRequest, NextResponse } from 'next/server';
import {
  createPlannerTask,
  deletePlannerTask,
  getStandaloneUserById,
  listPlannerTasks,
  updatePlannerTask,
} from '@/lib/bunnyStandalonePlannerRepo';
import { getAuthedPlannerUser } from '@/lib/plannerAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const tasks = await listPlannerTasks(authed.userId);
  return NextResponse.json({ success: true, tasks });
}

export async function POST(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const dueDate = typeof body?.dueDate === 'string' ? body.dueDate.trim() : '';
  const dueTime = typeof body?.dueTime === 'string' ? body.dueTime.trim() : '09:00';

  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
    return NextResponse.json(
      { success: false, error: 'Task title and valid dueDate (YYYY-MM-DD) are required.' },
      { status: 400 }
    );
  }

  const user = await getStandaloneUserById(authed.userId);
  const task = await createPlannerTask(authed.userId, user?.timezone || 'Asia/Kolkata', {
    ...body,
    title,
    dueDate,
    dueTime: /^\d{2}:\d{2}$/.test(dueTime) ? dueTime : '09:00',
  });

  return NextResponse.json({ success: true, task }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const id = typeof body?.id === 'string' ? body.id.trim() : '';
  if (!id) {
    return NextResponse.json({ success: false, error: 'Missing task id' }, { status: 400 });
  }

  const user = await getStandaloneUserById(authed.userId);
  const task = await updatePlannerTask(authed.userId, user?.timezone || 'Asia/Kolkata', id, body);
  if (!task) {
    return NextResponse.json({ success: false, error: 'Task not found' }, { status: 404 });
  }
  return NextResponse.json({ success: true, task });
}

export async function DELETE(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id') || '';
  if (!id) return NextResponse.json({ success: false, error: 'Missing id' }, { status: 400 });

  await deletePlannerTask(authed.userId, id);
  return NextResponse.json({ success: true });
}
