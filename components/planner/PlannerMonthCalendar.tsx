'use client';

import React, { useMemo, useState } from 'react';
import {
  AlarmClock,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Plus,
  Sparkles,
  Target,
  Trophy,
  X,
} from 'lucide-react';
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
  onTaskAction: (task: PlannerTask, action: 'complete' | 'reopen') => Promise<void>;
  onOpenTaskCreator: (date: string, mode?: PlannerAlertMode) => void;
  onOpenEventCreator: (date: string) => void;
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

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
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
  kind: 'task' | 'event' | 'goal' | 'word' | 'vision';
  title: string;
  subtitle?: string;
  badgeClass: string;
  dotClass: string;
  done?: boolean;
  rawTask?: PlannerTask;
}

export default function PlannerMonthCalendar({
  tasks,
  items,
  categories,
  onTaskAction,
  onOpenTaskCreator,
  onOpenEventCreator,
  onSaveItem,
  onSaveTask,
}: Props) {
  const todayStr = toISODate(new Date());
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Quick Goal or Power Word Modal from clicked Calendar Date
  const [quickKind, setQuickKind] = useState<'goal' | 'word' | null>(null);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('09:00');
  const [quickNotes, setQuickNotes] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  // Build 42-cell month grid
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const gridStart = new Date(year, month, 1 - startWeekday);
    const days: Array<{ iso: string; dayNum: number; isCurrentMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      days.push({
        iso: toISODate(d),
        dayNum: d.getDate(),
        isCurrentMonth: d.getMonth() === month,
      });
    }
    return days;
  }, [year, month]);

  // Index all calendar entries by YYYY-MM-DD
  const entriesByDate = useMemo(() => {
    const map = new Map<string, DayEntry[]>();
    const addEntry = (dateStr: string, entry: DayEntry) => {
      if (!dateStr) return;
      const key = dateStr.slice(0, 10);
      const arr = map.get(key) || [];
      arr.push(entry);
      map.set(key, arr);
    };

    for (const t of tasks) {
      addEntry(t.dueDate, {
        id: `t_${t.id}`,
        kind: 'task',
        title: t.title,
        subtitle: `${t.dueTime || '09:00'}${t.repeatType !== 'once' ? ` • ${t.repeatType}` : ''}`,
        badgeClass: 'bg-teal-100 text-teal-900 border-teal-200',
        dotClass: t.status === 'completed' ? 'bg-slate-400' : 'bg-teal-600',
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
            kind: 'event',
            title: it.title,
            subtitle: `${it.data?.subtype || 'event'}${it.data?.endDate ? ` → ${it.data.endDate}` : ''}`,
            badgeClass: 'bg-blue-100 text-blue-900 border-blue-200',
            dotClass: 'bg-blue-600',
          });
        }
      } else if (it.itemType === 'goal') {
        const gd = String(it.data?.targetDate || it.data?.startDate || '').slice(0, 10);
        if (gd) {
          addEntry(gd, {
            id: `g_${it.id}`,
            kind: 'goal',
            title: it.title,
            subtitle: it.category || 'Goal',
            badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
            dotClass: 'bg-amber-500',
          });
        }
      } else if (it.itemType === 'word') {
        const wd = String(it.data?.dueDate || '').slice(0, 10);
        if (wd) {
          addEntry(wd, {
            id: `w_${it.id}`,
            kind: 'word',
            title: it.title,
            subtitle: it.data?.dueTime || 'Power Word',
            badgeClass: 'bg-rose-100 text-rose-900 border-rose-200',
            dotClass: 'bg-rose-500',
          });
        }
      } else if (it.itemType === 'vision') {
        const vd = String(it.data?.targetDate || '').slice(0, 10);
        if (vd) {
          addEntry(vd, {
            id: `v_${it.id}`,
            kind: 'vision',
            title: it.title,
            subtitle: it.category || 'Vision Target',
            badgeClass: 'bg-purple-100 text-purple-900 border-purple-200',
            dotClass: 'bg-purple-600',
          });
        }
      }
    }

    return map;
  }, [tasks, items]);

  const selectedEntries = entriesByDate.get(selectedDate) || [];

  const handleQuickItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickKind || !quickTitle.trim()) return;
    setQuickSaving(true);
    try {
      const cleanTitle = quickTitle.trim();
      const cat = categories[0];
      if (quickKind === 'goal') {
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
      await onSaveTask({
        categoryId: cat?.id || '',
        title: `${quickKind === 'goal' ? '🏆 Goal' : '🤝 Power Word'}: ${cleanTitle}`,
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
      {/* Month Navigator */}
      <div className="bg-white rounded-3xl border border-slate-200 p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-teal-700" />
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              {MONTH_NAMES[month]} {year}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedDate(toISODate(now));
              }}
              className="px-2.5 py-1.5 rounded-xl bg-teal-50 text-teal-800 text-xs font-bold border border-teal-200 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAY_HEADERS.map((w) => (
            <div key={w} className="text-[11px] font-bold uppercase text-slate-400 py-1">
              {w}
            </div>
          ))}
        </div>

        {/* 6x7 Month Grid */}
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((d) => {
            const list = entriesByDate.get(d.iso) || [];
            const isSelected = selectedDate === d.iso;
            const isToday = todayStr === d.iso;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                className={`min-h-[54px] sm:min-h-[72px] p-1 sm:p-1.5 rounded-xl border text-left flex flex-col justify-between transition cursor-pointer ${
                  isSelected
                    ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                    : isToday
                    ? 'bg-amber-50 border-amber-400 text-slate-900'
                    : d.isCurrentMonth
                    ? 'bg-white border-slate-200 text-slate-900 hover:border-teal-300'
                    : 'bg-slate-50/70 border-slate-100 text-slate-400'
                }`}
              >
                <span className={`text-xs font-extrabold ${isSelected ? 'text-white' : ''}`}>
                  {d.dayNum}
                </span>

                {list.length > 0 && (
                  <div className="flex flex-wrap items-center gap-0.5 mt-1">
                    {list.slice(0, 4).map((item) => (
                      <span
                        key={item.id}
                        className={`w-1.5 h-1.5 rounded-full ${
                          isSelected ? 'bg-amber-300' : item.dotClass
                        }`}
                      />
                    ))}
                    {list.length > 4 && (
                      <span className={`text-[9px] font-bold ${isSelected ? 'text-teal-100' : 'text-slate-500'}`}>
                        +{list.length - 4}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-semibold text-slate-500">
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-teal-600" /> Task/Alarm</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-600" /> Event</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Goal</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" /> Word</span>
          <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-600" /> Vision</span>
        </div>
      </div>

      {/* Selected Date Quick Action Creators (Click any date -> add anything!) */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700">Selected Date</div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              {selectedDate} ({selectedEntries.length} items)
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-500">Tap any symbol to add on {selectedDate}</span>
        </div>

        {/* 6 Symbolic Quick Add Buttons */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          <button
            type="button"
            onClick={() => onOpenTaskCreator(selectedDate, 'both')}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-2xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
          >
            <Plus className="w-4 h-4 mb-1 text-teal-700" />
            <span>+ Task</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setQuickKind('goal');
              setQuickTitle('');
              setQuickNotes('');
            }}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
          >
            <Trophy className="w-4 h-4 mb-1 text-amber-600" />
            <span>+ Goal</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenTaskCreator(selectedDate, 'notification')}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-2xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
          >
            <Bell className="w-4 h-4 mb-1 text-sky-600" />
            <span>+ Reminder</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setQuickKind('word');
              setQuickTitle('');
              setQuickNotes('');
            }}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-2xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
          >
            <BookOpen className="w-4 h-4 mb-1 text-rose-600" />
            <span>+ Word</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenEventCreator(selectedDate)}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-2xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
          >
            <Sparkles className="w-4 h-4 mb-1 text-blue-600" />
            <span>+ Event</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenTaskCreator(selectedDate, 'alarm')}
            className="flex flex-col items-center justify-center py-2.5 px-2 rounded-2xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-900 text-[11px] font-extrabold cursor-pointer active:scale-95 transition"
          >
            <AlarmClock className="w-4 h-4 mb-1 text-purple-600" />
            <span>+ Alarm</span>
          </button>
        </div>

        {/* Selected Day Schedule Items */}
        {selectedEntries.length === 0 ? (
          <div className="p-5 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
            Nothing scheduled for {selectedDate} yet. Use the buttons above to add one!
          </div>
        ) : (
          <div className="space-y-2 pt-1">
            {selectedEntries.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.rawTask ? (
                    <button
                      type="button"
                      onClick={() =>
                        onTaskAction(item.rawTask!, item.done ? 'reopen' : 'complete')
                      }
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                        item.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300'
                      }`}
                    >
                      {item.done && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>
                  ) : (
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dotClass}`} />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-xs sm:text-sm font-bold truncate ${
                        item.done ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {item.title}
                    </div>
                    {item.subtitle && (
                      <div className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {item.subtitle}
                      </div>
                    )}
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase shrink-0 ${item.badgeClass}`}>
                  {item.kind}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Goal / Word Creator Modal */}
      {quickKind && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#0f766e] to-[#065f46] text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                {quickKind === 'goal' ? <Trophy className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
                <span>Add {quickKind === 'goal' ? 'Goal' : 'Power Word'} for {selectedDate}</span>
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
                  {quickKind === 'goal' ? 'Goal Title *' : 'Commitment / Power Word *'}
                </label>
                <input
                  type="text"
                  required
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder={quickKind === 'goal' ? 'e.g., Complete weekly fitness target' : 'e.g., Deliver slides on time'}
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
