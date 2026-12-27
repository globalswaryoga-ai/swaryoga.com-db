'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Minimize2,
  Moon,
  NotebookPen,
  Plus,
  Sparkles,
  Sprout,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import type {
  PlannerAccBank,
  PlannerAccCategory,
  PlannerAccHolding,
  PlannerAccTransaction,
} from '@/lib/bunnyPlannerAccountingRepo';
import {
  computeUpcomingBillDues,
  computeWeeklyProgressSummary,
} from '@/lib/plannerBillSchedule';
import type { PlannerItem, PlannerItemType, PlannerTask } from './types';

export type RhythmPopupKind = 'morning' | 'evening';

interface Props {
  activePopup: RhythmPopupKind | null;
  minimizedPopup: RhythmPopupKind | null;
  todayStr: string;
  userName?: string;
  tasks: PlannerTask[];
  items: PlannerItem[];
  accTransactions: PlannerAccTransaction[];
  accHoldings: PlannerAccHolding[];
  accBanks: PlannerAccBank[];
  accCategories: PlannerAccCategory[];
  token: string | null;
  onMinimize: (kind: RhythmPopupKind) => void;
  onRestore: (kind: RhythmPopupKind) => void;
  onCloseForToday: (kind: RhythmPopupKind) => void;
  onTaskComplete: (task: PlannerTask) => Promise<void>;
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
    silent?: boolean;
  }) => Promise<PlannerItem | null>;
  onExpenseLogged: () => Promise<void>;
  onShowToast?: (msg: string) => void;
  onOpenClock?: () => void;
}

export default function PlannerDailyRhythmModal({
  activePopup,
  minimizedPopup,
  todayStr,
  userName,
  tasks,
  items,
  accTransactions,
  accHoldings,
  accBanks,
  accCategories,
  token,
  onMinimize,
  onRestore,
  onCloseForToday,
  onTaskComplete,
  onSaveItem,
  onExpenseLogged,
  onShowToast,
  onOpenClock,
}: Props) {
  const [eveningTab, setEveningTab] = useState<'checkin' | 'weekly'>('checkin');
  const [thoughtDraft, setThoughtDraft] = useState('');
  const [savingThought, setSavingThought] = useState(false);
  const [thoughtSaved, setThoughtSaved] = useState(false);

  const [expAmount, setExpAmount] = useState('');
  const [expNote, setExpNote] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);
  const [expenseSavedMsg, setExpenseSavedMsg] = useState('');

  const [downloadingWeeklyPdf, setDownloadingWeeklyPdf] = useState(false);
  const weeklyCardRef = useRef<HTMLDivElement>(null);

  const todayTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.dueDate <= todayStr)
        .sort((a, b) => (a.status === b.status ? a.dueTime.localeCompare(b.dueTime) : a.status === 'pending' ? -1 : 1)),
    [tasks, todayStr]
  );

  const pendingTodayTasks = useMemo(
    () => todayTasks.filter((t) => t.status === 'pending'),
    [todayTasks]
  );

  const todayHabits = useMemo(
    () => items.filter((it) => it.itemType === 'journal' && it.data?.section === 'habits'),
    [items]
  );

  const todayDayPlan = useMemo(
    () =>
      items.filter(
        (it) =>
          it.itemType === 'day_plan' &&
          (Boolean(it.data?.daily) || String(it.data?.date || '').slice(0, 10) === todayStr)
      ),
    [items, todayStr]
  );

  const dailyWord = useMemo(() => items.find((i) => i.itemType === 'word') || null, [items]);

  const upcomingBills = useMemo(
    () => computeUpcomingBillDues(accTransactions, accHoldings, todayStr, 15),
    [accTransactions, accHoldings, todayStr]
  );

  const dueTodayBills = useMemo(
    () => upcomingBills.filter((b) => b.daysLeft <= 2),
    [upcomingBills]
  );

  const weeklyStats = useMemo(
    () => computeWeeklyProgressSummary(tasks, items, accTransactions, todayStr),
    [tasks, items, accTransactions, todayStr]
  );

  const currencySymbol = useMemo(() => {
    try {
      return localStorage.getItem('lp_acc_currency') || '₹';
    } catch {
      return '₹';
    }
  }, []);

  const toggleHabitToday = async (hb: PlannerItem) => {
    const prevMap =
      hb.data?.habitCompletedDates && typeof hb.data.habitCompletedDates === 'object'
        ? { ...(hb.data.habitCompletedDates as Record<string, boolean>) }
        : {};
    if (prevMap[todayStr]) {
      delete prevMap[todayStr];
    } else {
      prevMap[todayStr] = true;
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
    });
  };

  const handleSaveEveningThought = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = thoughtDraft.trim();
    if (!text || savingThought) return;
    setSavingThought(true);
    try {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const saved = await onSaveItem({
        itemType: 'journal',
        title: `Night Reflection — ${todayStr}`,
        category: 'My Thoughts',
        data: {
          section: 'thoughts',
          date: todayStr,
          time: timeStr,
          description: text,
          images: [],
          pinned: false,
          favourite: false,
          completed: true,
        },
      });
      if (saved) {
        setThoughtDraft('');
        setThoughtSaved(true);
        setTimeout(() => setThoughtSaved(false), 2600);
        onShowToast?.('Saved reflection to My Journal!');
      }
    } finally {
      setSavingThought(false);
    }
  };

  const handleQuickExpenseLog = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!(amt > 0) || savingExpense || !token) return;
    setSavingExpense(true);
    setExpenseSavedMsg('');
    try {
      const defaultExpCat =
        accCategories.find((c) => c.kind === 'expense') || accCategories[0];
      const defaultBank = accBanks[0];
      const res = await fetch('/api/planner/accounting', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          entity: 'transaction',
          txnType: 'expense',
          amount: amt,
          date: todayStr,
          categoryId: defaultExpCat?.id || '',
          categoryName: defaultExpCat?.name || 'General',
          bankId: defaultBank?.id || '',
          bankName: defaultBank?.bankName || 'Cash in Hand',
          paymentMode: defaultBank?.accountType === 'cash' ? 'cash' : 'bank',
          description: expNote.trim() || 'Night Check-In Expense',
          repeatType: 'once',
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setExpAmount('');
        setExpNote('');
        setExpenseSavedMsg(`Logged ${currencySymbol}${amt.toLocaleString('en-IN')}`);
        await onExpenseLogged();
        setTimeout(() => setExpenseSavedMsg(''), 3000);
      }
    } finally {
      setSavingExpense(false);
    }
  };

  const handleDownloadWeeklyPdf = async () => {
    const node = weeklyCardRef.current;
    if (!node || downloadingWeeklyPdf) return;
    setDownloadingWeeklyPdf(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      const canvas = await html2canvas(node, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const imgH = (canvas.height * pageW) / canvas.width;
      pdf.addImage(imgData, 'JPEG', 0, 10, pageW, imgH);
      pdf.save(`life-planner-weekly-${todayStr}.pdf`);
    } catch {
      window.print();
    } finally {
      setDownloadingWeeklyPdf(false);
    }
  };

  // ── MINIMIZED FLOATING PILL (Re-open in 1 Tap!) ──
  if (!activePopup && minimizedPopup) {
    return (
      <div className="fixed bottom-20 lg:bottom-6 left-4 z-40">
        <div
          className={`flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full shadow-2xl border ${
            minimizedPopup === 'morning'
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 border-amber-300 text-white'
              : 'bg-gradient-to-r from-[#0f172a] to-[#0f766e] border-teal-400 text-white'
          }`}
        >
          <button
            type="button"
            onClick={() => onRestore(minimizedPopup)}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold cursor-pointer py-1 pr-1"
          >
            {minimizedPopup === 'morning' ? (
              <Sun className="w-4 h-4 text-yellow-100" />
            ) : (
              <Moon className="w-4 h-4 text-amber-300" />
            )}
            <span>
              {minimizedPopup === 'morning'
                ? "Today's Highlights"
                : 'Night Review (7 PM–11:30 PM)'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onCloseForToday(minimizedPopup)}
            className="p-1 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
            title="Dismiss for today"
            aria-label="Dismiss popup"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  if (!activePopup) return null;

  // ── 1. MORNING HIGHLIGHTS AUTO POPUP (7:00 AM – 11:00 AM) ──
  if (activePopup === 'morning') {
    const habitsDoneCount = todayHabits.filter((h) => Boolean(h.data?.habitCompletedDates?.[todayStr])).length;
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
        <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-amber-200 max-h-[88vh] flex flex-col overflow-hidden">
          <div className="px-5 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-teal-700 text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <Sun className="w-5 h-5 text-yellow-100" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-yellow-100">
                  Morning Auto Highlights (7:00 AM – 11:00 AM)
                </div>
                <h3 className="text-base font-black truncate">
                  Good Morning, {userName || 'Friend'} • {todayStr}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onMinimize('morning')}
                className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white cursor-pointer"
                title="Minimize"
                aria-label="Minimize Morning Highlights"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onCloseForToday('morning')}
                className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white cursor-pointer"
                title="Close for today"
                aria-label="Close Morning Highlights"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
            {/* Summary Strip */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-teal-50 border border-teal-200 p-3 text-center">
                <div className="text-lg font-black text-teal-900">{pendingTodayTasks.length}</div>
                <div className="text-[10px] font-bold text-teal-700">Tasks &amp; Alarms</div>
              </div>
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-center">
                <div className="text-lg font-black text-emerald-900">
                  {habitsDoneCount}/{todayHabits.length}
                </div>
                <div className="text-[10px] font-bold text-emerald-700">Daily Habits</div>
              </div>
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-center">
                <div className="text-lg font-black text-amber-900">{dueTodayBills.length}</div>
                <div className="text-[10px] font-bold text-amber-800">Bills Soon</div>
              </div>
            </div>

            {dailyWord && (
              <div className="rounded-2xl bg-gradient-to-r from-[#0f766e] to-[#065f46] text-white p-3.5 flex items-center gap-3">
                <BookOpen className="w-5 h-5 text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                    Today&apos;s Power Word
                  </div>
                  <div className="text-sm font-extrabold truncate">{dailyWord.title}</div>
                </div>
              </div>
            )}

            {/* Today Tasks */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                <AlarmClock className="w-4 h-4 text-teal-700" />
                <span>Today &amp; Due Alarms ({pendingTodayTasks.length})</span>
              </div>
              {pendingTodayTasks.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-200">
                  No pending alarms for today yet — enjoy a focused day!
                </p>
              ) : (
                <div className="space-y-1.5">
                  {pendingTodayTasks.slice(0, 6).map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">{t.title}</div>
                        <div className="text-[10px] text-slate-500">
                          {t.dueDate} • {t.dueTime}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onTaskComplete(t)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer shrink-0"
                      >
                        Done
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Today Habits Quick Check */}
            {todayHabits.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  <Sprout className="w-4 h-4 text-emerald-700" />
                  <span>Today&apos;s Habits (24h Window)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {todayHabits.map((hb) => {
                    const done = Boolean(hb.data?.habitCompletedDates?.[todayStr]);
                    return (
                      <button
                        key={hb.id}
                        type="button"
                        onClick={() => toggleHabitToday(hb)}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          done
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-[#FEF9C3]/70 hover:bg-yellow-100 border-yellow-300 text-amber-950'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                            done
                              ? 'bg-emerald-600 border-emerald-700 text-white'
                              : 'bg-white border-amber-400 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                        <span className="text-xs font-bold truncate">{hb.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Today Day Plan + Due Bills */}
            {todayDayPlan.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>Day Plan Blocks ({todayDayPlan.length})</span>
                </div>
                <div className="space-y-1">
                  {todayDayPlan.slice(0, 4).map((dp) => (
                    <div
                      key={dp.id}
                      className="px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200 text-xs font-bold text-slate-800 flex justify-between gap-2"
                    >
                      <span className="truncate">{dp.title}</span>
                      <span className="text-[10px] text-amber-800 shrink-0">
                        {dp.data?.startTime || dp.data?.slot}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {dueTodayBills.length > 0 && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 space-y-1.5">
                <div className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                  <Wallet className="w-4 h-4" />
                  <span>Bills Due Soon</span>
                </div>
                {dueTodayBills.map((b) => (
                  <div key={b.key} className="flex justify-between text-xs font-semibold text-rose-950">
                    <span className="truncate">{b.title} ({b.dueDate})</span>
                    <span className="font-extrabold">
                      {currencySymbol}
                      {b.amount.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
            {onOpenClock ? (
              <button
                type="button"
                onClick={() => {
                  onMinimize('morning');
                  onOpenClock();
                }}
                className="px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-xs font-extrabold cursor-pointer"
              >
                Open Sadhana Clock
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onMinimize('morning')}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
              >
                Minimize
              </button>
              <button
                type="button"
                onClick={() => onCloseForToday('morning')}
                className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer"
              >
                Start My Day
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── 2. EVENING NIGHT REVIEW & WEEKLY PROGRESS REPORT (7:00 PM – 11:30 PM) ──
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl bg-[#0f172a] text-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-teal-800 max-h-[90vh] flex flex-col overflow-hidden">
        {/* Evening Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0f172a] via-[#0f766e] to-[#065f46] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <Moon className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                Good Evening (7:00 PM – 11:30 PM) • 2-Minute Daily Review
              </div>
              <h3 className="text-base font-black truncate">
                Reflect, Close Today &amp; Weekly Progress
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onMinimize('evening')}
              className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              title="Minimize"
              aria-label="Minimize Night Review"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onCloseForToday('evening')}
              className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              title="Close for today"
              aria-label="Close Night Review"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub Tabs: Night Check-In | Weekly Report Card */}
        <div className="px-4 py-2.5 bg-slate-900/90 border-b border-white/10 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setEveningTab('checkin')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
              eveningTab === 'checkin'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>2-Min Night Check-In</span>
          </button>
          <button
            type="button"
            onClick={() => setEveningTab('weekly')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
              eveningTab === 'weekly'
                ? 'bg-amber-400 text-slate-950 shadow-xs'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Weekly Report ({weeklyStats.habitKeptPct}%)</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {eveningTab === 'checkin' ? (
            <>
              {/* Step 1: Check Today's Completed Tasks & Habits */}
              <div className="rounded-2xl bg-slate-900/90 border border-slate-700 p-4 space-y-2.5">
                <div className="text-xs font-extrabold text-amber-200">
                  1. Check Today&apos;s Completed Items ({pendingTodayTasks.length} tasks +{' '}
                  {todayHabits.length} habits)
                </div>

                {todayHabits.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {todayHabits.map((hb) => {
                      const done = Boolean(hb.data?.habitCompletedDates?.[todayStr]);
                      return (
                        <button
                          key={hb.id}
                          type="button"
                          onClick={() => toggleHabitToday(hb)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                            done
                              ? 'bg-emerald-900/60 border-emerald-500 text-emerald-100'
                              : 'bg-slate-800 border-slate-700 text-slate-200 hover:border-amber-400'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                              done
                                ? 'bg-emerald-500 border-emerald-400 text-white'
                                : 'border-slate-500'
                            }`}
                          >
                            {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </span>
                          <span className="text-xs font-bold truncate">Habit: {hb.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {pendingTodayTasks.length > 0 ? (
                  <div className="space-y-1.5 pt-1">
                    {pendingTodayTasks.slice(0, 5).map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700"
                      >
                        <span className="text-xs font-semibold text-slate-100 truncate">
                          {t.title} ({t.dueTime})
                        </span>
                        <button
                          type="button"
                          onClick={() => onTaskComplete(t)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer shrink-0"
                        >
                          Done
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  todayHabits.length === 0 && (
                    <p className="text-xs text-slate-400">
                      All tasks due today are completed!
                    </p>
                  )
                )}
              </div>

              {/* Step 2: 1 Thought or Gratitude -> Auto-Saves to My Journal */}
              <form
                onSubmit={handleSaveEveningThought}
                className="rounded-2xl bg-slate-900/90 border border-slate-700 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-purple-200 flex items-center gap-1.5">
                    <NotebookPen className="w-3.5 h-3.5" />
                    <span>2. 1 Thought or Gratitude from Today (Saves to My Journal)</span>
                  </div>
                  {thoughtSaved && (
                    <span className="text-[11px] font-extrabold text-emerald-400">✓ Saved!</span>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={thoughtDraft}
                  onChange={(e) => setThoughtDraft(e.target.value)}
                  placeholder="Write one peaceful thought, gratitude, or lesson learned today..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs sm:text-sm text-white placeholder-slate-400"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingThought || !thoughtDraft.trim()}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    {savingThought ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>Save Thought</span>
                  </button>
                </div>
              </form>

              {/* Step 3: Quick Daily Expense Logger */}
              <form
                onSubmit={handleQuickExpenseLog}
                className="rounded-2xl bg-slate-900/90 border border-slate-700 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-emerald-200 flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5" />
                    <span>3. Any Expense Today? (Saves to Accounts)</span>
                  </div>
                  {expenseSavedMsg && (
                    <span className="text-[11px] font-extrabold text-emerald-400">
                      ✓ {expenseSavedMsg}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder={`Amount (${currencySymbol})`}
                    className="w-32 px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs sm:text-sm font-bold text-white"
                  />
                  <input
                    type="text"
                    value={expNote}
                    onChange={(e) => setExpNote(e.target.value)}
                    placeholder="What was spent on? (Optional)"
                    className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs sm:text-sm text-white"
                  />
                  <button
                    type="submit"
                    disabled={savingExpense || !(Number(expAmount) > 0)}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {savingExpense ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>Log Expense</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            /* WEEKLY PROGRESS SCORECARD & A4 PDF DOWNLOAD */
            <div className="space-y-3">
              <div
                ref={weeklyCardRef}
                className="rounded-3xl bg-white text-slate-900 p-5 sm:p-6 space-y-5 shadow-xl"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-teal-700">
                      Swar Yoga Life Planner • Weekly Progress Report
                    </div>
                    <h4 className="text-lg sm:text-xl font-black text-slate-900">
                      Your Weekly Consistency Scorecard
                    </h4>
                    <p className="text-xs text-slate-500">
                      Period: {weeklyStats.weekStart} → {weeklyStats.weekEnd}
                    </p>
                  </div>
                  <Calendar className="w-6 h-6 text-teal-700 shrink-0" />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5">
                    <div className="text-[11px] font-bold text-emerald-800">Habits Kept</div>
                    <div className="text-xl sm:text-2xl font-black text-emerald-950 mt-0.5">
                      {weeklyStats.habitKeptPct}%
                    </div>
                    <div className="text-[10px] text-emerald-700">
                      {weeklyStats.habitCount} active habits
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5">
                    <div className="text-[11px] font-bold text-blue-800">Tasks Done</div>
                    <div className="text-xl sm:text-2xl font-black text-blue-950 mt-0.5">
                      {weeklyStats.tasksDoneWeek}/{weeklyStats.tasksTotalWeek}
                    </div>
                    <div className="text-[10px] text-blue-700">
                      Goals: {weeklyStats.goalsDone}/{weeklyStats.goalsTotal}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#FEF3C7]/85 border border-[#FDE68A] p-3.5">
                    <div className="text-[11px] font-bold text-amber-900">7-Day Spend</div>
                    <div className="text-lg sm:text-xl font-black text-amber-950 mt-0.5 truncate">
                      {currencySymbol}
                      {weeklyStats.weeklyExpense.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] text-amber-800 truncate">
                      Month: {currencySymbol}
                      {weeklyStats.monthlyExpense.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {/* 7-Day Streak Dots */}
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-slate-700">
                    7-Day Habit Consistency Streak
                  </div>
                  <div className="grid grid-cols-7 gap-2 text-center">
                    {weeklyStats.dailyStreaks.map((ds) => (
                      <div
                        key={ds.dateStr}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-2 flex flex-col items-center gap-1"
                      >
                        <span className="text-[10px] font-bold text-slate-600">{ds.shortDay}</span>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${
                            ds.status === 'full'
                              ? 'bg-emerald-500 text-white'
                              : ds.status === 'partial'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {ds.habitTotal > 0 ? `${ds.habitDone}` : '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={downloadingWeeklyPdf}
                onClick={handleDownloadWeeklyPdf}
                className="w-full py-3 rounded-2xl bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-md"
              >
                {downloadingWeeklyPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>Download Weekly A4 Summary PDF</span>
              </button>
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-slate-900 border-t border-white/10 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-400">
            Auto-window: 7:00 PM – 11:30 PM
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onMinimize('evening')}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
            >
              Minimize
            </button>
            <button
              type="button"
              onClick={() => onCloseForToday('evening')}
              className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Done for Tonight
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
