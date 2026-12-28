'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  ArrowRight,
  Calendar,
  CalendarDays,
  Check,
  Clock,
  Flag,
  IndianRupee,
  Plus,
  Sparkles,
  Sprout,
  Target,
  Trophy,
  Wallet,
} from 'lucide-react';
import type {
  PlannerAccBank,
  PlannerAccHolding,
  PlannerAccTransaction,
} from '@/lib/bunnyPlannerAccountingRepo';
import {
  addDaysYmd,
  computeUpcomingBillDues,
  parseYmd,
} from '@/lib/plannerBillSchedule';
import {
  computeAutoHorizonSummary,
  resolveParentVision,
} from '@/lib/plannerHorizonSync';
import type {
  PlannerAlertMode,
  PlannerCategory,
  PlannerItem,
  PlannerItemType,
  PlannerTask,
} from './types';

export type Phase2HubTab = 'today' | 'week' | 'month' | 'year';

export type Phase2NavTarget =
  | 'today'
  | 'journal'
  | 'clock'
  | 'tasks'
  | 'calendar'
  | 'events'
  | 'vision_plan'
  | 'words_diamond'
  | 'accounts'
  | 'settings';

interface Props {
  activeTab: Phase2HubTab;
  selectedDate: string;
  todayStr: string;
  dayPlanDone: number;
  dayPlanTotal: number;
  items: PlannerItem[];
  tasks: PlannerTask[];
  accTransactions: PlannerAccTransaction[];
  accHoldings: PlannerAccHolding[];
  accBanks: PlannerAccBank[];
  categories?: PlannerCategory[];
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
    silent?: boolean;
  }) => Promise<PlannerItem | null>;
  onTaskAction?: (task: PlannerTask, action: 'complete' | 'reopen') => Promise<void>;
  onOpenNewTask?: (date?: string, mode?: PlannerAlertMode) => void;
  onNavigateTab?: (
    tab: Phase2NavTarget,
    opts?: { visionSub?: 'vision' | 'action_plan' | 'goal'; wordsSub?: 'word' | 'diamond_person' }
  ) => void;
  childrenDayBlocks?: React.ReactNode;
}

export default function PlannerPhase2Hub({
  activeTab,
  selectedDate,
  todayStr,
  dayPlanDone,
  dayPlanTotal,
  items,
  tasks,
  accTransactions,
  accHoldings,
  accBanks,
  categories = [],
  onSaveItem,
  onTaskAction,
  onOpenNewTask,
  onNavigateTab,
  childrenDayBlocks,
}: Props) {
  const [focusedWeekDate, setFocusedWeekDate] = useState<string>(selectedDate);

  useEffect(() => {
    setFocusedWeekDate(selectedDate);
  }, [selectedDate]);

  const toggleHabitOnDate = async (hb: PlannerItem, isoDate: string) => {
    const prevMap =
      hb.data?.habitCompletedDates && typeof hb.data.habitCompletedDates === 'object'
        ? { ...(hb.data.habitCompletedDates as Record<string, boolean>) }
        : {};
    if (prevMap[isoDate]) {
      delete prevMap[isoDate];
    } else {
      prevMap[isoDate] = true;
    }
    await onSaveItem({
      id: hb.id,
      itemType: 'journal',
      title: hb.title,
      category: hb.category,
      data: {
        ...(hb.data || {}),
        habitCompletedDates: prevMap,
      },
      silent: true,
    });
  };

  const habits = useMemo(
    () => items.filter((it) => it.itemType === 'journal' && it.data?.section === 'habits'),
    [items]
  );

  const visions = useMemo(() => items.filter((i) => i.itemType === 'vision'), [items]);
  const actionPlans = useMemo(() => items.filter((i) => i.itemType === 'action_plan'), [items]);
  const goals = useMemo(() => items.filter((i) => i.itemType === 'goal'), [items]);

  const dateTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.dueDate <= selectedDate)
        .sort((a, b) =>
          a.status === b.status
            ? a.dueTime.localeCompare(b.dueTime)
            : a.status === 'pending'
            ? -1
            : 1
        ),
    [tasks, selectedDate]
  );

  const upcomingBills = useMemo(
    () => computeUpcomingBillDues(accTransactions, accHoldings, todayStr, 15),
    [accTransactions, accHoldings, todayStr]
  );

  const completedGoalsCount = useMemo(
    () => goals.filter((g) => Boolean(g.data?.done || g.data?.completed)).length,
    [goals]
  );

  const doneHabitsForSelected = useMemo(
    () => habits.filter((h) => Boolean(h.data?.habitCompletedDates?.[selectedDate])).length,
    [habits, selectedDate]
  );

  const pendingDateTasksCount = useMemo(
    () => dateTasks.filter((t) => t.status === 'pending').length,
    [dateTasks]
  );
  const doneDateTasksCount = dateTasks.length - pendingDateTasksCount;

  const todayCompletionPct = useMemo(() => {
    const totalUnits = dayPlanTotal + habits.length + dateTasks.length;
    if (totalUnits === 0) return 0;
    const doneUnits = dayPlanDone + doneHabitsForSelected + doneDateTasksCount;
    return Math.round((doneUnits / totalUnits) * 100);
  }, [dayPlanTotal, habits.length, dateTasks.length, dayPlanDone, doneHabitsForSelected, doneDateTasksCount]);

  const totalBankBalance = useMemo(
    () => accBanks.reduce((sum, b) => sum + (Number(b.closingBalance) || 0), 0),
    [accBanks]
  );

  const monthPrefix = todayStr.slice(0, 7);
  const monthlySpend = useMemo(
    () =>
      accTransactions
        .filter((t) => t.txnType === 'expense' && String(t.date || '').startsWith(monthPrefix))
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [accTransactions, monthPrefix]
  );
  const monthlyIncome = useMemo(
    () =>
      accTransactions
        .filter((t) => t.txnType === 'income' && String(t.date || '').startsWith(monthPrefix))
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [accTransactions, monthPrefix]
  );

  const horizon = useMemo(
    () => computeAutoHorizonSummary(tasks, items, todayStr),
    [tasks, items, todayStr]
  );

  const catNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of categories) m.set(c.id, c.name);
    return m;
  }, [categories]);

  const toggleHabitDate = (hb: PlannerItem) => toggleHabitOnDate(hb, selectedDate);

  const toggleGoalDone = async (goal: PlannerItem) => {
    const nextDone = !(goal.data?.done || goal.data?.completed);
    await onSaveItem({
      id: goal.id,
      itemType: 'goal',
      title: goal.title,
      category: goal.category,
      data: {
        ...(goal.data || {}),
        done: nextDone,
        completed: nextDone,
      },
      silent: true,
    });
  };

  /* -------------------------------------------------------------------------- */
  /* TAB 1: TODAY HUB (Latest 4-Block Day Plan + Unified Habits & Tasks/Alarms) */
  /* -------------------------------------------------------------------------- */
  if (activeTab === 'today') {
    return (
      <div className="space-y-4">
        {/* Year -> Month -> Week & Today Linked Auto-Consistency Strip */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab?.('vision_plan', { visionSub: 'vision' })}
            className="rounded-2xl border border-violet-200 bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 p-3 text-left transition cursor-pointer"
          >
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-violet-700 flex items-center gap-1">
              <Target className="w-3 h-3" /> Year ({horizon.year.pct}%)
            </div>
            <div className="text-sm sm:text-base font-black text-slate-900 mt-0.5 truncate">
              {visions.length} Vision{visions.length === 1 ? '' : 's'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab?.('vision_plan', { visionSub: 'goal' })}
            className="rounded-2xl border border-amber-200 bg-[#FFFBEB] hover:bg-[#FEF3C7]/80 p-3 text-left transition cursor-pointer"
          >
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 flex items-center gap-1">
              <Trophy className="w-3 h-3" /> Month ({horizon.month.pct}%)
            </div>
            <div className="text-sm sm:text-base font-black text-slate-900 mt-0.5 truncate">
              {horizon.month.done}/{horizon.month.total} Done
            </div>
          </button>

          <div className="rounded-2xl border border-teal-200 bg-[#F0FDFA] p-3 text-left">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Week {horizon.week.pct}%
            </div>
            <div className="text-sm sm:text-base font-black text-slate-900 mt-0.5 truncate">
              Today {todayCompletionPct}%
            </div>
          </div>
        </div>

        {/* Latest 4-Block Day Plan Cards + 24h Timeline Shortcut (Preserved As Is!) */}
        {childrenDayBlocks}

        {/* Unified Companion Routine: Today's Habits + Today's Tasks & Alarms */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {/* Today's Habits 1-Tap Check */}
          <div className="rounded-3xl border border-lime-200 bg-[#F7FEE7]/70 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Sprout className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    Today&apos;s Habits ({doneHabitsForSelected}/{habits.length})
                  </h3>
                  <p className="text-[10px] text-slate-500 truncate">
                    1-tap check syncs with 30-Day Habit Tracker
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab?.('journal')}
                className="text-[11px] font-extrabold text-emerald-700 hover:underline shrink-0 cursor-pointer"
              >
                Open Journal →
              </button>
            </div>

            {habits.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-lime-300 bg-white/80 p-3 text-xs text-slate-500">
                No habits added yet. Add your daily Good Habit or My New Habit in My Journal.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                {habits.map((hb) => {
                  const done = Boolean(hb.data?.habitCompletedDates?.[selectedDate]);
                  const parentVision = resolveParentVision(
                    {
                      visionId: hb.data?.visionId,
                      actionPlanId: hb.data?.actionPlanId,
                      categoryName: hb.category,
                      title: hb.title,
                      notes: hb.data?.description,
                    },
                    visions,
                    actionPlans
                  );
                  return (
                    <button
                      key={hb.id}
                      type="button"
                      onClick={() => toggleHabitDate(hb)}
                      className={`w-full rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                        done
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                          : 'bg-white border-slate-200 hover:border-emerald-300 text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            done
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-rose-50 border-rose-300 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{hb.title}</div>
                          <div className="text-[10px] text-slate-500 flex flex-wrap items-center gap-1">
                            <span>
                              {hb.data?.time || 'Daily'} •{' '}
                              {hb.data?.habitType === 'new_habit' ? 'My New Habit' : 'Good Habit'}
                            </span>
                            {parentVision && (
                              <span className="px-1.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200 font-bold truncate max-w-[140px]">
                                🎯 {parentVision.title}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                          done ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {done ? 'Done' : 'Check'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Today's Alerts & Tasks */}
          <div className="rounded-3xl border border-teal-200 bg-[#F0FDFA]/80 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
                  <AlarmClock className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                    Today&apos;s Alerts &amp; Tasks ({pendingDateTasksCount} pending)
                  </h3>
                  <p className="text-[10px] text-slate-500 truncate">
                    Alarms, overdue items &amp; reminders for {selectedDate}
                  </p>
                </div>
              </div>
              {onOpenNewTask && (
                <button
                  type="button"
                  onClick={() => onOpenNewTask(selectedDate, 'both')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-extrabold shrink-0 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              )}
            </div>

            {dateTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-teal-200 bg-white/80 p-3 text-xs text-slate-500">
                No tasks or alarms due up to {selectedDate}.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                {dateTasks.slice(0, 8).map((tk) => {
                  const done = tk.status === 'completed';
                  const parentVision = resolveParentVision(
                    {
                      categoryName: catNameMap.get(tk.categoryId) || '',
                      title: tk.title,
                      notes: tk.notes,
                    },
                    visions,
                    actionPlans
                  );
                  return (
                    <button
                      key={tk.id}
                      type="button"
                      onClick={() => onTaskAction?.(tk, done ? 'reopen' : 'complete')}
                      className={`w-full rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                        done
                          ? 'bg-emerald-50/70 border-emerald-200 text-slate-500'
                          : 'bg-white border-slate-200 hover:border-teal-300 text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            done
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-teal-50 border-teal-600 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                        <div className="min-w-0">
                          <div className={`text-xs font-extrabold truncate ${done ? 'line-through' : ''}`}>
                            {tk.title}
                          </div>
                          <div className="text-[10px] text-slate-500 flex flex-wrap items-center gap-1">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {tk.dueDate} • {tk.dueTime}
                            </span>
                            {parentVision && (
                              <span className="px-1.5 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200 font-bold truncate max-w-[140px]">
                                🎯 {parentVision.title}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                          done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {done ? 'Done' : 'Pending'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* TAB 2: WEEK VIEW (7-Day Strip + This Week Tasks, Events, Bills & Habits)   */
  /* -------------------------------------------------------------------------- */
  if (activeTab === 'week') {
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysYmd(selectedDate, i);
      const dt = parseYmd(iso);
      const dayShort = dt
        ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getDay()]
        : '';
      const dayTasks = tasks.filter((t) => t.dueDate === iso);
      const dayBills = upcomingBills.filter((b) => b.dueDate === iso);
      const dayEvents = items.filter(
        (it) => it.itemType === 'event' && String(it.data?.startDate || '').slice(0, 10) === iso
      );
      const habitDone = habits.filter((h) => Boolean(h.data?.habitCompletedDates?.[iso])).length;
      return {
        iso,
        dayShort,
        dayNum: iso.slice(8, 10),
        taskTotal: dayTasks.length,
        taskDone: dayTasks.filter((t) => t.status === 'completed').length,
        billCount: dayBills.length,
        eventCount: dayEvents.length,
        habitDone,
      };
    });

    const weekEndStr = addDaysYmd(selectedDate, 6);
    const activeDayIso = weekDays.some((d) => d.iso === focusedWeekDate)
      ? focusedWeekDate
      : selectedDate;
    const focusedDt = parseYmd(activeDayIso);
    const focusedDateLabel = focusedDt
      ? focusedDt.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : activeDayIso;

    const focusedTasks = tasks
      .filter((t) => t.dueDate === activeDayIso)
      .sort((a, b) => a.dueTime.localeCompare(b.dueTime));
    const focusedEvents = items.filter(
      (it) => it.itemType === 'event' && String(it.data?.startDate || '').slice(0, 10) === activeDayIso
    );
    const focusedBills = upcomingBills.filter((b) => b.dueDate === activeDayIso);
    const focusedDayPlans = items
      .filter(
        (it) =>
          it.itemType === 'day_plan' &&
          (Boolean(it.data?.daily) || String(it.data?.date || '').slice(0, 10) === activeDayIso)
      )
      .sort((a, b) =>
        String(a.data?.startTime || '').localeCompare(String(b.data?.startTime || ''))
      );
    const focusedHabitsDone = habits.filter((h) =>
      Boolean(h.data?.habitCompletedDates?.[activeDayIso])
    ).length;

    const weekTasks = tasks
      .filter((t) => t.dueDate >= selectedDate && t.dueDate <= weekEndStr)
      .sort((a, b) =>
        a.dueDate === b.dueDate
          ? a.dueTime.localeCompare(b.dueTime)
          : a.dueDate.localeCompare(b.dueDate)
      );
    const weekEvents = items.filter((it) => {
      if (it.itemType !== 'event') return false;
      const sd = String(it.data?.startDate || '').slice(0, 10);
      return sd >= selectedDate && sd <= weekEndStr;
    });
    const weekBills = upcomingBills.filter(
      (b) => b.dueDate >= selectedDate && b.dueDate <= weekEndStr
    );

    return (
      <div className="space-y-3.5">
        {/* Week Consistency Header + 7-Day Rhythm Grid */}
        <div className="rounded-3xl border border-sky-200 bg-[#F0F9FF]/85 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                This Week ({selectedDate} → {weekEndStr})
              </h3>
              <p className="text-[11px] text-slate-600">
                {horizon.week.detail} • Tap any date to view details
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-900 border border-sky-200 text-xs font-black shrink-0">
              {horizon.week.pct}% Week
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {weekDays.map((d) => {
              const isSelected = d.iso === activeDayIso;
              const isToday = d.iso === todayStr;
              const hasExtra = d.billCount + d.eventCount > 0;
              return (
                <button
                  key={d.iso}
                  type="button"
                  onClick={() => setFocusedWeekDate(d.iso)}
                  className={`rounded-2xl border p-2 text-center flex flex-col items-center gap-0.5 transition cursor-pointer ${
                    isSelected
                      ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                      : isToday
                      ? 'bg-teal-50 text-teal-900 border-teal-400 hover:bg-teal-100/80'
                      : 'bg-white text-slate-800 border-sky-200 hover:border-sky-400 hover:bg-sky-50/70'
                  }`}
                >
                  <span
                    className={`text-[9px] font-extrabold ${
                      isSelected ? 'text-amber-200' : isToday ? 'text-teal-700' : 'text-slate-500'
                    }`}
                  >
                    {d.dayShort}
                  </span>
                  <span className="text-xs sm:text-sm font-black">{d.dayNum}</span>
                  <span
                    className={`text-[9px] font-bold flex items-center gap-0.5 ${
                      isSelected ? 'text-teal-100' : 'text-slate-500'
                    }`}
                  >
                    <span>
                      {d.taskTotal}t • {d.habitDone}h
                    </span>
                    {hasExtra && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full inline-block ${
                          isSelected ? 'bg-amber-300' : 'bg-orange-500'
                        }`}
                        title={`${d.eventCount} events, ${d.billCount} bills`}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Full Details Panel */}
        <div className="rounded-3xl border border-teal-200 bg-white p-4 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
                <CalendarDays className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5 flex-wrap">
                  <span>{focusedDateLabel}</span>
                  {activeDayIso === todayStr && (
                    <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 text-[10px] font-extrabold">
                      Today
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {focusedTasks.length} tasks • {focusedDayPlans.length} 24h plan • {focusedHabitsDone}/{habits.length} habits • {focusedEvents.length + focusedBills.length} events &amp; bills
                </p>
              </div>
            </div>
            {onOpenNewTask && (
              <button
                type="button"
                onClick={() => onOpenNewTask(activeDayIso, 'both')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-extrabold cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Add Task for {activeDayIso.slice(8, 10)}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Tasks + Day Plan for Selected Date */}
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-teal-800 flex items-center gap-1.5">
                <AlarmClock className="w-3.5 h-3.5" />
                <span>Tasks &amp; 24h Plan ({focusedTasks.length + focusedDayPlans.length})</span>
              </div>
              {focusedTasks.length === 0 && focusedDayPlans.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-500">
                  No tasks or day-plan blocks scheduled for {focusedDateLabel}.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {focusedTasks.map((tk) => {
                    const done = tk.status === 'completed';
                    return (
                      <button
                        key={tk.id}
                        type="button"
                        onClick={() => onTaskAction?.(tk, done ? 'reopen' : 'complete')}
                        className={`w-full rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer ${
                          done
                            ? 'bg-emerald-50 border-emerald-200 text-slate-500'
                            : 'bg-[#F0FDFA]/70 border-teal-200 text-slate-900 hover:bg-[#CCFBF1]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              done
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-white border-teal-600 text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                          <div className="min-w-0">
                            <div className={`text-xs font-extrabold truncate ${done ? 'line-through' : ''}`}>
                              {tk.title}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Task • {tk.dueTime || 'All day'} {tk.categoryId && catNameMap.get(tk.categoryId) ? `• ${catNameMap.get(tk.categoryId)}` : ''}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 shrink-0">
                          {done ? 'Done' : 'Pending'}
                        </span>
                      </button>
                    );
                  })}

                  {focusedDayPlans.map((dp) => {
                    const done = dp.data?.daily
                      ? Boolean(dp.data?.completedDates?.[activeDayIso])
                      : dp.data?.status === 'done' || Boolean(dp.data?.done);
                    return (
                      <div
                        key={dp.id}
                        className={`rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 ${
                          done ? 'bg-emerald-50 border-emerald-200 text-slate-500' : 'bg-sky-50/70 border-sky-200 text-slate-900'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className={`text-xs font-extrabold truncate ${done ? 'line-through' : ''}`}>
                            {dp.title}
                          </div>
                          <div className="text-[10px] text-sky-800 flex items-center gap-1">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>
                              Day Plan • {dp.data?.startTime || '--:--'} - {dp.data?.endTime || '--:--'}
                              {dp.data?.daily ? ' • Daily' : ''}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-sky-200 text-sky-800 shrink-0">
                          {done ? 'Done' : 'Planned'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Events, Bills & Habits for Selected Date */}
            <div className="space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-orange-800 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Events, Bills &amp; Habits</span>
              </div>

              {focusedEvents.length === 0 && focusedBills.length === 0 && habits.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-500">
                  No events, due bills, or habits for {focusedDateLabel}.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {focusedEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-2xl border border-indigo-200 bg-indigo-50/60 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">{ev.title}</div>
                        <div className="text-[10px] text-indigo-700">
                          Event • {ev.data?.startTime || 'All day'} {ev.data?.venue ? `• ${ev.data.venue}` : ''}
                        </div>
                      </div>
                    </div>
                  ))}

                  {focusedBills.map((b) => (
                    <div
                      key={b.key}
                      className="rounded-2xl border border-orange-200 bg-orange-50/70 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">{b.title}</div>
                        <div className="text-[10px] text-orange-800">
                          Due Bill • {b.repeatLabel}
                        </div>
                      </div>
                      <span className="text-xs font-black text-rose-700 shrink-0">
                        ₹{b.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}

                  {habits.length > 0 && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-2.5 space-y-1.5">
                      <div className="text-[10px] font-extrabold text-emerald-900 flex items-center justify-between">
                        <span>Habits on {focusedDateLabel}</span>
                        <span>
                          {focusedHabitsDone}/{habits.length} done
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {habits.map((hb) => {
                          const checked = Boolean(hb.data?.habitCompletedDates?.[activeDayIso]);
                          return (
                            <button
                              key={hb.id}
                              type="button"
                              onClick={() => toggleHabitOnDate(hb, activeDayIso)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold transition cursor-pointer ${
                                checked
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-white text-slate-700 border-emerald-200 hover:bg-emerald-100/60'
                              }`}
                            >
                              <Check className={`w-3 h-3 ${checked ? 'opacity-100' : 'opacity-30'}`} />
                              <span className="truncate max-w-[160px]">{hb.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Week Tasks & Alerts + Week Events & Bills */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          <div className="rounded-3xl border border-teal-200 bg-[#F0FDFA]/80 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
                  <AlarmClock className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                    Next 7 Days Tasks ({weekTasks.length})
                  </h3>
                  <p className="text-[10px] text-slate-500">Tap any item to mark done</p>
                </div>
              </div>
              {onOpenNewTask && (
                <button
                  type="button"
                  onClick={() => onOpenNewTask(selectedDate, 'both')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-teal-700 text-white text-[11px] font-extrabold cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              )}
            </div>

            {weekTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-teal-200 bg-white/80 p-3 text-xs text-slate-500">
                No tasks scheduled for the next 7 days.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {weekTasks.slice(0, 10).map((tk) => {
                  const done = tk.status === 'completed';
                  return (
                    <button
                      key={tk.id}
                      type="button"
                      onClick={() => onTaskAction?.(tk, done ? 'reopen' : 'complete')}
                      className={`w-full rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer ${
                        done ? 'bg-emerald-50 border-emerald-200 text-slate-500' : 'bg-white border-slate-200 text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            done ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-teal-50 border-teal-600 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                        <div className="min-w-0">
                          <div className={`text-xs font-extrabold truncate ${done ? 'line-through' : ''}`}>
                            {tk.title}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {tk.dueDate} • {tk.dueTime}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-orange-200 bg-[#FFF7ED]/85 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                    This Week&apos;s Events &amp; Bills ({weekEvents.length + weekBills.length})
                  </h3>
                  <p className="text-[10px] text-slate-500">Synced with Events &amp; Accounts</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab?.('events')}
                className="text-[11px] font-extrabold text-orange-800 hover:underline cursor-pointer"
              >
                Events →
              </button>
            </div>

            {weekEvents.length === 0 && weekBills.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-orange-200 bg-white/80 p-3 text-xs text-slate-500">
                No events or due bills in the next 7 days.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {weekEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-2xl border border-indigo-200 bg-white px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">{ev.title}</div>
                      <div className="text-[10px] text-indigo-700">
                        Event • {ev.data?.startDate} {ev.data?.startTime || ''}
                      </div>
                    </div>
                  </div>
                ))}
                {weekBills.map((b) => (
                  <div
                    key={b.key}
                    className="rounded-2xl border border-orange-200 bg-white px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">{b.title}</div>
                      <div className="text-[10px] text-slate-500">
                        Bill • {b.dueDate} ({b.repeatLabel})
                      </div>
                    </div>
                    <span className="text-xs font-black text-rose-700 shrink-0">
                      ₹{b.amount.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* TAB 3: MONTH VIEW (Goals + 30-Day Habit Snapshot + 15-Day Bills Due)       */
  /* -------------------------------------------------------------------------- */
  if (activeTab === 'month') {
    return (
      <div className="space-y-3.5">
        {/* Monthly Goals Card */}
        <div className="rounded-3xl border border-amber-200 bg-[#FFFBEB]/85 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  Monthly Goals ({completedGoalsCount}/{goals.length} Completed)
                </h3>
                <p className="text-[10px] text-slate-500">Tap any goal to mark done or open Vision &amp; Goals</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab?.('vision_plan', { visionSub: 'goal' })}
              className="text-[11px] font-extrabold text-amber-800 hover:underline cursor-pointer"
            >
              Manage Goals →
            </button>
          </div>

          {goals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-amber-200 bg-white/80 p-3 text-xs text-slate-500">
              No goals created yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {goals.slice(0, 6).map((g) => {
                const done = Boolean(g.data?.done || g.data?.completed);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGoalDone(g)}
                    className={`rounded-2xl border p-3 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                      done ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-amber-200 hover:border-amber-400'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          done ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-amber-50 border-amber-500 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                      <div className="min-w-0">
                        <div className={`text-xs font-extrabold truncate ${done ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                          {g.title}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {g.data?.targetDate || g.category || 'Goal'}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 15-Day Payment Reminders + Calendar Jump */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          <div className="rounded-3xl border border-orange-200 bg-[#FFF7ED]/85 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
                  <IndianRupee className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                    Next 15 Days Payment Reminders ({upcomingBills.length})
                  </h3>
                  <p className="text-[10px] text-slate-500">Auto-synced from Accounts</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab?.('accounts')}
                className="text-[11px] font-extrabold text-orange-800 hover:underline cursor-pointer"
              >
                Accounts →
              </button>
            </div>
            {upcomingBills.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-orange-200 bg-white/80 p-3 text-xs text-slate-500">
                No repeating expenses or EMI dues in the next 15 days.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-52 overflow-y-auto">
                {upcomingBills.slice(0, 6).map((b) => (
                  <div
                    key={b.key}
                    className="rounded-2xl border border-orange-200 bg-white px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">{b.title}</div>
                      <div className="text-[10px] text-slate-500">
                        {b.dueDate} • {b.repeatLabel}
                      </div>
                    </div>
                    <span className="text-xs font-black text-rose-700 shrink-0">
                      ₹{b.amount.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-cyan-200 bg-[#ECFEFF]/85 p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-cyan-700 text-white flex items-center justify-center shrink-0">
                  <CalendarDays className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                    Unified Month Calendar
                  </h3>
                  <p className="text-[10px] text-slate-600">
                    View Tasks, Events, Habits &amp; Bills together by date
                  </p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-2xl bg-white border border-cyan-100 p-2.5">
                <div className="text-[10px] font-bold text-slate-500">Active Habits</div>
                <div className="text-base font-black text-emerald-700">{habits.length}</div>
              </div>
              <div className="rounded-2xl bg-white border border-cyan-100 p-2.5">
                <div className="text-[10px] font-bold text-slate-500">15-Day Bills</div>
                <div className="text-base font-black text-orange-700">{upcomingBills.length}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab?.('calendar')}
              className="w-full py-2.5 rounded-2xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Open Full Smart Month Calendar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------- */
  /* TAB 4: YEAR VIEW (Yearly Visions, Action Plans & Annual Finance Snapshot)  */
  /* -------------------------------------------------------------------------- */
  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Yearly Visions */}
        <div className="rounded-3xl border border-violet-200 bg-[#FAF5FF]/85 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-violet-700 text-white flex items-center justify-center shrink-0">
                <Target className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  Yearly Visions ({visions.length})
                </h3>
                <p className="text-[10px] text-slate-500">Long-term life focus</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab?.('vision_plan', { visionSub: 'vision' })}
              className="text-[11px] font-extrabold text-violet-800 hover:underline cursor-pointer"
            >
              Open Vision →
            </button>
          </div>
          {visions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-violet-200 bg-white/80 p-3 text-xs text-slate-500">
              No visions added yet.
            </div>
          ) : (
            <div className="space-y-1.5">
              {visions.slice(0, 5).map((v) => (
                <div
                  key={v.id}
                  className="rounded-2xl border border-violet-100 bg-white px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate">{v.title}</div>
                    <div className="text-[10px] text-slate-500">
                      {v.category || 'Vision'} {v.data?.targetDate ? `• ${v.data.targetDate}` : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Plans */}
        <div className="rounded-3xl border border-sky-200 bg-[#F0F9FF]/85 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-sky-700 text-white flex items-center justify-center shrink-0">
                <Flag className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  Action Plans ({actionPlans.length})
                </h3>
                <p className="text-[10px] text-slate-500">Milestones turning vision into action</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab?.('vision_plan', { visionSub: 'action_plan' })}
              className="text-[11px] font-extrabold text-sky-800 hover:underline cursor-pointer"
            >
              Open Plans →
            </button>
          </div>
          {actionPlans.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-sky-200 bg-white/80 p-3 text-xs text-slate-500">
              No action plans yet.
            </div>
          ) : (
            <div className="space-y-1.5">
              {actionPlans.slice(0, 5).map((ap) => {
                const msCount = Array.isArray(ap.data?.milestones) ? ap.data.milestones.length : 0;
                return (
                  <div
                    key={ap.id}
                    className="rounded-2xl border border-sky-100 bg-white px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">{ap.title}</div>
                      <div className="text-[10px] text-slate-500">{msCount} milestones</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Finance Summary Card */}
      <div className="rounded-3xl border border-emerald-200 bg-[#ECFDF5]/85 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              Financial Health • Net Balance ₹{totalBankBalance.toLocaleString('en-IN')}
            </h3>
            <p className="text-[11px] text-slate-600">
              This month: +₹{monthlyIncome.toLocaleString('en-IN')} income • -₹
              {monthlySpend.toLocaleString('en-IN')} expense
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab?.('accounts')}
          className="px-3.5 py-2 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
        >
          Open P&amp;L &amp; Accounts →
        </button>
      </div>
    </div>
  );
}
