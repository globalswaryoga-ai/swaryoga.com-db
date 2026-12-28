import type {
  PlannerCategory,
  PlannerItem,
  PlannerTask,
} from '@/components/planner/types';
import { addDaysYmd } from './plannerBillSchedule';

export interface HorizonBucketProgress {
  label: string;
  total: number;
  done: number;
  pct: number;
  detail: string;
}

export interface AutoHorizonSummary {
  week: HorizonBucketProgress;
  month: HorizonBucketProgress;
  year: HorizonBucketProgress;
}

export interface VisionConnectionRollup {
  visionId: string;
  visionTitle: string;
  category: string;
  planCount: number;
  goalTotal: number;
  goalDone: number;
  linkedTaskTotal: number;
  linkedTaskDone: number;
  linkedHabitTotal: number;
  overallPct: number;
}

function norm(s?: string | null): string {
  return String(s || '')
    .trim()
    .toLowerCase();
}

/**
 * Matches any item or task to a parent Vision automatically:
 * 1) Explicit visionId or actionPlanId->visionId (created via Guide / Action Plan)
 * 2) For existing/old items without visionId: automatic category/keyword match
 */
export function resolveParentVision(
  entry: {
    visionId?: string;
    actionPlanId?: string;
    categoryName?: string;
    title?: string;
    notes?: string;
  },
  visions: PlannerItem[],
  actionPlans: PlannerItem[]
): PlannerItem | null {
  if (visions.length === 0) return null;

  if (entry.visionId) {
    const exact = visions.find((v) => v.id === entry.visionId);
    if (exact) return exact;
  }

  if (entry.actionPlanId) {
    const plan = actionPlans.find((p) => p.id === entry.actionPlanId);
    const pid = plan?.data?.visionId;
    if (pid) {
      const exact = visions.find((v) => v.id === pid);
      if (exact) return exact;
    }
  }

  // Check if notes carry a Guide tag like "[Vision: Health]" or "visionId:"
  const notesLow = norm(entry.notes);
  if (notesLow) {
    for (const v of visions) {
      const vt = norm(v.title);
      if (vt.length >= 4 && notesLow.includes(vt)) return v;
    }
  }

  // Auto-match by Category (e.g. Health task/goal <-> Health vision)
  const catLow = norm(entry.categoryName);
  if (catLow && catLow !== 'general' && catLow !== 'all') {
    const catMatch = visions.find((v) => {
      const vc = norm(v.category);
      return vc === catLow || vc.includes(catLow) || catLow.includes(vc);
    });
    if (catMatch) return catMatch;
  }

  // Fallback keyword match between title and vision category/title
  const titleWords = norm(entry.title)
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  for (const w of titleWords) {
    const kwMatch = visions.find((v) => norm(v.category).includes(w) || norm(v.title).includes(w));
    if (kwMatch) return kwMatch;
  }

  return null;
}

/**
 * Automatically groups ALL existing tasks, goals, milestones, habits & visions
 * into Week, Month, and Year progress — works immediately for existing users
 * even if they never use the Guide wizard.
 */
export function computeAutoHorizonSummary(
  tasks: PlannerTask[],
  items: PlannerItem[],
  todayStr: string
): AutoHorizonSummary {
  const weekEndStr = addDaysYmd(todayStr, 6);
  const weekStartStr = addDaysYmd(todayStr, -6);
  const monthPrefix = todayStr.slice(0, 7);
  const yearPrefix = todayStr.slice(0, 4);

  const goals = items.filter((i) => i.itemType === 'goal');
  const actionPlans = items.filter((i) => i.itemType === 'action_plan');
  const visions = items.filter((i) => i.itemType === 'vision');
  const habits = items.filter((i) => i.itemType === 'journal' && i.data?.section === 'habits');

  // ── THIS WEEK (today..+6d tasks/goals + last 7d habit check-ins) ──
  const weekTasks = tasks.filter(
    (t) => t.dueDate >= weekStartStr && t.dueDate <= weekEndStr
  );
  const weekTasksDone = weekTasks.filter((t) => t.status === 'completed').length;

  const weekGoals = goals.filter((g) => {
    const d = String(g.data?.targetDate || g.data?.startDate || '').slice(0, 10);
    return d >= weekStartStr && d <= weekEndStr;
  });
  const weekGoalsDone = weekGoals.filter((g) => Boolean(g.data?.done || g.data?.completed)).length;

  let weekHabitSlots = 0;
  let weekHabitDone = 0;
  if (habits.length > 0) {
    for (let i = 0; i < 7; i++) {
      const d = addDaysYmd(todayStr, -i);
      for (const hb of habits) {
        weekHabitSlots += 1;
        if (hb.data?.habitCompletedDates?.[d]) weekHabitDone += 1;
      }
    }
  }

  const weekTotal = weekTasks.length + weekGoals.length + weekHabitSlots;
  const weekDone = weekTasksDone + weekGoalsDone + weekHabitDone;
  const weekPct = weekTotal > 0 ? Math.round((weekDone / weekTotal) * 100) : 0;

  // ── THIS MONTH (YYYY-MM tasks + goals + milestones + today's month habits) ──
  const monthTasks = tasks.filter((t) => String(t.dueDate || '').startsWith(monthPrefix));
  const monthTasksDone = monthTasks.filter((t) => t.status === 'completed').length;

  const monthGoals = goals.filter((g) => {
    const d = String(g.data?.targetDate || g.data?.startDate || g.createdAt || '').slice(0, 7);
    return d === monthPrefix || !d;
  });
  const monthGoalsDone = monthGoals.filter((g) => Boolean(g.data?.done || g.data?.completed)).length;

  let monthMsTotal = 0;
  let monthMsDone = 0;
  for (const ap of actionPlans) {
    const msList = Array.isArray(ap.data?.milestones) ? ap.data.milestones : [];
    for (const ms of msList) {
      const d = String(ms.endDate || ms.startDate || '').slice(0, 7);
      if (d === monthPrefix) {
        monthMsTotal += 1;
        const subs = Array.isArray(ms.items) ? ms.items : [];
        if (subs.length > 0 && subs.every((s: any) => Boolean(s.done))) {
          monthMsDone += 1;
        }
      }
    }
  }

  const monthTotal = monthTasks.length + monthGoals.length + monthMsTotal;
  const monthDone = monthTasksDone + monthGoalsDone + monthMsDone;
  const monthPct = monthTotal > 0 ? Math.round((monthDone / monthTotal) * 100) : 0;

  // ── THIS YEAR (YYYY visions + action plans + all goals) ──
  const yearGoalsDone = goals.filter((g) => Boolean(g.data?.done || g.data?.completed)).length;
  let planMsTotal = 0;
  let planMsDone = 0;
  for (const ap of actionPlans) {
    const msList = Array.isArray(ap.data?.milestones) ? ap.data.milestones : [];
    for (const ms of msList) {
      planMsTotal += 1;
      const subs = Array.isArray(ms.items) ? ms.items : [];
      if (subs.length > 0 && subs.every((s: any) => Boolean(s.done))) {
        planMsDone += 1;
      }
    }
  }
  const yearVisions = visions.filter((v) => {
    const td = String(v.data?.targetDate || '').slice(0, 4);
    return !td || td >= yearPrefix;
  });
  const yearTotal = goals.length + planMsTotal + yearVisions.length;
  const yearDone = yearGoalsDone + planMsDone;
  const yearPct =
    goals.length + planMsTotal > 0
      ? Math.round(((yearGoalsDone + planMsDone) / (goals.length + planMsTotal)) * 100)
      : 0;

  return {
    week: {
      label: 'This Week',
      total: weekTotal,
      done: weekDone,
      pct: weekPct,
      detail: `${weekTasksDone}/${weekTasks.length} tasks • ${weekHabitDone} habit checks`,
    },
    month: {
      label: 'This Month',
      total: monthTotal,
      done: monthDone,
      pct: monthPct,
      detail: `${monthGoalsDone}/${monthGoals.length} goals • ${monthTasksDone}/${monthTasks.length} tasks`,
    },
    year: {
      label: 'This Year',
      total: yearTotal,
      done: yearDone,
      pct: yearPct,
      detail: `${visions.length} visions • ${actionPlans.length} plans`,
    },
  };
}

/**
 * Computes auto-connected Vision -> Plan -> Goals -> Tasks -> Habits rollup
 * for every Vision card (works automatically via explicit IDs + category matching).
 */
export function computeVisionRollups(
  visions: PlannerItem[],
  actionPlans: PlannerItem[],
  goals: PlannerItem[],
  habits: PlannerItem[],
  tasks: PlannerTask[],
  categories: PlannerCategory[],
  todayStr: string
): Map<string, VisionConnectionRollup> {
  const catNameById = new Map<string, string>();
  for (const c of categories) catNameById.set(c.id, c.name);

  const rollups = new Map<string, VisionConnectionRollup>();
  for (const v of visions) {
    rollups.set(v.id, {
      visionId: v.id,
      visionTitle: v.title,
      category: v.category || 'General',
      planCount: 0,
      goalTotal: 0,
      goalDone: 0,
      linkedTaskTotal: 0,
      linkedTaskDone: 0,
      linkedHabitTotal: 0,
      overallPct: 0,
    });
  }

  for (const ap of actionPlans) {
    const parent = resolveParentVision(
      {
        visionId: ap.data?.visionId,
        categoryName: ap.category,
        title: ap.title,
        notes: ap.data?.notes,
      },
      visions,
      actionPlans
    );
    if (!parent) continue;
    const rec = rollups.get(parent.id);
    if (rec) rec.planCount += 1;
  }

  for (const g of goals) {
    const parent = resolveParentVision(
      {
        visionId: g.data?.visionId,
        actionPlanId: g.data?.actionPlanId,
        categoryName: g.category,
        title: g.title,
        notes: g.data?.notes,
      },
      visions,
      actionPlans
    );
    if (!parent) continue;
    const rec = rollups.get(parent.id);
    if (rec) {
      rec.goalTotal += 1;
      if (g.data?.done || g.data?.completed) rec.goalDone += 1;
    }
  }

  for (const t of tasks) {
    const parent = resolveParentVision(
      {
        categoryName: catNameById.get(t.categoryId) || '',
        title: t.title,
        notes: t.notes,
      },
      visions,
      actionPlans
    );
    if (!parent) continue;
    const rec = rollups.get(parent.id);
    if (rec) {
      rec.linkedTaskTotal += 1;
      if (t.status === 'completed') rec.linkedTaskDone += 1;
    }
  }

  for (const h of habits) {
    const parent = resolveParentVision(
      {
        visionId: h.data?.visionId,
        categoryName: h.category,
        title: h.title,
        notes: h.data?.description,
      },
      visions,
      actionPlans
    );
    if (!parent) continue;
    const rec = rollups.get(parent.id);
    if (rec) {
      rec.linkedHabitTotal += 1;
      if (h.data?.habitCompletedDates?.[todayStr]) {
        rec.linkedTaskDone += 1;
      }
      rec.linkedTaskTotal += 1;
    }
  }

  Array.from(rollups.values()).forEach((rec) => {
    const tot = rec.goalTotal + rec.linkedTaskTotal;
    const done = rec.goalDone + rec.linkedTaskDone;
    rec.overallPct = tot > 0 ? Math.round((done / tot) * 100) : 0;
  });

  return rollups;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Formats YYYY-MM-DD cleanly into short mobile form, e.g. '10 Jan'. */
export function formatShortDateLabel(ymd?: string | null): string {
  const s = String(ymd || '').trim().slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return s;
  const mon = SHORT_MONTHS[Number(m[2]) - 1] || m[2];
  return `${Number(m[3])} ${mon}`;
}

/** Formats YYYY-MM-DD range cleanly into compact mobile form, e.g. '1–31 Jan' or '1 Mar–30 Apr'. */
export function formatShortRangeLabel(startYmd?: string | null, endYmd?: string | null): string {
  const s = String(startYmd || '').trim().slice(0, 10);
  const e = String(endYmd || '').trim().slice(0, 10);
  if (s && e) {
    const sm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    const em = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e);
    if (sm && em && sm[1] === em[1] && sm[2] === em[2]) {
      const mon = SHORT_MONTHS[Number(sm[2]) - 1] || sm[2];
      return `${Number(sm[3])}–${Number(em[3])} ${mon}`;
    }
    return `${formatShortDateLabel(s)}–${formatShortDateLabel(e)}`;
  }
  return formatShortDateLabel(s || e);
}
