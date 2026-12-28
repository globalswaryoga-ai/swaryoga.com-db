import type {
  PlannerAccBank,
  PlannerAccHolding,
  PlannerAccTransaction,
} from '@/lib/bunnyPlannerAccountingRepo';
import { addDaysYmd, diffDaysYmd, parseYmd, toYmd } from '@/lib/plannerBillSchedule';
import type { PlannerActionMilestone, PlannerItem, PlannerTask } from '@/components/planner/types';

export type GrowthPeriodKey =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_year'
  | 'all_time'
  | 'custom';

export interface ResolvedPeriodRange {
  key: GrowthPeriodKey;
  label: string;
  start: string;
  end: string;
  prevStart: string;
  prevEnd: string;
  daysCount: number;
}

export interface LifeScoreArea {
  key: 'tasks' | 'habits' | 'vision' | 'words' | 'sadhana' | 'journal';
  label: string;
  baseWeight: number;
  effectiveWeight: number;
  configured: boolean;
  pct: number;
  detail: string;
}

export interface LifeScoreResult {
  score: number;
  configuredCount: number;
  activeWeightSum: number;
  areas: LifeScoreArea[];
}

export interface GrowthMilestoneBadge {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  unlocked: boolean;
  progressText: string;
}

export interface GrowthComparisonRow {
  key: 'week' | 'month' | 'quarter' | 'year';
  label: string;
  currentScore: number;
  prevScore: number;
  delta: number;
  status: 'improved' | 'attention' | 'insufficient';
  detail: string;
}

export interface GrowthAchievementItem {
  id: string;
  source: 'custom' | 'goal' | 'vision' | 'action_plan' | 'word' | 'milestone';
  title: string;
  category: string;
  date: string;
  time: string;
  description?: string;
  experience?: string;
  lessonsLearned?: string;
  images?: string[];
  favourite?: boolean;
  pinned?: boolean;
  rawCustomItem?: PlannerItem;
}

export interface NextGrowthAction {
  id: string;
  severity: 'high' | 'medium';
  title: string;
  detail: string;
  targetTab: 'tasks' | 'journal' | 'vision_plan' | 'words_diamond' | 'clock' | 'events';
  ctaLabel: string;
}

export interface MyGrowthSnapshot {
  range: ResolvedPeriodRange;
  lifeScore: LifeScoreResult;
  prevLifeScore: number | null;
  tasks: {
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    pct: number;
  };
  habits: {
    totalGood: number;
    totalNew: number;
    dailyCompletionPct: number;
    currentStreak: number;
    longestStreak: number;
    individual: Array<{
      id: string;
      title: string;
      kind: 'good' | 'new';
      doneDays: number;
      targetDays: number;
      pct: number;
      streak: number;
    }>;
  };
  visionPlansGoals: {
    totalVisions: number;
    activeVisions: number;
    achievedVisions: number;
    completedPlans: number;
    pendingPlans: number;
    achievedGoals: number;
    totalGoals: number;
    pct: number;
    individualGoals: Array<{
      id: string;
      title: string;
      done: boolean;
      pct: number;
      targetDate: string;
    }>;
  };
  words: {
    total: number;
    fulfilled: number;
    pending: number;
    overdue: number;
    pct: number;
  };
  sadhana: {
    pranayamaSessions: number;
    meditationSessions: number;
    totalDurationSec: number;
    practiceDays: number;
    currentStreak: number;
    lifetimeHours: number;
  };
  journal: {
    thoughts: number;
    ideas: number;
    notebook: number;
    goodHabits: number;
    newHabits: number;
    consistencyPct: number;
  };
  finance: {
    income: number;
    expenses: number;
    savings: number;
    assets: number;
    liabilities: number;
    netWorth: number;
    prevSavings: number;
    growthPct: number | null;
    hasPrevData: boolean;
  };
  diamond: {
    totalPeople: number;
    completedCommitments: number;
    upcomingEvents: number;
    pendingFollowUps: number;
  };
  comparisons: GrowthComparisonRow[];
  milestones: GrowthMilestoneBadge[];
  achievements: GrowthAchievementItem[];
  nextActions: NextGrowthAction[];
}

function inRange(dateStr: string | undefined, start: string, end: string): boolean {
  const clean = String(dateStr || '').slice(0, 10);
  if (!clean || clean.length < 10) return false;
  return clean >= start && clean <= end;
}

export function resolvePeriodRange(
  key: GrowthPeriodKey,
  todayStr: string,
  customStart?: string,
  customEnd?: string,
  earliestDate?: string
): ResolvedPeriodRange {
  const base = parseYmd(todayStr) || new Date();
  const y = base.getFullYear();
  const m = base.getMonth();

  let start = todayStr;
  let end = todayStr;
  let prevStart = addDaysYmd(todayStr, -1);
  let prevEnd = prevStart;
  let label = 'Today';

  if (key === 'today') {
    start = todayStr;
    end = todayStr;
    prevStart = addDaysYmd(todayStr, -1);
    prevEnd = prevStart;
    label = `Today (${todayStr})`;
  } else if (key === 'this_week') {
    const dow = base.getDay(); // 0 Sun..6 Sat
    start = addDaysYmd(todayStr, -dow);
    end = addDaysYmd(start, 6);
    prevStart = addDaysYmd(start, -7);
    prevEnd = addDaysYmd(start, -1);
    label = `This Week (${start} → ${end})`;
  } else if (key === 'this_month') {
    start = toYmd(new Date(y, m, 1));
    end = toYmd(new Date(y, m + 1, 0));
    prevStart = toYmd(new Date(y, m - 1, 1));
    prevEnd = toYmd(new Date(y, m, 0));
    label = `This Month (${start.slice(0, 7)})`;
  } else if (key === 'last_month') {
    start = toYmd(new Date(y, m - 1, 1));
    end = toYmd(new Date(y, m, 0));
    prevStart = toYmd(new Date(y, m - 2, 1));
    prevEnd = toYmd(new Date(y, m - 1, 0));
    label = `Last Month (${start.slice(0, 7)})`;
  } else if (key === 'this_quarter') {
    const qStartMonth = Math.floor(m / 3) * 3;
    start = toYmd(new Date(y, qStartMonth, 1));
    end = toYmd(new Date(y, qStartMonth + 3, 0));
    prevStart = toYmd(new Date(y, qStartMonth - 3, 1));
    prevEnd = toYmd(new Date(y, qStartMonth, 0));
    label = `Q${Math.floor(m / 3) + 1} ${y}`;
  } else if (key === 'this_year') {
    start = `${y}-01-01`;
    end = `${y}-12-31`;
    prevStart = `${y - 1}-01-01`;
    prevEnd = `${y - 1}-12-31`;
    label = `This Year (${y})`;
  } else if (key === 'all_time') {
    start = earliestDate && earliestDate < todayStr ? earliestDate : `${y - 2}-01-01`;
    end = todayStr;
    prevStart = start;
    prevEnd = addDaysYmd(start, -1);
    label = 'All Time';
  } else {
    const s = (customStart || addDaysYmd(todayStr, -29)).slice(0, 10);
    const e = (customEnd || todayStr).slice(0, 10);
    start = s <= e ? s : e;
    end = s <= e ? e : s;
    const span = Math.max(1, diffDaysYmd(start, end) + 1);
    prevEnd = addDaysYmd(start, -1);
    prevStart = addDaysYmd(prevEnd, -(span - 1));
    label = `${start} → ${end}`;
  }

  const daysCount = Math.max(1, diffDaysYmd(start, end) + 1);
  return { key, label, start, end, prevStart, prevEnd, daysCount };
}

function computeDateSetStreaks(dateSet: Set<string>, anchorEnd: string): { current: number; longest: number } {
  if (dateSet.size === 0) return { current: 0, longest: 0 };

  let current = 0;
  let cursor = dateSet.has(anchorEnd) ? anchorEnd : addDaysYmd(anchorEnd, -1);
  while (dateSet.has(cursor)) {
    current += 1;
    cursor = addDaysYmd(cursor, -1);
  }

  const sorted = Array.from(dateSet).sort();
  let longest = 0;
  let run = 0;
  let prev = '';
  for (const d of sorted) {
    if (!prev || diffDaysYmd(prev, d) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = d;
  }

  return { current, longest };
}

function computeLifeScoreForWindow(params: {
  tasks: PlannerTask[];
  items: PlannerItem[];
  start: string;
  end: string;
  todayStr: string;
}): LifeScoreResult {
  const { tasks, items, start, end, todayStr } = params;
  const effectiveEnd = end > todayStr ? todayStr : end;
  const elapsedDays = Math.max(1, diffDaysYmd(start, effectiveEnd) + 1);

  // 1. Tasks & daily planning (20%)
  const periodTasks = tasks.filter(
    (t) =>
      inRange(t.dueDate, start, end) ||
      (t.status === 'completed' && inRange(t.completedAt, start, end))
  );
  const periodDayPlan = items.filter(
    (i) => i.itemType === 'day_plan' && (Boolean(i.data?.daily) || inRange(i.data?.date, start, end))
  );
  const tasksDone = periodTasks.filter((t) => t.status === 'completed').length;
  const dayPlanDone = periodDayPlan.filter((dp) =>
    dp.data?.daily
      ? Boolean(dp.data?.completedDates?.[effectiveEnd])
      : dp.data?.status === 'done' || Boolean(dp.data?.done)
  ).length;
  const tasksTotalUnits = periodTasks.length + periodDayPlan.length;
  const tasksConfigured = tasksTotalUnits > 0;
  const tasksPct = tasksConfigured ? Math.round(((tasksDone + dayPlanDone) / tasksTotalUnits) * 100) : 0;

  // 2. Good & new habits (20%)
  const habits = items.filter((i) => i.itemType === 'journal' && i.data?.section === 'habits');
  let habitDoneChecks = 0;
  const habitExpectedChecks = habits.length * Math.min(elapsedDays, 30);
  if (habits.length > 0) {
    const checkStart = elapsedDays > 30 ? addDaysYmd(effectiveEnd, -29) : start;
    const span = Math.max(1, diffDaysYmd(checkStart, effectiveEnd) + 1);
    for (const hb of habits) {
      const cmap = hb.data?.habitCompletedDates || {};
      for (let i = 0; i < span; i++) {
        if (cmap[addDaysYmd(checkStart, i)]) habitDoneChecks += 1;
      }
    }
  }
  const habitsConfigured = habits.length > 0;
  const habitsPct =
    habitsConfigured && habitExpectedChecks > 0
      ? Math.min(100, Math.round((habitDoneChecks / habitExpectedChecks) * 100))
      : 0;

  // 3. Vision, action plans & goals (20%)
  const visions = items.filter((i) => i.itemType === 'vision');
  const plans = items.filter((i) => i.itemType === 'action_plan');
  const goals = items.filter((i) => i.itemType === 'goal');
  const visConfigured = visions.length + plans.length + goals.length > 0;
  let visUnitsTotal = visions.length + goals.length;
  let visUnitsDone =
    visions.filter((v) => v.data?.status === 'achieved' || Boolean(v.data?.achieved || v.data?.done)).length +
    goals.filter((g) => Boolean(g.data?.done || g.data?.completed)).length;
  for (const p of plans) {
    const ms: PlannerActionMilestone[] = Array.isArray(p.data?.milestones) ? p.data.milestones : [];
    if (ms.length > 0) {
      visUnitsTotal += ms.length;
      for (const m of ms) {
        const subs = Array.isArray(m.items) ? m.items : [];
        if (m.done || (subs.length > 0 && subs.every((s) => Boolean(s.done)))) {
          visUnitsDone += 1;
        }
      }
    } else {
      visUnitsTotal += 1;
      if (p.data?.status === 'done' || Boolean(p.data?.done)) visUnitsDone += 1;
    }
  }
  const visPct = visConfigured && visUnitsTotal > 0 ? Math.min(100, Math.round((visUnitsDone / visUnitsTotal) * 100)) : 0;

  // 4. Personal commitments & Power Words (15%)
  const words = items.filter((i) => i.itemType === 'word');
  const wordsInPeriod = words.filter(
    (w) => !w.data?.dueDate || inRange(w.data?.dueDate, start, end)
  );
  const wordsSource = wordsInPeriod.length > 0 ? wordsInPeriod : words;
  const wordsConfigured = wordsSource.length > 0;
  const wordsDone = wordsSource.filter((w) => w.data?.status === 'done').length;
  const wordsPct = wordsConfigured ? Math.round((wordsDone / wordsSource.length) * 100) : 0;

  // 5. Sadhana & meditation (15%)
  const sadhanaSessions = items.filter(
    (i) => i.itemType === 'sadhana_session' && inRange(i.data?.date || i.createdAt, start, end)
  );
  const anySadhanaEver = items.some((i) => i.itemType === 'sadhana_session');
  const practiceDaysSet = new Set<string>(
    sadhanaSessions.map((s) => String(s.data?.date || s.createdAt).slice(0, 10)).filter(Boolean)
  );
  const sadhanaConfigured = sadhanaSessions.length > 0 || anySadhanaEver;
  const sadhanaPct = sadhanaConfigured
    ? Math.min(100, Math.round((practiceDaysSet.size / Math.min(elapsedDays, 30)) * 100))
    : 0;

  // 6. Journal & learning (10%)
  const journalEntries = items.filter(
    (i) =>
      i.itemType === 'journal' &&
      i.data?.section !== 'habits' &&
      inRange(i.data?.date || i.createdAt, start, end)
  );
  const anyJournalEver = items.some(
    (i) => i.itemType === 'journal' && i.data?.section !== 'habits'
  );
  const jDaysSet = new Set<string>(
    journalEntries.map((j) => String(j.data?.date || j.createdAt).slice(0, 10)).filter(Boolean)
  );
  const journalConfigured = journalEntries.length > 0 || anyJournalEver;
  const journalPct = journalConfigured
    ? Math.min(100, Math.round((jDaysSet.size / Math.min(elapsedDays, 14)) * 100))
    : 0;

  const rawAreas: Omit<LifeScoreArea, 'effectiveWeight'>[] = [
    {
      key: 'tasks',
      label: 'Tasks & Daily Planning',
      baseWeight: 20,
      configured: tasksConfigured,
      pct: tasksPct,
      detail: tasksConfigured ? `${tasksDone + dayPlanDone}/${tasksTotalUnits} completed` : 'Not Set Up',
    },
    {
      key: 'habits',
      label: 'Good & New Habits',
      baseWeight: 20,
      configured: habitsConfigured,
      pct: habitsPct,
      detail: habitsConfigured ? `${habitDoneChecks}/${Math.max(1, habitExpectedChecks)} check-ins` : 'Not Set Up',
    },
    {
      key: 'vision',
      label: 'Vision, Plans & Goals',
      baseWeight: 20,
      configured: visConfigured,
      pct: visPct,
      detail: visConfigured ? `${visUnitsDone}/${visUnitsTotal} achieved` : 'Not Set Up',
    },
    {
      key: 'words',
      label: 'Commitments & Power Words',
      baseWeight: 15,
      configured: wordsConfigured,
      pct: wordsPct,
      detail: wordsConfigured ? `${wordsDone}/${wordsSource.length} fulfilled` : 'Not Set Up',
    },
    {
      key: 'sadhana',
      label: 'Sadhana & Meditation',
      baseWeight: 15,
      configured: sadhanaConfigured,
      pct: sadhanaPct,
      detail: sadhanaConfigured ? `${practiceDaysSet.size} active practice days` : 'Not Set Up',
    },
    {
      key: 'journal',
      label: 'Journal & Learning',
      baseWeight: 10,
      configured: journalConfigured,
      pct: journalPct,
      detail: journalConfigured ? `${journalEntries.length} entries recorded` : 'Not Set Up',
    },
  ];

  const activeWeightSum = rawAreas.reduce((s, a) => s + (a.configured ? a.baseWeight : 0), 0);
  const configuredCount = rawAreas.filter((a) => a.configured).length;
  const areas: LifeScoreArea[] = rawAreas.map((a) => ({
    ...a,
    effectiveWeight:
      a.configured && activeWeightSum > 0
        ? Math.round((a.baseWeight / activeWeightSum) * 100)
        : 0,
  }));

  const weightedSum = areas.reduce(
    (s, a) => s + (a.configured ? a.pct * a.baseWeight : 0),
    0
  );
  const score = activeWeightSum > 0 ? Math.round(weightedSum / activeWeightSum) : 0;

  return { score, configuredCount, activeWeightSum, areas };
}

export function computeMyGrowthSnapshot(params: {
  period: GrowthPeriodKey;
  todayStr: string;
  customStart?: string;
  customEnd?: string;
  tasks: PlannerTask[];
  items: PlannerItem[];
  accBanks: PlannerAccBank[];
  accTransactions: PlannerAccTransaction[];
  accHoldings: PlannerAccHolding[];
}): MyGrowthSnapshot {
  const { period, todayStr, customStart, customEnd, tasks, items, accBanks, accTransactions, accHoldings } = params;

  // Earliest date for All Time
  const allDates: string[] = [];
  for (const t of tasks) if (t.dueDate) allDates.push(t.dueDate.slice(0, 10));
  for (const i of items) {
    const d = String(i.data?.date || i.data?.startDate || i.createdAt || '').slice(0, 10);
    if (d) allDates.push(d);
  }
  for (const tx of accTransactions) if (tx.date) allDates.push(tx.date.slice(0, 10));
  allDates.sort();

  const range = resolvePeriodRange(period, todayStr, customStart, customEnd, allDates[0]);
  const effectiveEnd = range.end > todayStr ? todayStr : range.end;
  const elapsedDays = Math.max(1, diffDaysYmd(range.start, effectiveEnd) + 1);

  const lifeScore = computeLifeScoreForWindow({
    tasks,
    items,
    start: range.start,
    end: range.end,
    todayStr,
  });

  const prevLife =
    period === 'all_time'
      ? null
      : computeLifeScoreForWindow({
          tasks,
          items,
          start: range.prevStart,
          end: range.prevEnd,
          todayStr,
        });
  const prevLifeScore = prevLife && prevLife.configuredCount > 0 ? prevLife.score : null;

  // ── A. MY TASKS ──
  const pTasks = tasks.filter(
    (t) =>
      inRange(t.dueDate, range.start, range.end) ||
      (t.status === 'completed' && inRange(t.completedAt, range.start, range.end))
  );
  const tComp = pTasks.filter((t) => t.status === 'completed').length;
  const tPend = pTasks.filter((t) => t.status !== 'completed').length;
  const tOverdue = pTasks.filter((t) => t.status !== 'completed' && t.dueDate < todayStr).length;
  const tPct = pTasks.length > 0 ? Math.round((tComp / pTasks.length) * 100) : 0;

  // ── B. MY HABITS ──
  const habitItems = items.filter((i) => i.itemType === 'journal' && i.data?.section === 'habits');
  const totalGood = habitItems.filter((h) => h.data?.habitKind !== 'bad').length;
  const totalNew = habitItems.filter((h) => h.data?.habitKind === 'bad').length;

  const allHabitDates = new Set<string>();
  let periodHabitChecks = 0;
  const habitTargetDays = Math.min(elapsedDays, 30);
  const checkStart = elapsedDays > 30 ? addDaysYmd(effectiveEnd, -29) : range.start;
  const checkSpan = Math.max(1, diffDaysYmd(checkStart, effectiveEnd) + 1);

  const individualHabits = habitItems.map((hb) => {
    const cmap = (hb.data?.habitCompletedDates || {}) as Record<string, boolean>;
    const datesDoneSet = new Set<string>(Object.keys(cmap).filter((k) => Boolean(cmap[k])));
    datesDoneSet.forEach((d) => allHabitDates.add(d));
    let doneInPeriod = 0;
    for (let i = 0; i < checkSpan; i++) {
      if (datesDoneSet.has(addDaysYmd(checkStart, i))) doneInPeriod += 1;
    }
    periodHabitChecks += doneInPeriod;
    const st = computeDateSetStreaks(datesDoneSet, todayStr);
    return {
      id: hb.id,
      title: hb.title,
      kind: (hb.data?.habitKind === 'bad' ? 'new' : 'good') as 'good' | 'new',
      doneDays: doneInPeriod,
      targetDays: checkSpan,
      pct: Math.min(100, Math.round((doneInPeriod / checkSpan) * 100)),
      streak: st.current,
    };
  });

  const habitOverallStreaks = computeDateSetStreaks(allHabitDates, todayStr);
  const dailyHabitCompletionPct =
    habitItems.length > 0
      ? Math.min(100, Math.round((periodHabitChecks / (habitItems.length * Math.max(1, checkSpan))) * 100))
      : 0;

  // ── C. MY VISION, PLANS & GOALS ──
  const visionItems = items.filter((i) => i.itemType === 'vision');
  const planItems = items.filter((i) => i.itemType === 'action_plan');
  const goalItems = items.filter((i) => i.itemType === 'goal');

  const achievedVisions = visionItems.filter(
    (v) => v.data?.status === 'achieved' || Boolean(v.data?.achieved || v.data?.done)
  ).length;
  const activeVisions = visionItems.length - achievedVisions;

  let completedPlans = 0;
  for (const p of planItems) {
    const ms: PlannerActionMilestone[] = Array.isArray(p.data?.milestones) ? p.data.milestones : [];
    const done =
      p.data?.status === 'done' ||
      Boolean(p.data?.done) ||
      (ms.length > 0 && ms.every((m) => m.done || (Array.isArray(m.items) && m.items.length > 0 && m.items.every((s) => s.done))));
    if (done) completedPlans += 1;
  }
  const pendingPlans = planItems.length - completedPlans;

  const individualGoals = goalItems.map((g) => {
    const done = Boolean(g.data?.done || g.data?.completed);
    const pct = done ? 100 : Math.min(95, Math.max(0, Number(g.data?.progressPct) || 0));
    return {
      id: g.id,
      title: g.title,
      done,
      pct,
      targetDate: String(g.data?.targetDate || '').slice(0, 10),
    };
  });
  const achievedGoals = individualGoals.filter((g) => g.done).length;
  const visionGoalPct =
    goalItems.length > 0
      ? Math.round((achievedGoals / goalItems.length) * 100)
      : visionItems.length > 0
      ? Math.round((achievedVisions / visionItems.length) * 100)
      : 0;

  // ── D. MY WORDS & COMMITMENTS ──
  const wordItems = items.filter((i) => i.itemType === 'word');
  const periodWords = wordItems.filter(
    (w) => !w.data?.dueDate || inRange(w.data?.dueDate, range.start, range.end)
  );
  const wordPool = periodWords.length > 0 || period === 'today' ? periodWords : wordItems;
  const wFulfilled = wordPool.filter((w) => w.data?.status === 'done').length;
  const wPending = wordPool.filter((w) => w.data?.status !== 'done').length;
  const wOverdue = wordPool.filter(
    (w) => w.data?.status !== 'done' && w.data?.dueDate && String(w.data.dueDate).slice(0, 10) < todayStr
  ).length;
  const wPct = wordPool.length > 0 ? Math.round((wFulfilled / wordPool.length) * 100) : 0;

  // ── E. MY SADHANA ──
  const allSadhana = items.filter((i) => i.itemType === 'sadhana_session');
  const periodSadhana = allSadhana.filter((s) => inRange(s.data?.date || s.createdAt, range.start, range.end));
  const pranayamaSessions = periodSadhana.filter((s) => s.data?.kind === 'pranayama').length;
  const meditationSessions = periodSadhana.filter((s) => s.data?.kind === 'meditation').length;
  const totalDurationSec = periodSadhana.reduce((acc, s) => acc + (Number(s.data?.durationSec) || 0), 0);
  const sadhanaPeriodDays = new Set<string>(
    periodSadhana.map((s) => String(s.data?.date || s.createdAt).slice(0, 10)).filter(Boolean)
  );
  const sadhanaAllDays = new Set<string>(
    allSadhana.map((s) => String(s.data?.date || s.createdAt).slice(0, 10)).filter(Boolean)
  );
  const sadhanaStreaks = computeDateSetStreaks(sadhanaAllDays, todayStr);
  const lifetimeSadhanaSec = allSadhana.reduce((acc, s) => acc + (Number(s.data?.durationSec) || 0), 0);

  // ── F. MY JOURNAL ──
  const nonHabitJournal = items.filter(
    (i) => i.itemType === 'journal' && i.data?.section !== 'habits' && inRange(i.data?.date || i.createdAt, range.start, range.end)
  );
  const thoughts = nonHabitJournal.filter((j) => j.data?.section === 'thoughts').length;
  const ideas = nonHabitJournal.filter((j) => j.data?.section === 'ideas').length;
  const notebook = nonHabitJournal.filter((j) => j.data?.section === 'notebook').length;
  const jActiveDays = new Set<string>(
    nonHabitJournal.map((j) => String(j.data?.date || j.createdAt).slice(0, 10)).filter(Boolean)
  );
  const journalConsistencyPct = Math.min(
    100,
    Math.round((jActiveDays.size / Math.min(elapsedDays, 30)) * 100)
  );

  // ── G. MY FINANCIAL GROWTH ──
  const periodTxns = accTransactions.filter((tx) => inRange(tx.date, range.start, range.end));
  const income = periodTxns
    .filter((tx) => tx.txnType === 'income')
    .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
  const expenses = periodTxns
    .filter((tx) => tx.txnType === 'expense')
    .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
  const savings = income - expenses;

  const bankCashTotal = accBanks.reduce((s, b) => s + (Number(b.closingBalance) || 0), 0);
  const holdingsAssets = accHoldings
    .filter((h) => h.status !== 'completed' && h.direction === 'asset')
    .reduce((s, h) => s + (Number(h.currentValue) || Number(h.amount) || 0), 0);
  const liabilities = accHoldings
    .filter((h) => h.status !== 'completed' && h.direction === 'liability')
    .reduce((s, h) => s + (Number(h.currentValue) || Number(h.amount) || 0), 0);
  const assets = bankCashTotal + holdingsAssets;
  const netWorth = assets - liabilities;

  const prevTxns = accTransactions.filter((tx) => inRange(tx.date, range.prevStart, range.prevEnd));
  const prevIncome = prevTxns
    .filter((tx) => tx.txnType === 'income')
    .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
  const prevExpenses = prevTxns
    .filter((tx) => tx.txnType === 'expense')
    .reduce((s, tx) => s + (Number(tx.amount) || 0), 0);
  const prevSavings = prevIncome - prevExpenses;
  const hasPrevData = prevTxns.length > 0;
  let financeGrowthPct: number | null = null;
  if (hasPrevData && prevSavings !== 0) {
    financeGrowthPct = Math.round(((savings - prevSavings) / Math.abs(prevSavings)) * 100);
  } else if (hasPrevData && savings !== prevSavings) {
    financeGrowthPct = savings > 0 ? 100 : -100;
  }

  // ── H. MY DIAMOND PEOPLE ──
  const vipItems = items.filter((i) => i.itemType === 'diamond_person');
  const vipNamesLow = vipItems.map((v) => v.title.trim().toLowerCase()).filter((n) => n.length >= 2);
  const completedCommitments = wordItems.filter((w) => {
    if (w.data?.status !== 'done') return false;
    const catLow = String(w.category || '').toLowerCase();
    const textLow = `${w.title} ${w.data?.notes || ''}`.toLowerCase();
    return catLow.includes('family') || catLow.includes('relation') || vipNamesLow.some((n) => textLow.includes(n));
  }).length;
  const next30 = addDaysYmd(todayStr, 30);
  const upcomingEvents = items.filter(
    (i) => i.itemType === 'event' && inRange(i.data?.startDate, todayStr, next30)
  ).length;
  const pendingFollowUps = vipItems.filter((v) => Boolean(v.data?.followUpDate || v.data?.nextAction)).length;

  // ── SECTION 7: GROWTH COMPARISONS (Week, Month, Quarter, Year) ──
  const compConfigs: Array<{ key: 'week' | 'month' | 'quarter' | 'year'; pKey: GrowthPeriodKey; label: string }> = [
    { key: 'week', pKey: 'this_week', label: 'This Week vs Last Week' },
    { key: 'month', pKey: 'this_month', label: 'This Month vs Last Month' },
    { key: 'quarter', pKey: 'this_quarter', label: 'This Quarter vs Last Quarter' },
    { key: 'year', pKey: 'this_year', label: 'This Year vs Last Year' },
  ];
  const comparisons: GrowthComparisonRow[] = compConfigs.map((cfg) => {
    const r = resolvePeriodRange(cfg.pKey, todayStr);
    const cur = computeLifeScoreForWindow({ tasks, items, start: r.start, end: r.end, todayStr });
    const prv = computeLifeScoreForWindow({ tasks, items, start: r.prevStart, end: r.prevEnd, todayStr });
    const hasPrevActivity =
      tasks.some((t) => inRange(t.dueDate, r.prevStart, r.prevEnd)) ||
      items.some((i) => inRange(String(i.data?.date || i.createdAt || '').slice(0, 10), r.prevStart, r.prevEnd));
    if (cur.configuredCount === 0 || !hasPrevActivity) {
      return {
        key: cfg.key,
        label: cfg.label,
        currentScore: cur.score,
        prevScore: prv.score,
        delta: 0,
        status: 'insufficient',
        detail: cur.configuredCount === 0 ? 'No activity yet' : 'Baseline period (no prior data)',
      };
    }
    const delta = cur.score - prv.score;
    return {
      key: cfg.key,
      label: cfg.label,
      currentScore: cur.score,
      prevScore: prv.score,
      delta,
      status: delta >= 0 ? 'improved' : 'attention',
      detail: `${cur.score}/100 vs ${prv.score}/100 previously`,
    };
  });

  // ── SECTION 8: MY MILESTONES (DIGITAL BADGES) ──
  const lifetimeTasksDone = tasks.filter((t) => t.status === 'completed').length;
  const lifetimeSadhanaHrs = Number((lifetimeSadhanaSec / 3600).toFixed(1));
  const milestones: GrowthMilestoneBadge[] = [
    {
      id: 'm_habit_7',
      title: '7-Day Habit Streak',
      subtitle: '7 consecutive days of habit practice',
      emoji: '🔥',
      unlocked: habitOverallStreaks.longest >= 7,
      progressText: `${Math.min(7, habitOverallStreaks.longest)} / 7 days`,
    },
    {
      id: 'm_habit_21',
      title: '21-Day Consistency',
      subtitle: '21 days of habit consistency',
      emoji: '🌟',
      unlocked: habitOverallStreaks.longest >= 21,
      progressText: `${Math.min(21, habitOverallStreaks.longest)} / 21 days`,
    },
    {
      id: 'm_habit_30',
      title: '30-Day Mastery',
      subtitle: '30 days of habit consistency',
      emoji: '💎',
      unlocked: habitOverallStreaks.longest >= 30,
      progressText: `${Math.min(30, habitOverallStreaks.longest)} / 30 days`,
    },
    {
      id: 'm_tasks_100',
      title: '100 Tasks Completed',
      subtitle: '100 tasks finished across planner',
      emoji: '🏆',
      unlocked: lifetimeTasksDone >= 100,
      progressText: `${Math.min(100, lifetimeTasksDone)} / 100 tasks`,
    },
    {
      id: 'm_vision_1',
      title: 'First Achieved Vision',
      subtitle: 'Marked at least 1 vision achieved',
      emoji: '🎯',
      unlocked: achievedVisions >= 1,
      progressText: `${achievedVisions} / 1 vision`,
    },
    {
      id: 'm_goals_10',
      title: '10 Completed Goals',
      subtitle: 'Completed 10 target goals',
      emoji: '👑',
      unlocked: achievedGoals >= 10,
      progressText: `${Math.min(10, achievedGoals)} / 10 goals`,
    },
    {
      id: 'm_sadhana_100h',
      title: '100 Hours Sadhana',
      subtitle: '100 hours logged in Sadhana Clock',
      emoji: '🧘',
      unlocked: lifetimeSadhanaHrs >= 100,
      progressText: `${lifetimeSadhanaHrs} / 100 hrs`,
    },
  ];

  // ── SECTION 6: MY ACHIEVEMENTS TIMELINE (AUTO + CUSTOM) ──
  const achievements: GrowthAchievementItem[] = [];

  for (const c of items.filter((i) => i.itemType === 'achievement')) {
    achievements.push({
      id: c.id,
      source: 'custom',
      title: c.title,
      category: c.category || 'Personal Achievement',
      date: String(c.data?.date || c.createdAt || todayStr).slice(0, 10),
      time: String(c.data?.time || '09:00'),
      description: c.data?.description,
      experience: c.data?.experience,
      lessonsLearned: c.data?.lessonsLearned,
      images: Array.isArray(c.data?.images) ? c.data.images : [],
      favourite: Boolean(c.data?.favourite),
      pinned: Boolean(c.data?.pinned),
      rawCustomItem: c,
    });
  }

  for (const g of goalItems) {
    if (g.data?.done || g.data?.completed) {
      achievements.push({
        id: `ach_g_${g.id}`,
        source: 'goal',
        title: g.title,
        category: `Goal • ${g.category || 'Goals'}`,
        date: String(g.updatedAt || g.data?.targetDate || todayStr).slice(0, 10),
        time: '',
        description: g.data?.notes || 'Goal completed in Vision & Goals',
      });
    }
  }

  for (const v of visionItems) {
    if (v.data?.status === 'achieved' || v.data?.achieved || v.data?.done) {
      achievements.push({
        id: `ach_v_${v.id}`,
        source: 'vision',
        title: v.title,
        category: `Achieved Vision • ${v.category || 'Vision'}`,
        date: String(v.updatedAt || v.data?.targetDate || todayStr).slice(0, 10),
        time: '',
        description: v.data?.notes || 'Life Vision achieved',
      });
    }
  }

  for (const p of planItems) {
    const ms: PlannerActionMilestone[] = Array.isArray(p.data?.milestones) ? p.data.milestones : [];
    const done =
      p.data?.status === 'done' ||
      Boolean(p.data?.done) ||
      (ms.length > 0 && ms.every((m) => m.done || (Array.isArray(m.items) && m.items.length > 0 && m.items.every((s) => s.done))));
    if (done) {
      achievements.push({
        id: `ach_p_${p.id}`,
        source: 'action_plan',
        title: p.title,
        category: 'Completed Action Plan',
        date: String(p.updatedAt || p.data?.endDate || todayStr).slice(0, 10),
        time: '',
      });
    }
  }

  for (const w of wordItems) {
    if (w.data?.status === 'done') {
      achievements.push({
        id: `ach_w_${w.id}`,
        source: 'word',
        title: w.title,
        category: 'Fulfilled Power Word',
        date: String(w.updatedAt || w.data?.dueDate || todayStr).slice(0, 10),
        time: String(w.data?.dueTime || ''),
      });
    }
  }

  for (const m of milestones) {
    if (m.unlocked) {
      achievements.push({
        id: `ach_${m.id}`,
        source: 'milestone',
        title: `${m.emoji} Milestone: ${m.title}`,
        category: 'Verified Milestone Badge',
        date: todayStr,
        time: '',
        description: m.subtitle,
      });
    }
  }

  achievements.sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`);
  });

  // ── SECTION 10: NEXT GROWTH ACTIONS ──
  const nextActions: NextGrowthAction[] = [];

  if (tOverdue > 0) {
    nextActions.push({
      id: 'na_overdue_tasks',
      severity: 'high',
      title: `${tOverdue} Overdue Task${tOverdue === 1 ? '' : 's'} Pending`,
      detail: 'Complete or reschedule missed alarms & deadlines right away.',
      targetTab: 'tasks',
      ctaLabel: 'Open My Today',
    });
  }

  const allPendingWords = wordItems.filter((w) => w.data?.status !== 'done');
  if (allPendingWords.length > 0) {
    nextActions.push({
      id: 'na_pending_words',
      severity: wOverdue > 0 ? 'high' : 'medium',
      title: `${allPendingWords.length} Pending Power Word Commitment${allPendingWords.length === 1 ? '' : 's'}`,
      detail: wOverdue > 0 ? `${wOverdue} commitment overdue — honor your word today.` : 'Review and complete your active commitments.',
      targetTab: 'words_diamond',
      ctaLabel: 'Open Power Words',
    });
  }

  const threeDaysAgo = addDaysYmd(todayStr, -2);
  const inactiveHabits = habitItems.filter((hb) => {
    const cmap = (hb.data?.habitCompletedDates || {}) as Record<string, boolean>;
    return !cmap[todayStr] && !cmap[addDaysYmd(todayStr, -1)] && !cmap[threeDaysAgo];
  });
  if (inactiveHabits.length > 0) {
    nextActions.push({
      id: 'na_inactive_habits',
      severity: 'medium',
      title: `${inactiveHabits.length} Inactive Habit${inactiveHabits.length === 1 ? '' : 's'} (3+ Days)`,
      detail: `Restart "${inactiveHabits[0].title}" before today's 24h window closes.`,
      targetTab: 'journal',
      ctaLabel: 'Open Habits',
    });
  }

  const next7 = addDaysYmd(todayStr, 7);
  const upcomingGoals = individualGoals.filter(
    (g) => !g.done && g.targetDate && g.targetDate >= todayStr && g.targetDate <= next7
  );
  if (upcomingGoals.length > 0) {
    nextActions.push({
      id: 'na_goal_deadlines',
      severity: 'high',
      title: `${upcomingGoals.length} Goal Deadline${upcomingGoals.length === 1 ? '' : 's'} Within 7 Days`,
      detail: `"${upcomingGoals[0].title}" due ${upcomingGoals[0].targetDate}.`,
      targetTab: 'vision_plan',
      ctaLabel: 'Open Goals',
    });
  }

  if (pendingPlans > 0) {
    nextActions.push({
      id: 'na_unfinished_plans',
      severity: 'medium',
      title: `${pendingPlans} Unfinished Action Plan${pendingPlans === 1 ? '' : 's'}`,
      detail: 'Break down the next milestone step and schedule it in My Today.',
      targetTab: 'vision_plan',
      ctaLabel: 'Open Action Plans',
    });
  }

  const decliningComps = comparisons.filter((c) => c.status === 'attention');
  if (decliningComps.length > 0) {
    nextActions.push({
      id: 'na_declining_activity',
      severity: 'medium',
      title: `Activity Dip: ${decliningComps[0].label} (${decliningComps[0].delta} pts)`,
      detail: decliningComps[0].detail,
      targetTab: 'clock',
      ctaLabel: 'Practice in Clock',
    });
  }

  return {
    range,
    lifeScore,
    prevLifeScore,
    tasks: {
      total: pTasks.length,
      completed: tComp,
      pending: tPend,
      overdue: tOverdue,
      pct: tPct,
    },
    habits: {
      totalGood,
      totalNew,
      dailyCompletionPct: dailyHabitCompletionPct,
      currentStreak: habitOverallStreaks.current,
      longestStreak: habitOverallStreaks.longest,
      individual: individualHabits,
    },
    visionPlansGoals: {
      totalVisions: visionItems.length,
      activeVisions,
      achievedVisions,
      completedPlans,
      pendingPlans,
      achievedGoals,
      totalGoals: goalItems.length,
      pct: visionGoalPct,
      individualGoals,
    },
    words: {
      total: wordPool.length,
      fulfilled: wFulfilled,
      pending: wPending,
      overdue: wOverdue,
      pct: wPct,
    },
    sadhana: {
      pranayamaSessions,
      meditationSessions,
      totalDurationSec,
      practiceDays: sadhanaPeriodDays.size,
      currentStreak: sadhanaStreaks.current,
      lifetimeHours: lifetimeSadhanaHrs,
    },
    journal: {
      thoughts,
      ideas,
      notebook,
      goodHabits: totalGood,
      newHabits: totalNew,
      consistencyPct: journalConsistencyPct,
    },
    finance: {
      income,
      expenses,
      savings,
      assets,
      liabilities,
      netWorth,
      prevSavings,
      growthPct: financeGrowthPct,
      hasPrevData,
    },
    diamond: {
      totalPeople: vipItems.length,
      completedCommitments,
      upcomingEvents,
      pendingFollowUps,
    },
    comparisons,
    milestones,
    achievements,
    nextActions,
  };
}
