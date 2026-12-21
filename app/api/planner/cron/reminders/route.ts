import { NextRequest, NextResponse } from 'next/server';
import {
  canSendDailyWhatsAppReminder,
  listDueWhatsAppTasks,
  listPlannerCategories,
  markTaskWhatsAppReminded,
} from '@/lib/bunnyStandalonePlannerRepo';
import { sendWhatsAppTaskReminder } from '@/lib/plannerNotifications';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handleCron(req: NextRequest) {
  const secret = (process.env.CRON_SECRET || '').trim();
  const auth = req.headers.get('authorization') || '';

  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const due = await listDueWhatsAppTasks();
  let sent = 0;
  let skippedCap = 0;
  let failed = 0;

  const catCache = new Map<string, Map<string, string>>();

  for (const { task, user } of due) {
    const allowed = await canSendDailyWhatsAppReminder(user.id);
    if (!allowed) {
      skippedCap++;
      continue;
    }

    let userCats = catCache.get(user.id);
    if (!userCats) {
      const cats = await listPlannerCategories(user.id);
      userCats = new Map(cats.map((c) => [c.id, `${c.icon} ${c.name}`]));
      catCache.set(user.id, userCats);
    }

    const res = await sendWhatsAppTaskReminder({
      phone: user.phone,
      userName: user.name,
      title: task.title,
      categoryName: userCats.get(task.categoryId) || '',
      dueDate: task.dueDate,
      dueTime: task.dueTime,
      preReminderMins: task.preReminderMins,
      repeatType: task.repeatType,
    });

    if (res.success) {
      await markTaskWhatsAppReminded(user.id, task);
      sent++;
    } else {
      failed++;
    }

    // Anti-ban spacing between outbound WhatsApp reminders
    if (due.length > 1) {
      await new Promise((resolve) => setTimeout(resolve, 2500));
    }
  }

  return NextResponse.json({
    success: true,
    checked: due.length,
    sent,
    skippedCap,
    failed,
  });
}

export async function GET(req: NextRequest) {
  return handleCron(req);
}

export async function POST(req: NextRequest) {
  return handleCron(req);
}
