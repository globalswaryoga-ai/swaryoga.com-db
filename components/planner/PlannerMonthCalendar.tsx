'use client';

import React, { useMemo, useState } from 'react';
import {
  AlarmClock,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  IndianRupee,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Sprout,
  Target,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import type {
  PlannerAccHolding,
  PlannerAccTransaction,
} from '@/lib/bunnyPlannerAccountingRepo';
import { computeUpcomingBillDues } from '@/lib/plannerBillSchedule';
import type {
  PlannerAlertMode,
  PlannerCategory,
  PlannerItem,
  PlannerItemType,
  PlannerTask,
} from './types';

interface Props {
  tasks: PlannerTask[];
  items: PlannerItem[];
  categories: PlannerCategory[];
  accTransactions?: PlannerAccTransaction[];
  accHoldings?: PlannerAccHolding[];
  onTaskAction: (task: PlannerTask, action: 'complete' | 'reopen') => Promise<void>;
  onOpenTaskCreator: (date: string, mode?: PlannerAlertMode) => void;
  onOpenEventCreator: (date: string) => void;
  onOpenExpenseCreator?: (date: string) => void;
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
  }) => Promise<PlannerItem | null>;
  onSaveTask: (
    payload: Partial<PlannerTask> & { title: string; dueDate: string; dueTime: string }
  ) => Promise<PlannerTask | null>;
}

type LayerKey =
  | 'vision'
  | 'action_plan'
  | 'goal'
  | 'task'
  | 'reminder'
  | 'habit'
  | 'bill'
  | 'word'
  | 'event';

interface LayerStyle {
  key: LayerKey;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  cardClass: string;
  chipClass: string;
  dotClass: string;
  accentHex: string;
}

const LAYERS: LayerStyle[] = [
  {
    key: 'vision',
    label: 'Vision',
    subtitle: 'Long-term dreams',
    icon: Target,
    iconBg: 'from-violet-600 to-purple-700',
    cardClass: 'bg-violet-50/70 border-violet-200 hover:border-violet-400',
    chipClass: 'bg-violet-100 text-violet-900 border-violet-200',
    dotClass: 'bg-violet-600',
    accentHex: '#7c3aed',
  },
  {
    key: 'action_plan',
    label: 'Action Plan',
    subtitle: 'Milestones & steps',
    icon: Flag,
    iconBg: 'from-sky-500 to-blue-600',
    cardClass: 'bg-sky-50/70 border-sky-200 hover:border-sky-400',
    chipClass: 'bg-sky-100 text-sky-900 border-sky-200',
    dotClass: 'bg-sky-600',
    accentHex: '#0284c7',
  },
  {
    key: 'goal',
    label: 'Goal',
    subtitle: 'Target milestones',
    icon: Trophy,
    iconBg: 'from-amber-500 to-orange-600',
    cardClass: 'bg-amber-50/70 border-amber-200 hover:border-amber-400',
    chipClass: 'bg-amber-100 text-amber-900 border-amber-200',
    dotClass: 'bg-amber-500',
    accentHex: '#d97706',
  },
  {
    key: 'task',
    label: 'Task & Alarm',
    subtitle: 'Daily action items',
    icon: CheckSquare,
    iconBg: 'from-teal-600 to-emerald-600',
    cardClass: 'bg-teal-50/70 border-teal-200 hover:border-teal-400',
    chipClass: 'bg-teal-100 text-teal-900 border-teal-200',
    dotClass: 'bg-teal-600',
    accentHex: '#0d9488',
  },
  {
    key: 'reminder',
    label: 'Reminder',
    subtitle: 'Alerts & chimes',
    icon: Bell,
    iconBg: 'from-rose-500 to-pink-600',
    cardClass: 'bg-rose-50/70 border-rose-200 hover:border-rose-400',
    chipClass: 'bg-rose-100 text-rose-900 border-rose-200',
    dotClass: 'bg-rose-500',
    accentHex: '#e11d48',
  },
  {
    key: 'habit',
    label: 'Habits',
    subtitle: 'Daily streak log',
    icon: Sprout,
    iconBg: 'from-lime-600 to-emerald-600',
    cardClass: 'bg-lime-50/80 border-lime-200 hover:border-lime-400',
    chipClass: 'bg-lime-100 text-lime-900 border-lime-200',
    dotClass: 'bg-lime-600',
    accentHex: '#65a30d',
  },
  {
    key: 'bill',
    label: 'Bills Due',
    subtitle: '15-day payments',
    icon: IndianRupee,
    iconBg: 'from-orange-500 to-red-600',
    cardClass: 'bg-orange-50/80 border-orange-200 hover:border-orange-400',
    chipClass: 'bg-orange-100 text-orange-900 border-orange-200',
    dotClass: 'bg-orange-500',
    accentHex: '#ea580c',
  },
  {
    key: 'word',
    label: 'Power Word',
    subtitle: 'Commitments',
    icon: BookOpen,
    iconBg: 'from-fuchsia-600 to-pink-600',
    cardClass: 'bg-fuchsia-50/70 border-fuchsia-200 hover:border-fuchsia-400',
    chipClass: 'bg-fuchsia-100 text-fuchsia-900 border-fuchsia-200',
    dotClass: 'bg-fuchsia-600',
    accentHex: '#c026d3',
  },
  {
    key: 'event',
    label: 'Event',
    subtitle: 'Meetings & Birthdays',
    icon: Sparkles,
    iconBg: 'from-indigo-600 to-blue-700',
    cardClass: 'bg-indigo-50/70 border-indigo-200 hover:border-indigo-400',
    chipClass: 'bg-indigo-100 text-indigo-900 border-indigo-200',
    dotClass: 'bg-indigo-600',
    accentHex: '#4f46e5',
  },
];

const LAYER_MAP = new Map<LayerKey, LayerStyle>(LAYERS.map((l) => [l.key, l]));

const WEEKDAYS = [
  { label: 'SUN', cls: 'bg-[#FFF1F2] text-rose-700 border-[#FECDD3]' },
  { label: 'MON', cls: 'bg-[#F0F9FF] text-sky-700 border-[#BAE6FD]' },
  { label: 'TUE', cls: 'bg-[#FFFBEB] text-amber-800 border-[#FDE68A]' },
  { label: 'WED', cls: 'bg-[#ECFDF5] text-emerald-800 border-[#A7F3D0]' },
  { label: 'THU', cls: 'bg-[#EEF2FF] text-indigo-700 border-[#C7D2FE]' },
  { label: 'FRI', cls: 'bg-[#FAF5FF] text-purple-700 border-[#E9D5FF]' },
  { label: 'SAT', cls: 'bg-[#F0FDFA] text-teal-800 border-[#99F6E4]' },
];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

interface DayEntry {
  id: string;
  layer: LayerKey;
  title: string;
  subtitle?: string;
  done?: boolean;
  rawTask?: PlannerTask;
}

export default function PlannerMonthCalendar({
  tasks,
  items,
  categories,
  accTransactions = [],
  accHoldings = [],
  onTaskAction,
  onOpenTaskCreator,
  onOpenEventCreator,
  onOpenExpenseCreator,
  onSaveItem,
  onSaveTask,
}: Props) {
  const todayStr = toISODate(new Date());
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [dateDropdownOpen, setDateDropdownOpen] = useState<boolean>(false);
  const [enabledLayers, setEnabledLayers] = useState<Set<LayerKey>>(
    () =>
      new Set<LayerKey>([
        'vision',
        'action_plan',
        'goal',
        'task',
        'reminder',
        'habit',
        'bill',
        'word',
        'event',
      ])
  );
  const [mobileLayersExpanded, setMobileLayersExpanded] = useState(false);

  // Quick Vision / Action Plan / Goal / Power Word Modal from clicked Calendar Date
  const [quickKind, setQuickKind] = useState<'vision' | 'action_plan' | 'goal' | 'word' | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('09:00');
  const [quickNotes, setQuickNotes] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const currentMonthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const gridStart = new Date(year, month, 1 - startWeekday);
    const days: Array<{ iso: string; dayNum: number; isCurrentMonth: boolean; isWeekend: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const wd = d.getDay();
      days.push({
        iso: toISODate(d),
        dayNum: d.getDate(),
        isCurrentMonth: d.getMonth() === month,
        isWeekend: wd === 0 || wd === 6,
      });
    }
    return days;
  }, [year, month]);

  // Build entries index + per-layer counts for visible month
  const { entriesByDate, layerCounts, monthTotalCount } = useMemo(() => {
    const map = new Map<string, DayEntry[]>();
    const counts: Record<LayerKey, number> = {
      vision: 0,
      action_plan: 0,
      goal: 0,
      task: 0,
      reminder: 0,
      habit: 0,
      bill: 0,
      word: 0,
      event: 0,
    };

    const addEntry = (dateStr: string, entry: DayEntry) => {
      if (!dateStr) return;
      const key = dateStr.slice(0, 10);
      const arr = map.get(key) || [];
      arr.push(entry);
      map.set(key, arr);
      if (key.startsWith(currentMonthPrefix)) {
        counts[entry.layer] += 1;
      }
    };

    for (const t of tasks) {
      const layer: LayerKey = t.alertMode === 'notification' ? 'reminder' : 'task';
      addEntry(t.dueDate, {
        id: `t_${t.id}`,
        layer,
        title: t.title,
        subtitle: `${t.dueTime || '09:00'}${t.repeatType !== 'once' ? ` • ${t.repeatType}` : ''}`,
        done: t.status === 'completed',
        rawTask: t,
      });
    }

    for (const it of items) {
      if (it.itemType === 'event') {
        const sd = String(it.data?.startDate || '').slice(0, 10);
        if (sd) {
          addEntry(sd, {
            id: `e_${it.id}`,
            layer: 'event',
            title: it.title,
            subtitle: `${it.data?.subtype || 'event'}${it.data?.startTime ? ` • ${it.data.startTime}` : ''}${it.data?.endTime ? `–${it.data.endTime}` : ''}${it.data?.endDate ? ` → ${it.data.endDate}` : ''}`,
          });
        }
      } else if (it.itemType === 'action_plan') {
        const msList = Array.isArray(it.data?.milestones) ? it.data.milestones : [];
        if (msList.length > 0) {
          for (const ms of msList) {
            const md = String(ms.endDate || ms.startDate || '').slice(0, 10);
            if (md) {
              addEntry(md, {
                id: `ap_${it.id}_${ms.id}`,
                layer: 'action_plan',
                title: `${ms.title} (${it.title})`,
                subtitle: ms.time ? `Milestone • ${ms.time}` : 'Milestone',
              });
            }
            for (const sub of ms.items || []) {
              if (sub.kind === 'goal' && !sub.linkedGoalId) {
                const sd = String(sub.endDate || sub.startDate || '').slice(0, 10);
                if (sd) {
                  addEntry(sd, {
                    id: `g_${it.id}_${ms.id}_${sub.id}`,
                    layer: 'goal',
                    title: sub.title,
                    subtitle: `${it.title} • ${ms.title}`,
                  });
                }
              }
            }
          }
        } else {
          const ad = String(it.data?.endDate || it.data?.startDate || it.createdAt || '').slice(0, 10);
          if (ad) {
            addEntry(ad, {
              id: `ap_${it.id}`,
              layer: 'action_plan',
              title: it.title,
              subtitle: it.category || 'Action Plan',
            });
          }
        }
      } else if (it.itemType === 'goal') {
        const gd = String(it.data?.targetDate || it.data?.startDate || '').slice(0, 10);
        if (gd) {
          addEntry(gd, {
            id: `g_${it.id}`,
            layer: 'goal',
            title: it.title,
            subtitle: it.category || 'Goal',
          });
        }
      } else if (it.itemType === 'word') {
        const wd = String(it.data?.dueDate || '').slice(0, 10);
        if (wd) {
          addEntry(wd, {
            id: `w_${it.id}`,
            layer: 'word',
            title: it.title,
            subtitle: it.data?.dueTime || 'Power Word',
          });
        }
      } else if (it.itemType === 'vision') {
        const vd = String(it.data?.targetDate || '').slice(0, 10);
        if (vd) {
          addEntry(vd, {
            id: `v_${it.id}`,
            layer: 'vision',
            title: it.title,
            subtitle: it.category || 'Vision Target',
          });
        }
      } else if (it.itemType === 'journal' && it.data?.section === 'habits') {
        const completedMap =
          it.data?.habitCompletedDates && typeof it.data.habitCompletedDates === 'object'
            ? (it.data.habitCompletedDates as Record<string, boolean>)
            : {};
        const doneDates = Object.keys(completedMap).filter((k) => Boolean(completedMap[k]));
        for (const hd of doneDates) {
          addEntry(hd, {
            id: `hab_${it.id}_${hd}`,
            layer: 'habit',
            title: `✓ ${it.title}`,
            subtitle: it.data?.habitType === 'new_habit' ? 'My New Habit • Done' : 'Good Habit • Done',
            done: true,
          });
        }
        if (!completedMap[todayStr]) {
          addEntry(todayStr, {
            id: `hab_due_${it.id}_${todayStr}`,
            layer: 'habit',
            title: it.title,
            subtitle: it.data?.time ? `Habit today • ${it.data.time}` : 'Habit due today',
            done: false,
          });
        }
      }
    }

    // Add 15-day due payment reminders & repeating expenses from Accounts
    const upcomingBills = computeUpcomingBillDues(accTransactions, accHoldings, todayStr, 15);
    for (const bill of upcomingBills) {
      addEntry(bill.dueDate, {
        id: `bill_${bill.key}`,
        layer: 'bill',
        title: `₹${bill.amount.toLocaleString('en-IN')} • ${bill.title}`,
        subtitle:
          bill.daysLeft === 0
            ? `${bill.repeatLabel} • Due Today`
            : `${bill.repeatLabel} • In ${bill.daysLeft}d`,
      });
    }

    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return { entriesByDate: map, layerCounts: counts, monthTotalCount: total };
  }, [tasks, items, accTransactions, accHoldings, todayStr, currentMonthPrefix]);

  const toggleLayer = (key: LayerKey) => {
    setEnabledLayers((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allSelected = enabledLayers.size === LAYERS.length;

  const selectedEntries = useMemo(() => {
    const raw = entriesByDate.get(selectedDate) || [];
    return raw.filter((e) => enabledLayers.has(e.layer));
  }, [entriesByDate, selectedDate, enabledLayers]);

  const calendarWeekRows = useMemo(() => {
    const rows: typeof calendarDays[] = [];
    for (let i = 0; i < calendarDays.length; i += 7) {
      rows.push(calendarDays.slice(i, i + 7));
    }
    return rows;
  }, [calendarDays]);

  const handleDateClick = (iso: string) => {
    setSelectedDate(iso);
    setDateDropdownOpen(true);
  };

  const openQuickModal = (kind: 'vision' | 'action_plan' | 'goal' | 'word') => {
    setDateDropdownOpen(false);
    setQuickKind(kind);
    setQuickTitle('');
    setQuickNotes('');
  };

  const renderQuickActionGrid = () => (
    <div className="grid grid-cols-4 gap-1.5">
      {/* Row 1: Vision, Action, Word, Exp */}
      <button
        type="button"
        onClick={() => openQuickModal('vision')}
        className="flex flex-col items-center justify-center py-2 px-1 rounded-2xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
      >
        <Target className="w-4 h-4 mb-1 text-purple-600" />
        <span className="truncate">+ Vision</span>
      </button>

      <button
        type="button"
        onClick={() => openQuickModal('action_plan')}
        className="flex flex-col items-center justify-center py-2 px-1 rounded-2xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
      >
        <Flag className="w-4 h-4 mb-1 text-blue-600" />
        <span className="truncate">+ Action</span>
      </button>

      <button
        type="button"
        onClick={() => openQuickModal('word')}
        className="flex flex-col items-center justify-center py-2 px-1 rounded-2xl bg-fuchsia-50 hover:bg-fuchsia-100 border border-fuchsia-200 text-fuchsia-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
      >
        <BookOpen className="w-4 h-4 mb-1 text-fuchsia-600" />
        <span className="truncate">+ Word</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setDateDropdownOpen(false);
          onOpenExpenseCreator?.(selectedDate);
        }}
        className="flex flex-col items-center justify-center py-2 px-1 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
      >
        <Wallet className="w-4 h-4 mb-1 text-emerald-700" />
        <span className="truncate">+ Exp</span>
      </button>

      {/* Row 2: Goal, Task, Reminder, Event */}
      <button
        type="button"
        onClick={() => openQuickModal('goal')}
        className="flex flex-col items-center justify-center py-2 px-1 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
      >
        <Trophy className="w-4 h-4 mb-1 text-amber-600" />
        <span className="truncate">+ Goal</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setDateDropdownOpen(false);
          onOpenTaskCreator(selectedDate, 'both');
        }}
        className="flex flex-col items-center justify-center py-2 px-1 rounded-2xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
      >
        <Plus className="w-4 h-4 mb-1 text-teal-700" />
        <span className="truncate">+ Task</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setDateDropdownOpen(false);
          onOpenTaskCreator(selectedDate, 'notification');
        }}
        className="flex flex-col items-center justify-center py-2 px-1 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
      >
        <Bell className="w-4 h-4 mb-1 text-rose-600" />
        <span className="truncate">+ Reminder</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setDateDropdownOpen(false);
          onOpenEventCreator(selectedDate);
        }}
        className="flex flex-col items-center justify-center py-2 px-1 rounded-2xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
      >
        <Sparkles className="w-4 h-4 mb-1 text-indigo-600" />
        <span className="truncate">+ Event</span>
      </button>
    </div>
  );

  const handleQuickItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickKind || !quickTitle.trim()) return;
    setQuickSaving(true);
    try {
      const cleanTitle = quickTitle.trim();
      const cat = categories[0];
      if (quickKind === 'vision') {
        await onSaveItem({
          itemType: 'vision',
          title: cleanTitle,
          category: 'Personal Goals',
          data: {
            startDate: selectedDate,
            targetDate: selectedDate,
            notes: quickNotes.trim(),
          },
        });
      } else if (quickKind === 'action_plan') {
        await onSaveItem({
          itemType: 'action_plan',
          title: cleanTitle,
          category: 'Action Plan',
          data: {
            startDate: selectedDate,
            endDate: selectedDate,
            notes: quickNotes.trim(),
            milestones: [],
          },
        });
      } else if (quickKind === 'goal') {
        await onSaveItem({
          itemType: 'goal',
          title: cleanTitle,
          category: 'Personal Goals',
          data: {
            startDate: selectedDate,
            targetDate: selectedDate,
            notes: quickNotes.trim(),
            done: false,
          },
        });
      } else if (quickKind === 'word') {
        await onSaveItem({
          itemType: 'word',
          title: cleanTitle,
          category: 'Commitment',
          data: {
            dueDate: selectedDate,
            dueTime: quickTime,
            status: 'pending',
            notes: quickNotes.trim(),
            subtasks: [],
          },
        });
      }
      const kindLabel =
        quickKind === 'vision'
          ? 'Vision'
          : quickKind === 'action_plan'
          ? 'Action Plan'
          : quickKind === 'goal'
          ? 'Goal'
          : 'Power Word';
      await onSaveTask({
        categoryId: cat?.id || '',
        title: `${kindLabel}: ${cleanTitle}`,
        notes: quickNotes.trim(),
        priority: 'high',
        dueDate: selectedDate,
        dueTime: quickTime || '09:00',
        repeatType: 'once',
        alertMode: 'both',
        ringtone: 'classic_bell',
        preReminderMins: 0,
        whatsappReminder: true,
      });
      setQuickKind(null);
      setQuickTitle('');
      setQuickNotes('');
    } finally {
      setQuickSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Fresh Life Planner Calendar Banner */}
      <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#0f172a] via-[#0f766e] to-[#059669] px-3.5 py-2.5 sm:p-5 text-white shadow-md flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5 sm:w-6 sm:h-6 text-teal-200" />
          </div>
          <div>
            <div className="hidden sm:block text-[11px] font-bold uppercase tracking-wider text-teal-200">
              Interactive Month Planner
            </div>
            <h2 className="text-base sm:text-2xl font-black tracking-tight text-white">
              {MONTH_NAMES[month]} {year}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-xl bg-white/15 border border-white/20 text-xs font-bold text-teal-50">
            {monthTotalCount} scheduled this month
          </span>
          <button
            type="button"
            onClick={() => setDateDropdownOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.6]" />
            <span>Add</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
              setSelectedDate(toISODate(now));
            }}
            className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow-xs cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month - 1, 1))}
            className="p-1.5 sm:p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewDate(new Date(year, month + 1, 1))}
            className="p-1.5 sm:p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Layout: Left Symbols & Layers (Desktop) / 1-Line Dropdown (Mobile) + Month Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-start">
        {/* Symbols & Layers Panel */}
        <aside className="lg:col-span-4 bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-2.5 sm:p-4 shadow-xs space-y-2.5">
          {/* Desktop heading */}
          <div className="hidden lg:flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700">
              <Layers className="w-4 h-4 text-teal-700" /> Symbols &amp; Layers
            </span>
            <button
              type="button"
              onClick={() => {
                if (allSelected) setEnabledLayers(new Set());
                else setEnabledLayers(new Set(LAYERS.map((l) => l.key)));
              }}
              className="text-xs font-extrabold text-teal-700 hover:text-teal-900 cursor-pointer"
            >
              {allSelected ? 'Clear All' : 'Select All'}
            </button>
          </div>

          {/* Mobile Compact 1-Line Dropdown Bar */}
          <div className="flex lg:hidden items-center gap-2">
            <select
              value={allSelected ? 'all' : enabledLayers.size === 1 ? Array.from(enabledLayers)[0] : 'custom'}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'all') {
                  setEnabledLayers(new Set(LAYERS.map((l) => l.key)));
                } else if (v !== 'custom') {
                  setEnabledLayers(new Set([v as LayerKey]));
                }
              }}
              aria-label="Calendar layers filter"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-800"
            >
              <option value="all">🗂️ All Symbols &amp; Layers ({monthTotalCount})</option>
              {LAYERS.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label} ({layerCounts[l.key]})
                </option>
              ))}
              {!allSelected && enabledLayers.size !== 1 && (
                <option value="custom">Custom ({enabledLayers.size} selected)</option>
              )}
            </select>

            <button
              type="button"
              onClick={() => setMobileLayersExpanded((v) => !v)}
              className="px-3 py-2 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-extrabold shrink-0 cursor-pointer flex items-center gap-1"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{mobileLayersExpanded ? 'Hide' : 'Multi'}</span>
            </button>
          </div>

          {/* Mobile expandable multi-select chips */}
          {mobileLayersExpanded && (
            <div className="flex lg:hidden flex-wrap gap-1.5 pt-1">
              {LAYERS.map((layer) => {
                const Icon = layer.icon;
                const active = enabledLayers.has(layer.key);
                return (
                  <button
                    key={layer.key}
                    type="button"
                    onClick={() => toggleLayer(layer.key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-bold transition cursor-pointer ${
                      active ? layer.chipClass : 'bg-slate-50 text-slate-400 border-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{layer.label}</span>
                    <span className="opacity-75">({layerCounts[layer.key]})</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Desktop Quick-Open Bar right below Symbols & Layers (Mobile uses + Add in header & date tap) */}
          <button
            type="button"
            onClick={() => setDateDropdownOpen(true)}
            className="hidden lg:flex w-full px-3 py-2 rounded-xl border border-teal-200 bg-teal-50/70 hover:bg-teal-50 items-center justify-between gap-2 text-xs font-extrabold text-teal-900 cursor-pointer transition"
          >
            <span className="truncate">🛠️ Quick Add • {selectedDate}</span>
            <span className="px-2 py-0.5 rounded-lg bg-teal-700 text-white text-[10px] font-extrabold shrink-0">
              + Add
            </span>
          </button>

          {/* Floating 2-Row Quick-Add Popup at Header Side (Opens on Date Click or + Add Button) */}
          {dateDropdownOpen && (
            <div
              onClick={() => setDateDropdownOpen(false)}
              className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-start justify-center pt-20 sm:pt-24 px-3 sm:px-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md rounded-3xl bg-white border border-teal-200 shadow-2xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700">
                      Calendar Quick Add
                    </span>
                    <div className="text-sm font-black text-slate-900">
                      Add on {selectedDate}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDateDropdownOpen(false)}
                    className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                    aria-label="Close Quick Add"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {renderQuickActionGrid()}
              </div>
            </div>
          )}

          {/* Desktop 3D Tactile Symbol Cards */}
          <div className="hidden lg:grid grid-cols-1 gap-2">
            {LAYERS.map((layer) => {
              const Icon = layer.icon;
              const active = enabledLayers.has(layer.key);
              return (
                <button
                  key={layer.key}
                  type="button"
                  onClick={() => toggleLayer(layer.key)}
                  className={`w-full flex items-center justify-between gap-2.5 p-2.5 rounded-2xl border transition text-left cursor-pointer ${
                    active
                      ? `${layer.cardClass} shadow-xs`
                      : 'bg-slate-50/70 border-slate-200 opacity-55 hover:opacity-80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full bg-gradient-to-br ${layer.iconBg} text-white flex items-center justify-center shrink-0 shadow-sm`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {layer.label}{' '}
                        <span className="text-slate-500 font-bold">({layerCounts[layer.key]})</span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{layer.subtitle}</div>
                    </div>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      active ? 'bg-slate-900 border-slate-900 text-white' : 'bg-white border-slate-300'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Month Grid */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 p-3 sm:p-4 shadow-xs space-y-2.5">
          {/* Light Pastel Weekday Header Pills */}
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((w) => (
              <div
                key={w.label}
                className={`py-2 rounded-xl border text-center text-[10px] sm:text-xs font-extrabold tracking-wider ${w.cls}`}
              >
                {w.label}
              </div>
            ))}
          </div>

          {/* 6x7 Elevated Tactile Date Cells */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((d) => {
              const list = (entriesByDate.get(d.iso) || []).filter((e) => enabledLayers.has(e.layer));
              const isSelected = selectedDate === d.iso;
              const isToday = todayStr === d.iso;

              return (
                <button
                  key={d.iso}
                  type="button"
                  onClick={() => handleDateClick(d.iso)}
                  className={`min-h-[62px] sm:min-h-[92px] p-1.5 rounded-2xl border text-left flex flex-col justify-between transition cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-br from-[#0f766e] via-[#0d9488] to-[#059669] text-white border-teal-700 shadow-lg ring-2 ring-teal-300/80 scale-[1.02] z-10'
                      : isToday
                      ? 'bg-amber-50 border-amber-400 text-slate-900 shadow-xs'
                      : d.isCurrentMonth
                      ? 'bg-white border-slate-200/90 text-slate-900 hover:border-teal-300 hover:shadow-xs'
                      : 'bg-slate-50/70 border-slate-100 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-extrabold ${
                        isSelected
                          ? 'bg-white text-teal-800 shadow-xs'
                          : isToday
                          ? 'bg-amber-400 text-slate-950'
                          : d.isWeekend && d.isCurrentMonth
                          ? 'text-rose-600'
                          : ''
                      }`}
                    >
                      {d.dayNum}
                    </span>

                    {list.length > 0 && (
                      <span
                        className={`text-[10px] font-extrabold px-1.5 rounded-full ${
                          isSelected ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {list.length}
                      </span>
                    )}
                  </div>

                  {/* Mini title chips on desktop/tablet; symbolic colored dots on narrow mobile */}
                  {list.length > 0 && (
                    <div className="mt-1 space-y-0.5 w-full overflow-hidden">
                      <div className="flex sm:hidden flex-wrap gap-0.5">
                        {list.slice(0, 4).map((entry) => {
                          const meta = LAYER_MAP.get(entry.layer);
                          return (
                            <span
                              key={entry.id}
                              className={`w-1.5 h-1.5 rounded-full ${
                                isSelected ? 'bg-amber-300' : meta?.dotClass || 'bg-teal-600'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <div className="hidden sm:flex flex-col gap-0.5">
                        {list.slice(0, 2).map((entry) => {
                          const meta = LAYER_MAP.get(entry.layer);
                          return (
                            <div
                              key={entry.id}
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold truncate border ${
                                isSelected
                                  ? 'bg-white/20 text-white border-white/25'
                                  : meta?.chipClass || 'bg-slate-100 text-slate-800 border-slate-200'
                              }`}
                            >
                              {entry.title}
                            </div>
                          );
                        })}
                        {list.length > 2 && (
                          <div
                            className={`text-[9px] font-extrabold px-1 ${
                              isSelected ? 'text-teal-100' : 'text-slate-500'
                            }`}
                          >
                            +{list.length - 2} more
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Date Schedule List (kept clean without permanent buttons below calendar) */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-700">
              Selected Day Inspector
            </span>
            <h3 className="text-base sm:text-lg font-black text-slate-900">
              {selectedDate} • {selectedEntries.length} Item{selectedEntries.length === 1 ? '' : 's'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setDateDropdownOpen(true)}
            className="text-[11px] font-extrabold text-teal-700 hover:underline cursor-pointer"
          >
            + Add on {selectedDate}
          </button>
        </div>

        {/* Selected Date Entries */}
        {selectedEntries.length === 0 ? (
          <div className="p-5 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
            No visible items on {selectedDate}. Tap any date or <strong>My Tools</strong> above to add one!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {selectedEntries.map((item) => {
              const meta = LAYER_MAP.get(item.layer) || LAYERS[3];
              const Icon = meta.icon;
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-2xl border ${meta.cardClass}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.rawTask ? (
                      <button
                        type="button"
                        onClick={() => onTaskAction(item.rawTask!, item.done ? 'reopen' : 'complete')}
                        style={{
                          width: '24px',
                          height: '24px',
                          minWidth: '24px',
                          minHeight: '24px',
                          padding: 0,
                          borderRadius: '6px',
                          border: item.done ? '2px solid #059669' : '2px solid #0f766e',
                          backgroundColor: item.done ? '#059669' : '#f0fdfa',
                          color: item.done ? '#ffffff' : 'rgba(15, 118, 110, 0.38)',
                        }}
                        className="flex items-center justify-center shrink-0 cursor-pointer transition"
                        aria-label={item.done ? 'Reopen task' : 'Complete task'}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </button>
                    ) : (
                      <div
                        className={`w-7 h-7 rounded-full bg-gradient-to-br ${meta.iconBg} text-white flex items-center justify-center shrink-0`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div
                        className={`text-xs sm:text-sm font-extrabold truncate ${
                          item.done ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </div>
                      {item.subtitle && (
                        <div className="text-[11px] text-slate-600 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${meta.chipClass}`}>
                    {meta.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Goal / Word Modal */}
      {quickKind && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#0f766e] to-[#065f46] text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                {quickKind === 'vision' ? (
                  <Target className="w-4 h-4" />
                ) : quickKind === 'action_plan' ? (
                  <Flag className="w-4 h-4" />
                ) : quickKind === 'goal' ? (
                  <Trophy className="w-4 h-4" />
                ) : (
                  <BookOpen className="w-4 h-4" />
                )}
                <span>
                  Add{' '}
                  {quickKind === 'vision'
                    ? 'Vision'
                    : quickKind === 'action_plan'
                    ? 'Action Plan'
                    : quickKind === 'goal'
                    ? 'Goal'
                    : 'Power Word'}{' '}
                  for {selectedDate}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setQuickKind(null)}
                className="p-1 rounded-full bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleQuickItemSubmit} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {quickKind === 'vision'
                    ? 'Vision Title *'
                    : quickKind === 'action_plan'
                    ? 'Action Plan Title *'
                    : quickKind === 'goal'
                    ? 'Goal Title *'
                    : 'Commitment / Power Word *'}
                </label>
                <input
                  type="text"
                  required
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder={
                    quickKind === 'vision'
                      ? 'e.g., Health & Peaceful Life'
                      : quickKind === 'action_plan'
                      ? 'e.g., Launch weekly plan'
                      : quickKind === 'goal'
                      ? 'e.g., Complete weekly target'
                      : 'e.g., Deliver notes on time'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="text"
                    readOnly
                    value={selectedDate}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Reminder Time</label>
                  <input
                    type="time"
                    value={quickTime}
                    onChange={(e) => setQuickTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes (Optional)</label>
                <input
                  type="text"
                  value={quickNotes}
                  onChange={(e) => setQuickNotes(e.target.value)}
                  placeholder="Optional details..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setQuickKind(null)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={quickSaving}
                  className="flex-1 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1"
                >
                  {quickSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save &amp; Sync Alarm</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
