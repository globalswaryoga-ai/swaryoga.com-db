import type {
  AccTxnRepeatType,
  PlannerAccHolding,
  PlannerAccTransaction,
} from './bunnyPlannerAccountingRepo';
import type { PlannerItem, PlannerTask } from '@/components/planner/types';

export function parseYmd(dateStr: string): Date | null {
  const [y, m, d] = String(dateStr || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function addDaysYmd(dateStr: string, days: number): string {
  const dt = parseYmd(dateStr);
  if (!dt) return dateStr;
  dt.setDate(dt.getDate() + days);
  return toYmd(dt);
}

export function diffDaysYmd(fromStr: string, toStr: string): number {
  const a = parseYmd(fromStr);
  const b = parseYmd(toStr);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
}

export function advanceRepeatDate(
  startDateStr: string,
  stepIndex: number,
  repeatType: AccTxnRepeatType,
  customDays: number
): string {
  const base = parseYmd(startDateStr);
  if (!base || stepIndex <= 0) return startDateStr;

  if (repeatType === 'daily') {
    return toYmd(new Date(base.getFullYear(), base.getMonth(), base.getDate() + stepIndex));
  }
  if (repeatType === 'weekly') {
    return toYmd(new Date(base.getFullYear(), base.getMonth(), base.getDate() + stepIndex * 7));
  }
  if (repeatType === 'custom') {
    const step = Math.max(1, Number(customDays) || 1);
    return toYmd(new Date(base.getFullYear(), base.getMonth(), base.getDate() + stepIndex * step));
  }
  if (repeatType === 'monthly') {
    const targetMonthIndex = base.getMonth() + stepIndex;
    const targetYear = base.getFullYear() + Math.floor(targetMonthIndex / 12);
    const normMonth = ((targetMonthIndex % 12) + 12) % 12;
    const lastDay = new Date(targetYear, normMonth + 1, 0).getDate();
    return toYmd(new Date(targetYear, normMonth, Math.min(base.getDate(), lastDay)));
  }
  if (repeatType === 'yearly') {
    const targetYear = base.getFullYear() + stepIndex;
    const targetMonth = base.getMonth();
    const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
    return toYmd(new Date(targetYear, targetMonth, Math.min(base.getDate(), lastDay)));
  }
  return startDateStr;
}

export interface UpcomingBillDueItem {
  key: string;
  kind: 'expense' | 'loan';
  dueDate: string;
  daysLeft: number;
  title: string;
  subtitle: string;
  repeatLabel: string;
  amount: number;
  sourceTxn?: PlannerAccTransaction;
  sourceHolding?: PlannerAccHolding;
}

export function computeUpcomingBillDues(
  transactions: PlannerAccTransaction[],
  holdings: PlannerAccHolding[],
  todayStr: string,
  horizonDays = 15
): UpcomingBillDueItem[] {
  const horizon = addDaysYmd(todayStr, horizonDays);
  const items: UpcomingBillDueItem[] = [];

  for (const t of transactions) {
    if (t.txnType !== 'expense') continue;
    const rType: AccTxnRepeatType = (t.repeatType || 'once') as AccTxnRepeatType;
    if (rType === 'once') continue;
    if (!t.date) continue;

    const intervalDays = Math.max(1, Number(t.repeatIntervalDays || 1));
    const endDate = (t.repeatEndDate || '').trim();
    const paidSet = new Set(Array.isArray(t.paidDates) ? t.paidDates : []);
    const repeatLabel =
      rType === 'custom'
        ? `Every ${intervalDays}d`
        : rType.charAt(0).toUpperCase() + rType.slice(1);

    for (let step = 0; step < 600; step++) {
      const occDate = advanceRepeatDate(t.date, step, rType, intervalDays);
      if (endDate && occDate > endDate) break;
      if (occDate > horizon) break;
      if (step === 0 && occDate <= todayStr) continue;
      if (occDate < todayStr) continue;
      if (paidSet.has(occDate)) continue;

      items.push({
        key: `exp_${t.id}_${occDate}`,
        kind: 'expense',
        dueDate: occDate,
        daysLeft: diffDaysYmd(todayStr, occDate),
        title: t.categoryName || t.description || 'Repeating Expense',
        subtitle: [t.partyName, t.bankName || 'Cash', t.description].filter(Boolean).join(' • '),
        repeatLabel,
        amount: Number(t.amount || 0),
        sourceTxn: t,
      });
    }
  }

  for (const h of holdings) {
    if (h.holdingType !== 'loan' || h.status !== 'active') continue;
    // Include active loans due within horizon AND overdue active loans so none disappear silently
    if (h.dueDate && h.dueDate > horizon) continue;
    const amt = Number(h.emiAmount || h.currentValue || h.amount || 0);
    if (!(amt > 0)) continue;
    const effectiveDue = h.dueDate || todayStr;
    const daysLeft = diffDaysYmd(todayStr, effectiveDue);
    items.push({
      key: `loan_${h.id}_${effectiveDue}`,
      kind: 'loan',
      dueDate: effectiveDue,
      daysLeft,
      title: `${h.name} (Loan EMI)`,
      subtitle: [
        h.categoryName,
        h.bankName,
        h.currentValue > 0 ? `Bal: ${Math.round(h.currentValue).toLocaleString('en-IN')}` : '',
      ]
        .filter(Boolean)
        .join(' • '),
      repeatLabel:
        h.direction === 'asset'
          ? 'Receivable'
          : daysLeft < 0
          ? 'Overdue EMI'
          : 'EMI Due',
      amount: amt,
      sourceHolding: h,
    });
  }

  items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return items;
}

export interface WeeklyProgressSummary {
  weekStart: string;
  weekEnd: string;
  habitCount: number;
  habitKeptPct: number;
  tasksDoneWeek: number;
  tasksTotalWeek: number;
  goalsDone: number;
  goalsTotal: number;
  weeklyExpense: number;
  weeklyIncome: number;
  monthlyExpense: number;
  dailyStreaks: Array<{
    dateStr: string;
    shortDay: string;
    habitDone: number;
    habitTotal: number;
    status: 'full' | 'partial' | 'empty';
  }>;
}

const SHORT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function computeWeeklyProgressSummary(
  tasks: PlannerTask[],
  items: PlannerItem[],
  transactions: PlannerAccTransaction[],
  todayStr: string
): WeeklyProgressSummary {
  const weekStart = addDaysYmd(todayStr, -6);
  const weekEnd = todayStr;
  const monthPrefix = todayStr.slice(0, 7);

  const habitItems = items.filter(
    (it) => it.itemType === 'journal' && it.data?.section === 'habits'
  );

  let totalChecksPossible = 0;
  let totalChecksDone = 0;
  const dailyStreaks: WeeklyProgressSummary['dailyStreaks'] = [];

  for (let offset = -6; offset <= 0; offset++) {
    const dStr = addDaysYmd(todayStr, offset);
    const dt = parseYmd(dStr);
    const shortDay = dt ? SHORT_DAY_NAMES[dt.getDay()] : dStr.slice(5);
    let activeForDay = 0;
    let doneForDay = 0;
    for (const hb of habitItems) {
      const start = String(hb.data?.habitTrackStartDate || hb.data?.date || dStr);
      const end = String(hb.data?.habitTrackEndDate || addDaysYmd(start, 29));
      if (dStr >= start && dStr <= end) {
        activeForDay += 1;
        if (hb.data?.habitCompletedDates?.[dStr]) doneForDay += 1;
      }
    }
    totalChecksPossible += activeForDay;
    totalChecksDone += doneForDay;
    const status =
      activeForDay > 0 && doneForDay >= activeForDay
        ? 'full'
        : doneForDay > 0
        ? 'partial'
        : 'empty';
    dailyStreaks.push({
      dateStr: dStr,
      shortDay,
      habitDone: doneForDay,
      habitTotal: activeForDay,
      status,
    });
  }

  const habitKeptPct =
    totalChecksPossible > 0 ? Math.round((totalChecksDone / totalChecksPossible) * 100) : 0;

  const weekTasks = tasks.filter(
    (t) =>
      (t.dueDate >= weekStart && t.dueDate <= weekEnd) ||
      (t.completedAt && t.completedAt.slice(0, 10) >= weekStart && t.completedAt.slice(0, 10) <= weekEnd)
  );
  const tasksDoneWeek = weekTasks.filter((t) => t.status === 'completed').length;

  const goalItems = items.filter((it) => it.itemType === 'goal');
  const goalsDone = goalItems.filter((g) => Boolean(g.data?.done)).length;

  let weeklyExpense = 0;
  let weeklyIncome = 0;
  let monthlyExpense = 0;
  for (const tx of transactions) {
    if (tx.date >= weekStart && tx.date <= weekEnd) {
      if (tx.txnType === 'expense') weeklyExpense += Number(tx.amount || 0);
      if (tx.txnType === 'income') weeklyIncome += Number(tx.amount || 0);
    }
    if (tx.date.startsWith(monthPrefix) && tx.txnType === 'expense') {
      monthlyExpense += Number(tx.amount || 0);
    }
  }

  return {
    weekStart,
    weekEnd,
    habitCount: habitItems.length,
    habitKeptPct,
    tasksDoneWeek,
    tasksTotalWeek: weekTasks.length,
    goalsDone,
    goalsTotal: goalItems.length,
    weeklyExpense,
    weeklyIncome,
    monthlyExpense,
    dailyStreaks,
  };
}
