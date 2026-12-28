'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  Edit2,
  Flame,
  Gem,
  ImagePlus,
  Loader2,
  NotebookPen,
  Pin,
  Plus,
  Sprout,
  Star,
  Target,
  Timer,
  Trash2,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  PlannerAccBank,
  PlannerAccHolding,
  PlannerAccTransaction,
} from '@/lib/bunnyPlannerAccountingRepo';
import { compressPlannerImage } from '@/lib/plannerImageCompress';
import {
  computeMyGrowthSnapshot,
  type GrowthAchievementItem,
  type GrowthPeriodKey,
} from '@/lib/plannerGrowthEngine';
import GrowthReportModal, { WHEEL_AREAS } from './GrowthReportModal';
import type { PlannerItem, PlannerItemType, PlannerTask } from './types';

type GrowthSubView =
  | 'dashboard'
  | 'life_score'
  | 'wheel'
  | 'comparison'
  | 'achievements'
  | GrowthAreaModalKey;
export type GrowthAreaModalKey =
  | 'tasks'
  | 'habits'
  | 'vision'
  | 'words'
  | 'sadhana'
  | 'journal'
  | 'finance'
  | 'diamond';

interface Props {
  token: string;
  userName?: string;
  todayStr: string;
  tasks: PlannerTask[];
  items: PlannerItem[];
  accBanks: PlannerAccBank[];
  accTransactions: PlannerAccTransaction[];
  accHoldings: PlannerAccHolding[];
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
    silent?: boolean;
  }) => Promise<PlannerItem | null>;
  onDeleteItem: (id: string) => Promise<void>;
  onNavigateTab: (
    tab:
      | 'tasks'
      | 'journal'
      | 'vision_plan'
      | 'words_diamond'
      | 'clock'
      | 'events'
      | 'accounts',
    opts?: { visionSub?: 'vision' | 'action_plan' | 'goal'; wordsSub?: 'word' | 'diamond_person' }
  ) => void;
  onShowToast?: (msg: string) => void;
}

const PERIOD_OPTIONS: Array<{ key: GrowthPeriodKey; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: 'this_week', label: 'This Week' },
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'this_quarter', label: 'This Quarter' },
  { key: 'this_year', label: 'This Year' },
  { key: 'all_time', label: 'All Time' },
  { key: 'custom', label: 'Custom Range' },
];

function fmtDur(sec: number): string {
  const mins = Math.round(sec / 60);
  if (mins < 60) return `${mins}m`;
  return `${(sec / 3600).toFixed(1)}h`;
}

function radarPolygonPoints(
  values: number[],
  cx: number,
  cy: number,
  radius: number
): string {
  return values
    .map((val, idx) => {
      const angle = (Math.PI * 2 * idx) / values.length - Math.PI / 2;
      const r = (Math.max(0, Math.min(10, val)) / 10) * radius;
      return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
    })
    .join(' ');
}

export default function PlannerMyGrowthSection({
  token,
  userName = 'Friend',
  todayStr,
  tasks,
  items,
  accBanks,
  accTransactions,
  accHoldings,
  onSaveItem,
  onDeleteItem,
  onNavigateTab,
  onShowToast,
}: Props) {
  const [period, setPeriod] = useState<GrowthPeriodKey>('this_month');
  const [customStart, setCustomStart] = useState(() => `${todayStr.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState(todayStr);
  const [showCalcDetails, setShowCalcDetails] = useState(false);
  const [activeView, setActiveView] = useState<GrowthSubView>('dashboard');
  const [reportOpen, setReportOpen] = useState(false);

  const currency = useMemo(() => {
    try {
      return localStorage.getItem('lp_acc_currency') || '₹';
    } catch {
      return '₹';
    }
  }, []);

  const snapshot = useMemo(
    () =>
      computeMyGrowthSnapshot({
        period,
        todayStr,
        customStart,
        customEnd,
        tasks,
        items,
        accBanks,
        accTransactions,
        accHoldings,
      }),
    [period, todayStr, customStart, customEnd, tasks, items, accBanks, accTransactions, accHoldings]
  );

  // ── WHEEL OF LIFE (MONTHLY SELF-ASSESSMENT) ──
  const currentMonthKey = todayStr.slice(0, 7);
  const prevMonthKey = useMemo(() => {
    const [y, m] = currentMonthKey.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 2, 1);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
  }, [currentMonthKey]);

  const savedWheelItems = useMemo(
    () => items.filter((i) => i.itemType === 'wheel_of_life'),
    [items]
  );
  const currentWheelItem = useMemo(
    () => savedWheelItems.find((w) => w.data?.monthKey === currentMonthKey) || null,
    [savedWheelItems, currentMonthKey]
  );
  const prevWheelItem = useMemo(
    () => savedWheelItems.find((w) => w.data?.monthKey === prevMonthKey) || null,
    [savedWheelItems, prevMonthKey]
  );

  const defaultScores = useMemo<Record<string, number>>(() => {
    const base: Record<string, number> = {};
    for (const a of WHEEL_AREAS) {
      base[a.key] = Number(currentWheelItem?.data?.scores?.[a.key]) || 5;
    }
    return base;
  }, [currentWheelItem]);

  const [wheelDraft, setWheelDraft] = useState<Record<string, number> | null>(null);
  const [savingWheel, setSavingWheel] = useState(false);

  const activeWheelScores = wheelDraft || defaultScores;
  const prevWheelScores = (prevWheelItem?.data?.scores as Record<string, number>) || null;

  const wheelAvg = useMemo(() => {
    const vals = WHEEL_AREAS.map((a) => activeWheelScores[a.key] ?? 5);
    return (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1);
  }, [activeWheelScores]);

  const handleSaveWheel = async () => {
    if (savingWheel) return;
    setSavingWheel(true);
    try {
      await onSaveItem({
        id: currentWheelItem?.id,
        itemType: 'wheel_of_life',
        title: `Wheel of Life (${currentMonthKey})`,
        category: currentMonthKey,
        data: {
          monthKey: currentMonthKey,
          scores: activeWheelScores,
          updatedAt: new Date().toISOString(),
        },
        silent: true,
      });
      setWheelDraft(null);
      onShowToast?.(`Wheel of Life saved for ${currentMonthKey}`);
    } finally {
      setSavingWheel(false);
    }
  };

  // ── ACHIEVEMENTS TIMELINE + ADD/EDIT MODAL ──
  const [achFilter, setAchFilter] = useState<'all' | 'custom' | 'auto'>('all');
  const [achModalOpen, setAchModalOpen] = useState(false);
  const [editingAch, setEditingAch] = useState<PlannerItem | null>(null);
  const [achTitle, setAchTitle] = useState('');
  const [achCategory, setAchCategory] = useState('Personal Growth');
  const [achDate, setAchDate] = useState(todayStr);
  const [achTime, setAchTime] = useState('09:00');
  const [achDesc, setAchDesc] = useState('');
  const [achExperience, setAchExperience] = useState('');
  const [achLessons, setAchLessons] = useState('');
  const [achImages, setAchImages] = useState<string[]>([]);
  const [achFavourite, setAchFavourite] = useState(false);
  const [achPinned, setAchPinned] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [savingAch, setSavingAch] = useState(false);
  const imgRef = useRef<HTMLInputElement>(null);

  const openAchCreator = (existing?: PlannerItem | null) => {
    if (existing) {
      setEditingAch(existing);
      setAchTitle(existing.title);
      setAchCategory(existing.category || 'Personal Growth');
      setAchDate(String(existing.data?.date || todayStr).slice(0, 10));
      setAchTime(String(existing.data?.time || '09:00'));
      setAchDesc(String(existing.data?.description || ''));
      setAchExperience(String(existing.data?.experience || ''));
      setAchLessons(String(existing.data?.lessonsLearned || ''));
      setAchImages(Array.isArray(existing.data?.images) ? existing.data.images : []);
      setAchFavourite(Boolean(existing.data?.favourite));
      setAchPinned(Boolean(existing.data?.pinned));
    } else {
      setEditingAch(null);
      setAchTitle('');
      setAchCategory('Personal Growth');
      setAchDate(todayStr);
      setAchTime('09:00');
      setAchDesc('');
      setAchExperience('');
      setAchLessons('');
      setAchImages([]);
      setAchFavourite(false);
      setAchPinned(false);
    }
    setAchModalOpen(true);
  };

  const handleAchImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const compressed = await compressPlannerImage(file, {
        maxDimension: 1200,
        targetBytes: 220 * 1024,
      });
      const fd = new FormData();
      fd.append('file', compressed);
      fd.append('folder', 'planner-achievements');
      const res = await fetch('/api/planner/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.url) {
        setAchImages((prev) => [...prev, json.url]);
      } else {
        onShowToast?.(json?.error || 'Could not upload certificate/image.');
      }
    } finally {
      setUploadingImg(false);
      if (imgRef.current) imgRef.current.value = '';
    }
  };

  const handleSaveAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!achTitle.trim() || savingAch) return;
    setSavingAch(true);
    try {
      await onSaveItem({
        id: editingAch?.id,
        itemType: 'achievement',
        title: achTitle.trim(),
        category: achCategory.trim() || 'Personal Growth',
        data: {
          date: achDate || todayStr,
          time: achTime || '09:00',
          description: achDesc.trim(),
          experience: achExperience.trim(),
          lessonsLearned: achLessons.trim(),
          images: achImages,
          favourite: achFavourite,
          pinned: achPinned,
        },
      });
      setAchModalOpen(false);
    } finally {
      setSavingAch(false);
    }
  };

  const visibleAchievements = useMemo(() => {
    if (achFilter === 'custom') return snapshot.achievements.filter((a) => a.source === 'custom');
    if (achFilter === 'auto') return snapshot.achievements.filter((a) => a.source !== 'custom');
    return snapshot.achievements;
  }, [snapshot.achievements, achFilter]);

  const growthCards: Array<{
    key: GrowthAreaModalKey;
    title: string;
    badge: string;
    line1: string;
    line2: string;
    icon: React.ComponentType<{ className?: string }>;
    cls: string;
    badgeCls: string;
    iconCls: string;
  }> = [
    {
      key: 'tasks',
      title: 'A. My Tasks',
      badge: `${snapshot.tasks.pct}% Done`,
      line1: `Total ${snapshot.tasks.total} • Done ${snapshot.tasks.completed}`,
      line2: `Pending ${snapshot.tasks.pending} • Overdue ${snapshot.tasks.overdue}`,
      icon: AlarmClock,
      cls: 'bg-[#F0FDFA] hover:bg-[#CCFBF1]/70 border-[#99F6E4]',
      badgeCls: 'bg-teal-100 text-teal-900 border-teal-200',
      iconCls: 'text-teal-700',
    },
    {
      key: 'habits',
      title: 'B. My Habits',
      badge: `${snapshot.habits.currentStreak}d Streak`,
      line1: `Good ${snapshot.habits.totalGood} • New ${snapshot.habits.totalNew}`,
      line2: `Daily ${snapshot.habits.dailyCompletionPct}% • Best ${snapshot.habits.longestStreak}d`,
      icon: Sprout,
      cls: 'bg-[#F7FEE7] hover:bg-[#ECFCCB]/80 border-[#BEF264]',
      badgeCls: 'bg-lime-100 text-lime-900 border-lime-300',
      iconCls: 'text-lime-700',
    },
    {
      key: 'vision',
      title: 'C. Vision & Goals',
      badge: `${snapshot.visionPlansGoals.pct}% Goals`,
      line1: `Visions ${snapshot.visionPlansGoals.totalVisions} (${snapshot.visionPlansGoals.achievedVisions} achieved)`,
      line2: `Plans ${snapshot.visionPlansGoals.completedPlans}/${snapshot.visionPlansGoals.completedPlans + snapshot.visionPlansGoals.pendingPlans} • Goals ${snapshot.visionPlansGoals.achievedGoals}/${snapshot.visionPlansGoals.totalGoals}`,
      icon: Target,
      cls: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 border-[#E9D5FF]',
      badgeCls: 'bg-purple-100 text-purple-900 border-purple-200',
      iconCls: 'text-purple-700',
    },
    {
      key: 'words',
      title: 'D. Words & Vows',
      badge: `${snapshot.words.pct}% Kept`,
      line1: `Total ${snapshot.words.total} • Kept ${snapshot.words.fulfilled}`,
      line2: `Pending ${snapshot.words.pending} • Overdue ${snapshot.words.overdue}`,
      icon: BookOpen,
      cls: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]/80 border-[#FECDD3]',
      badgeCls: 'bg-rose-100 text-rose-900 border-rose-200',
      iconCls: 'text-rose-600',
    },
    {
      key: 'sadhana',
      title: 'E. My Sadhana',
      badge: fmtDur(snapshot.sadhana.totalDurationSec),
      line1: `Pranayama ${snapshot.sadhana.pranayamaSessions} • Med ${snapshot.sadhana.meditationSessions}`,
      line2: `${snapshot.sadhana.practiceDays} Days • Streak ${snapshot.sadhana.currentStreak}d`,
      icon: Timer,
      cls: 'bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 border-[#BFDBFE]',
      badgeCls: 'bg-blue-100 text-blue-900 border-blue-200',
      iconCls: 'text-blue-700',
    },
    {
      key: 'journal',
      title: 'F. My Journal',
      badge: `${snapshot.journal.consistencyPct}% Active`,
      line1: `Thoughts ${snapshot.journal.thoughts} • Ideas ${snapshot.journal.ideas}`,
      line2: `Notes ${snapshot.journal.notebook} • Habits ${snapshot.journal.goodHabits + snapshot.journal.newHabits}`,
      icon: NotebookPen,
      cls: 'bg-[#FDF4FF] hover:bg-[#FAE8FF]/80 border-[#F5D0FE]',
      badgeCls: 'bg-fuchsia-100 text-fuchsia-900 border-fuchsia-200',
      iconCls: 'text-fuchsia-700',
    },
    {
      key: 'finance',
      title: 'G. Financial Growth',
      badge:
        snapshot.finance.growthPct !== null
          ? `${snapshot.finance.growthPct >= 0 ? '+' : ''}${snapshot.finance.growthPct}%`
          : 'Balance',
      line1: `Inc ${currency}${snapshot.finance.income.toLocaleString()} • Exp ${currency}${snapshot.finance.expenses.toLocaleString()}`,
      line2: `Sav ${currency}${snapshot.finance.savings.toLocaleString()} • Net ${currency}${snapshot.finance.netWorth.toLocaleString()}`,
      icon: Wallet,
      cls: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0]',
      badgeCls: 'bg-emerald-100 text-emerald-900 border-emerald-200',
      iconCls: 'text-emerald-700',
    },
    {
      key: 'diamond',
      title: 'H. Diamond People',
      badge: `${snapshot.diamond.totalPeople} VIP`,
      line1: `Events ${snapshot.diamond.upcomingEvents} upcoming`,
      line2: `Words Done ${snapshot.diamond.completedCommitments} • Follow-ups ${snapshot.diamond.pendingFollowUps}`,
      icon: Gem,
      cls: 'bg-[#FFF7ED] hover:bg-[#FFEDD5]/80 border-[#FED7AA]',
      badgeCls: 'bg-orange-100 text-orange-900 border-orange-200',
      iconCls: 'text-orange-700',
    },
  ];

  // Circle stroke calc
  const circleCircumference = 2 * Math.PI * 46;
  const circleOffset = circleCircumference * (1 - snapshot.lifeScore.score / 100);
  const deltaLife =
    snapshot.prevLifeScore !== null ? snapshot.lifeScore.score - snapshot.prevLifeScore : null;

  const activeViewTitle =
    activeView === 'dashboard'
      ? 'My Growth'
      : activeView === 'life_score'
      ? 'My Life Score (Weighted Breakdown)'
      : activeView === 'wheel'
      ? `Wheel of Life (${currentMonthKey})`
      : activeView === 'comparison'
      ? 'Growth Trends & Next Actions'
      : activeView === 'achievements'
      ? 'Milestones & Achievements'
      : growthCards.find((g) => g.key === activeView)?.title || 'Growth Details';

  const isAreaSubView =
    activeView === 'tasks' ||
    activeView === 'habits' ||
    activeView === 'vision' ||
    activeView === 'words' ||
    activeView === 'sadhana' ||
    activeView === 'journal' ||
    activeView === 'finance' ||
    activeView === 'diamond';

  return (
    <div className="space-y-5">
      {/* SECTION 2: HEADER & PERIOD SELECTOR */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 flex-nowrap">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            {activeView !== 'dashboard' && (
              <button
                type="button"
                onClick={() => setActiveView('dashboard')}
                className="p-1.5 sm:p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                title="Back to My Growth Dashboard"
                aria-label="Back to My Growth Dashboard"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-black text-slate-900 flex items-center gap-1.5 sm:gap-2 truncate">
                {activeView === 'dashboard' && <Sprout className="w-4 h-4 sm:w-5 sm:h-5 text-teal-700 shrink-0" />}
                <span className="truncate">{activeViewTitle}</span>
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                {activeView === 'dashboard'
                  ? 'Tap any card for details'
                  : `${snapshot.range.label} • Tap ← to return`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 flex-nowrap">
            <button
              type="button"
              onClick={() => openAchCreator()}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-2xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-[11px] sm:text-xs font-extrabold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Achievement</span>
              <span className="hidden sm:inline">Add Achievement</span>
            </button>
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] sm:text-xs font-extrabold shadow-xs whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">PDF</span>
              <span className="hidden sm:inline">Growth PDF</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {PERIOD_OPTIONS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              className={`px-3 py-1.5 rounded-full border text-xs font-extrabold shrink-0 whitespace-nowrap transition cursor-pointer ${
                period === p.key
                  ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center gap-3 text-xs">
            <label className="font-bold text-slate-700 flex items-center gap-1.5">
              <span>From:</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 font-bold"
              />
            </label>
            <label className="font-bold text-slate-700 flex items-center gap-1.5">
              <span>To:</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 font-bold"
              />
            </label>
          </div>
        )}
      </div>

      {/* DASHBOARD ONLY: CLEAN PASTEL CARDS (CLICK ANY CARD TO OPEN DETAILS INSIDE) */}
      {activeView === 'dashboard' && (
        <div className="space-y-4">
          {/* 4 Main Overview Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setActiveView('life_score')}
              className="rounded-3xl border border-teal-300 bg-gradient-to-br from-[#ECFDF5] to-[#F0FDFA] hover:border-teal-500 p-3.5 sm:p-4 text-left transition hover:shadow-sm active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <Sprout className="w-5 h-5 text-teal-700 shrink-0" />
                <span className="px-2 py-0.5 rounded-full border bg-teal-700 text-white border-teal-700 text-[10px] font-extrabold shrink-0">
                  {snapshot.lifeScore.score}/100
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                  My Life Score
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold text-slate-700 truncate mt-0.5">
                  {snapshot.lifeScore.configuredCount}/6 life areas active
                </div>
                <div className="text-[10px] text-teal-800 font-bold truncate">
                  Tap for breakdown →
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('wheel')}
              className="rounded-3xl border border-sky-200 bg-[#F0F9FF] hover:bg-[#E0F2FE]/80 p-3.5 sm:p-4 text-left transition hover:shadow-sm active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <Compass className="w-5 h-5 text-sky-700 shrink-0" />
                <span className="px-2 py-0.5 rounded-full border bg-sky-100 text-sky-900 border-sky-200 text-[10px] font-extrabold shrink-0">
                  Avg {wheelAvg}/10
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                  Wheel of Life
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold text-slate-700 truncate mt-0.5">
                  8 life areas • 1–10 radar
                </div>
                <div className="text-[10px] text-sky-800 font-bold truncate">
                  Rate {currentMonthKey} →
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('comparison')}
              className="rounded-3xl border border-amber-200 bg-[#FFFBEB] hover:bg-[#FEF3C7]/80 p-3.5 sm:p-4 text-left transition hover:shadow-sm active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <BarChart3 className="w-5 h-5 text-amber-700 shrink-0" />
                <span className="px-2 py-0.5 rounded-full border bg-amber-100 text-amber-900 border-amber-200 text-[10px] font-extrabold shrink-0">
                  {snapshot.nextActions.length} Actions
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                  Trends &amp; Next Actions
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold text-slate-700 truncate mt-0.5">
                  Week • Month • Qtr • Year
                </div>
                <div className="text-[10px] text-amber-800 font-bold truncate">
                  Compare &amp; fix →
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('achievements')}
              className="rounded-3xl border border-violet-200 bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 p-3.5 sm:p-4 text-left transition hover:shadow-sm active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <Trophy className="w-5 h-5 text-violet-700 shrink-0" />
                <span className="px-2 py-0.5 rounded-full border bg-violet-100 text-violet-900 border-violet-200 text-[10px] font-extrabold shrink-0">
                  {snapshot.milestones.filter((m) => m.unlocked).length}/{snapshot.milestones.length} Badges
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                  Milestones &amp; Wins
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold text-slate-700 truncate mt-0.5">
                  {snapshot.achievements.length} achievements logged
                </div>
                <div className="text-[10px] text-violet-800 font-bold truncate">
                  Open timeline →
                </div>
              </div>
            </button>
          </div>

          {/* All 8 Growth Areas (A to H) */}
          <div className="space-y-2">
            <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-500">
              All 8 Growth Areas
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {growthCards.map((c) => {
                const Icon = c.icon;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setActiveView(c.key)}
                    className={`rounded-3xl border p-3.5 sm:p-4 text-left transition hover:shadow-sm active:scale-[0.98] cursor-pointer flex flex-col justify-between gap-2.5 ${c.cls}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Icon className={`w-5 h-5 shrink-0 ${c.iconCls}`} />
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0 ${c.badgeCls}`}
                      >
                        {c.badge}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                        {c.title}
                      </div>
                      <div className="text-[10px] sm:text-[11px] font-semibold text-slate-700 truncate mt-0.5">
                        {c.line1}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{c.line2}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* INSIDE 1: MY LIFE SCORE */}
      {activeView === 'life_score' && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 rounded-3xl bg-gradient-to-br from-[#0f766e] to-[#065f46] text-white p-5 flex items-center lg:flex-col lg:justify-center gap-4 text-left lg:text-center shadow-sm">
          <div className="relative w-28 h-28 shrink-0">
            <svg width="112" height="112" viewBox="0 0 112 112">
              <circle
                cx="56"
                cy="56"
                r="46"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="10"
                fill="none"
              />
              <circle
                cx="56"
                cy="56"
                r="46"
                stroke="#fbbf24"
                strokeWidth="10"
                fill="none"
                strokeDasharray={circleCircumference}
                strokeDashoffset={circleOffset}
                strokeLinecap="round"
                transform="rotate(-90 56 56)"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-black leading-none">{snapshot.lifeScore.score}</span>
              <span className="text-[11px] font-bold text-amber-200 mt-0.5">out of 100</span>
            </div>
          </div>

          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
              My Life Score • {snapshot.range.label}
            </div>
            <div className="text-sm font-extrabold">
              {snapshot.lifeScore.configuredCount === 0
                ? 'Start adding items to calculate score'
                : deltaLife !== null
                ? `${deltaLife >= 0 ? '↑ +' : '↓ '}${deltaLife} pts vs previous period`
                : `${snapshot.lifeScore.configuredCount}/6 life areas tracked`}
            </div>
            <button
              type="button"
              onClick={() => setShowCalcDetails((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-200 hover:text-white cursor-pointer pt-1"
            >
              <span>{showCalcDetails ? 'Hide calculation details' : 'View calculation details'}</span>
              {showCalcDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              Weighted Life Score Breakdown (Activity-Based)
            </h3>
            <span className="text-[11px] font-bold text-slate-500">
              Active weight: {snapshot.lifeScore.activeWeightSum}%
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {snapshot.lifeScore.areas.map((a) => (
              <div
                key={a.key}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                  <span className="text-slate-900 truncate">
                    {a.label} ({a.baseWeight}%)
                  </span>
                  <span className={a.configured ? 'text-teal-700' : 'text-slate-500'}>
                    {a.configured ? `${a.pct}%` : 'Not Set Up'}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      a.configured ? 'bg-teal-600' : 'bg-slate-300'
                    }`}
                    style={{ width: `${a.configured ? a.pct : 0}%` }}
                  />
                </div>
                {showCalcDetails && (
                  <div className="text-[10px] text-slate-600 flex justify-between">
                    <span>{a.detail}</span>
                    {a.configured && <span>Normalized weight: {a.effectiveWeight}%</span>}
                  </div>
                )}
              </div>
            ))}
          </div>

          <p className="text-[11px] text-slate-600 bg-teal-50/70 border border-teal-100 rounded-xl px-3 py-2">
            Formula: Sum(Area Score × Weight) ÷ Active Weight Sum ({snapshot.lifeScore.activeWeightSum}%).
            Areas marked <strong>Not Set Up</strong> do not penalize your score until you start tracking them.
          </p>
        </div>
      </div>
      )}

      {/* INSIDE 2: WHEEL OF LIFE */}
      {activeView === 'wheel' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-teal-700" />
                <span>Wheel of Life ({currentMonthKey})</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                1–10 monthly self-assessment • Kept separate from Activity Life Score
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-900 text-xs font-extrabold shrink-0">
              Avg {wheelAvg}/10
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <svg width="240" height="240" viewBox="0 0 260 260" className="shrink-0">
              <g>
                {[2, 4, 6, 8, 10].map((lvl) => (
                  <circle
                    key={lvl}
                    cx="130"
                    cy="130"
                    r={(lvl / 10) * 86}
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="1"
                  />
                ))}
                {WHEEL_AREAS.map((_, idx) => {
                  const angle = (Math.PI * 2 * idx) / 8 - Math.PI / 2;
                  return (
                    <line
                      key={idx}
                      x1="130"
                      y1="130"
                      x2={(130 + Math.cos(angle) * 86).toFixed(1)}
                      y2={(130 + Math.sin(angle) * 86).toFixed(1)}
                      stroke="#cbd5e1"
                      strokeWidth="1"
                    />
                  );
                })}
                {prevWheelScores && (
                  <polygon
                    points={radarPolygonPoints(
                      WHEEL_AREAS.map((a) => prevWheelScores[a.key] ?? 5),
                      130,
                      130,
                      86
                    )}
                    fill="rgba(245, 158, 11, 0.14)"
                    stroke="#d97706"
                    strokeWidth="2"
                    strokeDasharray="4,3"
                  />
                )}
                <polygon
                  points={radarPolygonPoints(
                    WHEEL_AREAS.map((a) => activeWheelScores[a.key] ?? 5),
                    130,
                    130,
                    86
                  )}
                  fill="rgba(13, 148, 136, 0.24)"
                  stroke="#0f766e"
                  strokeWidth="2.5"
                />
                {WHEEL_AREAS.map((a, idx) => {
                  const angle = (Math.PI * 2 * idx) / 8 - Math.PI / 2;
                  const lx = 130 + Math.cos(angle) * 105;
                  const ly = 130 + Math.sin(angle) * 102;
                  const shortName = a.label.split(' ')[0];
                  return (
                    <text
                      key={a.key}
                      x={lx.toFixed(1)}
                      y={(ly + 3).toFixed(1)}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="800"
                      fill="#0f172a"
                    >
                      {shortName}
                    </text>
                  );
                })}
              </g>
            </svg>

            <div className="w-full space-y-1.5 flex-1">
              {WHEEL_AREAS.map((a) => {
                const cur = activeWheelScores[a.key] ?? 5;
                const prv = prevWheelScores?.[a.key];
                return (
                  <div key={a.key} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-800 truncate">{a.label}</span>
                      <span className="shrink-0">
                        {prv !== undefined && (
                          <span className="text-amber-700 mr-1.5">Prev: {prv}</span>
                        )}
                        <strong className="text-teal-800">{cur}/10</strong>
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={cur}
                      onChange={(e) =>
                        setWheelDraft({
                          ...activeWheelScores,
                          [a.key]: Number(e.target.value),
                        })
                      }
                      aria-label={a.label}
                      className="w-full accent-teal-700 h-1.5 cursor-pointer"
                    />
                  </div>
                );
              })}
              <button
                type="button"
                disabled={savingWheel}
                onClick={handleSaveWheel}
                className="w-full mt-2 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer"
              >
                {savingWheel ? 'Saving Assessment...' : `Save ${currentMonthKey} Assessment`}
              </button>
            </div>
          </div>
        </div>
      )}

        {/* INSIDE 3: GROWTH COMPARISON + NEXT ACTIONS */}
        {activeView === 'comparison' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* SECTION 7: GROWTH COMPARISON */}
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-teal-700" />
                <span>Growth Comparison</span>
              </h3>
              <span className="text-[11px] font-bold text-slate-500">Period-over-Period</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {snapshot.comparisons.map((c) => (
                <div
                  key={c.key}
                  className={`rounded-2xl border p-3 space-y-1 ${
                    c.status === 'improved'
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : c.status === 'attention'
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold">
                    <span className="text-slate-700 truncate">{c.label}</span>
                    {c.status === 'improved' ? (
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    ) : c.status === 'attention' ? (
                      <TrendingDown className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    ) : null}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-black text-slate-900">{c.currentScore}/100</span>
                    <span
                      className={`text-[11px] font-extrabold ${
                        c.status === 'improved'
                          ? 'text-emerald-700'
                          : c.status === 'attention'
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {c.status === 'insufficient'
                        ? 'Baseline'
                        : `${c.delta >= 0 ? '+' : ''}${c.delta} pts`}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-600 truncate">{c.detail}</div>
                </div>
              ))}
            </div>
          </div>

          {/* SECTION 10: NEXT GROWTH ACTIONS */}
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-2.5 shadow-2xs">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-rose-600" />
              <span>Next Growth Actions</span>
            </h3>
            {snapshot.nextActions.length === 0 ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-900">
                Everything is on track! Keep up your steady daily rhythm.
              </div>
            ) : (
              <div className="space-y-2">
                {snapshot.nextActions.slice(0, 5).map((na) => (
                  <div
                    key={na.id}
                    className={`rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-2 ${
                      na.severity === 'high'
                        ? 'bg-rose-50/70 border-rose-200'
                        : 'bg-amber-50/70 border-amber-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">{na.title}</div>
                      <div className="text-[10px] text-slate-600 truncate">{na.detail}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab(na.targetTab)}
                      className="px-2.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-extrabold shrink-0 cursor-pointer inline-flex items-center gap-1"
                    >
                      <span>{na.ctaLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        )}

      {/* INSIDE 4: MILESTONE BADGES & ACHIEVEMENTS TIMELINE */}
      {activeView === 'achievements' && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* MILESTONES */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-600" />
              <span>My Milestones</span>
            </h3>
            <span className="text-xs font-extrabold text-teal-800">
              {snapshot.milestones.filter((m) => m.unlocked).length}/{snapshot.milestones.length} Earned
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {snapshot.milestones.map((m) => (
              <div
                key={m.id}
                className={`rounded-2xl border p-3 flex items-center justify-between gap-2 ${
                  m.unlocked
                    ? 'bg-gradient-to-r from-[#ECFDF5] to-[#FEF3C7]/70 border-emerald-300'
                    : 'bg-slate-50 border-slate-200 opacity-80'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl shrink-0">{m.emoji}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate">{m.title}</div>
                    <div className="text-[10px] text-slate-600 truncate">{m.subtitle}</div>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                    m.unlocked
                      ? 'bg-emerald-700 text-white'
                      : 'bg-white border border-slate-300 text-slate-600'
                  }`}
                >
                  {m.unlocked ? 'Unlocked ✓' : m.progressText}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* ACHIEVEMENTS TIMELINE */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-600" />
              <span>My Achievements ({snapshot.achievements.length})</span>
            </h3>
            <div className="flex items-center gap-1.5">
              {(['all', 'custom', 'auto'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setAchFilter(f)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                    achFilter === f ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {f === 'all' ? 'All' : f === 'custom' ? 'Added' : 'Auto'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => openAchCreator()}
                className="px-2.5 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer"
              >
                + Add
              </button>
            </div>
          </div>

          {visibleAchievements.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
              No achievements yet. Complete goals/habits or tap <strong>+ Add</strong> to log one!
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {visibleAchievements.map((ach: GrowthAchievementItem) => (
                <div
                  key={ach.id}
                  className={`rounded-2xl border p-3.5 space-y-1.5 ${
                    ach.pinned
                      ? 'bg-[#FFFBEB] border-amber-300'
                      : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {ach.pinned && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-extrabold">
                            Pinned
                          </span>
                        )}
                        {ach.favourite && (
                          <span className="text-amber-500 text-xs">★</span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-700">
                          {ach.category}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {ach.date} {ach.time ? `• ${ach.time}` : ''}
                        </span>
                      </div>
                      <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 mt-1">
                        {ach.title}
                      </h4>
                    </div>

                    {ach.rawCustomItem && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openAchCreator(ach.rawCustomItem)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-white cursor-pointer"
                          title="Edit Achievement"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(ach.rawCustomItem!.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-white cursor-pointer"
                          title="Delete Achievement"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {ach.description && <p className="text-xs text-slate-700">{ach.description}</p>}
                  {ach.experience && (
                    <p className="text-[11px] text-teal-900">
                      <strong>Experience:</strong> {ach.experience}
                    </p>
                  )}
                  {ach.lessonsLearned && (
                    <p className="text-[11px] text-purple-900">
                      <strong>Lesson Learned:</strong> {ach.lessonsLearned}
                    </p>
                  )}
                  {ach.images && ach.images.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {ach.images.map((imgUrl, idx) => (
                        <a
                          key={idx}
                          href={imgUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="block w-16 h-16 rounded-xl overflow-hidden border border-slate-300"
                        >
                          <img src={imgUrl} alt={ach.title} className="w-full h-full object-cover" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      )}

      {/* INSIDE 5: DEDICATED DETAIL VIEW FOR ANY OF THE 8 GROWTH AREAS (A–H) */}
      {isAreaSubView && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-black text-slate-900">
                {growthCards.find((g) => g.key === activeView)?.title}
              </h3>
              <p className="text-xs text-slate-500">
                {growthCards.find((g) => g.key === activeView)?.line1} •{' '}
                {growthCards.find((g) => g.key === activeView)?.line2}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const target =
                  activeView === 'tasks'
                    ? 'tasks'
                    : activeView === 'habits' || activeView === 'journal'
                    ? 'journal'
                    : activeView === 'vision'
                    ? 'vision_plan'
                    : activeView === 'words' || activeView === 'diamond'
                    ? 'words_diamond'
                    : activeView === 'sadhana'
                    ? 'clock'
                    : 'accounts';
                onNavigateTab(target);
              }}
              className="px-4 py-2 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer"
            >
              Open Full Module →
            </button>
          </div>

          {activeView === 'habits' && (
            <div className="space-y-2.5 text-xs">
              <div className="font-extrabold text-slate-900">Individual Habit Progress</div>
              {snapshot.habits.individual.length === 0 ? (
                <p className="text-slate-500">No habits configured yet.</p>
              ) : (
                snapshot.habits.individual.map((h) => (
                  <div key={h.id} className="p-3 rounded-2xl border border-slate-200 space-y-1.5">
                    <div className="flex justify-between font-bold">
                      <span>{h.title}</span>
                      <span>{h.pct}% ({h.streak}d streak)</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-lime-600" style={{ width: `${h.pct}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeView === 'vision' && (
            <div className="space-y-2.5 text-xs">
              <div className="font-extrabold text-slate-900">Individual Goal Completion</div>
              {snapshot.visionPlansGoals.individualGoals.length === 0 ? (
                <p className="text-slate-500">No goals created yet.</p>
              ) : (
                snapshot.visionPlansGoals.individualGoals.map((g) => (
                  <div key={g.id} className="p-3 rounded-2xl border border-slate-200 flex justify-between items-center">
                    <span className="font-bold">{g.title}</span>
                    <span className={`px-2.5 py-0.5 rounded-full font-extrabold ${g.done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {g.done ? '100% Done' : `${g.pct}%`}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeView !== 'habits' && activeView !== 'vision' && (
            <div className="space-y-2 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 font-semibold text-slate-700 space-y-1">
                <div>{growthCards.find((g) => g.key === activeView)?.line1}</div>
                <div>{growthCards.find((g) => g.key === activeView)?.line2}</div>
              </div>
              {activeView === 'finance' && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                  <div>Assets: <strong>{currency}{snapshot.finance.assets.toLocaleString()}</strong></div>
                  <div>Liabilities: <strong>{currency}{snapshot.finance.liabilities.toLocaleString()}</strong></div>
                  <div>Previous Period Savings: <strong>{currency}{snapshot.finance.prevSavings.toLocaleString()}</strong></div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ADD / EDIT ACHIEVEMENT MODAL */}
      {achModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#0f766e] to-[#065f46] text-white flex items-center justify-between shrink-0">
              <h3 className="text-base font-extrabold !text-white">
                {editingAch ? 'Edit Achievement' : 'Add New Achievement'}
              </h3>
              <button
                type="button"
                onClick={() => setAchModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAchievement} className="p-5 overflow-y-auto space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Achievement Title *</label>
                <input
                  type="text"
                  required
                  value={achTitle}
                  onChange={(e) => setAchTitle(e.target.value)}
                  placeholder="e.g., Completed 21-Day Sadhana"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <input
                    type="text"
                    value={achCategory}
                    onChange={(e) => setAchCategory(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={achDate}
                    onChange={(e) => setAchDate(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Time</label>
                  <input
                    type="time"
                    value={achTime}
                    onChange={(e) => setAchTime(e.target.value)}
                    className="w-full px-2 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={achDesc}
                  onChange={(e) => setAchDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Personal Experience</label>
                <textarea
                  rows={2}
                  value={achExperience}
                  onChange={(e) => setAchExperience(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Lessons Learned</label>
                <textarea
                  rows={2}
                  value={achLessons}
                  onChange={(e) => setAchLessons(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-bold cursor-pointer">
                  <input
                    ref={imgRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAchImageUpload}
                    className="sr-only"
                  />
                  {uploadingImg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5 text-teal-700" />}
                  <span>{uploadingImg ? 'Uploading...' : 'Add Certificate / Image'}</span>
                </label>

                <button
                  type="button"
                  onClick={() => setAchPinned((v) => !v)}
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border font-bold cursor-pointer ${
                    achPinned ? 'bg-amber-100 border-amber-300 text-amber-900' : 'bg-white border-slate-300'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>Pin</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAchFavourite((v) => !v)}
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border font-bold cursor-pointer ${
                    achFavourite ? 'bg-rose-100 border-rose-300 text-rose-900' : 'bg-white border-slate-300'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>Favourite</span>
                </button>
              </div>

              {achImages.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {achImages.map((u, idx) => (
                    <div key={idx} className="relative w-14 h-14 rounded-xl overflow-hidden border border-slate-300">
                      <img src={u} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setAchImages((p) => p.filter((_, j) => j !== idx))}
                        className="absolute top-0.5 right-0.5 bg-slate-900/80 text-white rounded-full p-0.5 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAchModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAch || uploadingImg}
                  className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold cursor-pointer inline-flex items-center gap-1"
                >
                  {savingAch ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Save Achievement</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECTION 9: GROWTH REPORT PDF MODAL */}
      <GrowthReportModal
        open={reportOpen}
        userName={userName}
        currency={currency}
        snapshot={snapshot}
        wheelScores={activeWheelScores}
        prevWheelScores={prevWheelScores}
        onClose={() => setReportOpen(false)}
        onShowToast={onShowToast}
      />
    </div>
  );
}
