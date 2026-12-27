'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ImagePlus,
  Loader2,
  Moon,
  Plus,
  Repeat,
  Sunrise,
  Sunset,
  Trash2,
  X,
} from 'lucide-react';
import { compressPlannerImage } from '@/lib/plannerImageCompress';
import { usePlannerLang } from './plannerTranslations';
import PlannerPhase2Hub, {
  type Phase2HubTab,
  type Phase2NavTarget,
} from './PlannerPhase2Hub';
import type {
  PlannerAccBank,
  PlannerAccHolding,
  PlannerAccTransaction,
} from '@/lib/bunnyPlannerAccountingRepo';
import type {
  PlannerAlertMode,
  PlannerCategory,
  PlannerDaySlot,
  PlannerItem,
  PlannerItemType,
  PlannerTask,
} from './types';

interface Props {
  token: string;
  items: PlannerItem[];
  categories: PlannerCategory[];
  tasks?: PlannerTask[];
  accTransactions?: PlannerAccTransaction[];
  accHoldings?: PlannerAccHolding[];
  accBanks?: PlannerAccBank[];
  compact24hMode?: boolean;
  onBack?: () => void;
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
    silent?: boolean;
  }) => Promise<PlannerItem | null>;
  onDeleteItem: (id: string) => Promise<void>;
  onSaveTask?: (
    payload: Partial<PlannerTask> & { title: string; dueDate: string; dueTime: string }
  ) => Promise<PlannerTask | null>;
  onTaskAction?: (task: PlannerTask, action: 'complete' | 'reopen') => Promise<void>;
  onOpenNewTask?: (date?: string, mode?: PlannerAlertMode) => void;
  onNavigateTab?: (
    tab: Phase2NavTarget,
    opts?: { visionSub?: 'vision' | 'action_plan' | 'goal'; wordsSub?: 'word' | 'diamond_person' }
  ) => void;
}

interface SlotMeta {
  id: PlannerDaySlot;
  label: string;
  shortLabel: string;
  rangeLabel: string;
  defaultStart: string;
  defaultEnd: string;
  icon: React.ComponentType<{ className?: string }>;
  headerGrad: string;
  cardBorder: string;
  badgeBg: string;
  activeCard: string;
  iconChip: string;
}

const DAY_SLOTS: SlotMeta[] = [
  {
    id: 'morning',
    label: 'Morning',
    shortLabel: 'Morning',
    rangeLabel: '4:00 AM – 10:00 AM',
    defaultStart: '05:30',
    defaultEnd: '06:30',
    icon: Sunrise,
    headerGrad: 'from-amber-500 to-orange-500',
    cardBorder: 'border-amber-200',
    badgeBg: 'bg-amber-100 text-amber-900 border-amber-200',
    activeCard: 'bg-amber-50 border-amber-500 ring-2 ring-amber-400/40',
    iconChip: 'bg-amber-500 text-white',
  },
  {
    id: 'working',
    label: 'Working Hours',
    shortLabel: 'Working',
    rangeLabel: '10:00 AM – 5:00 PM',
    defaultStart: '10:00',
    defaultEnd: '12:00',
    icon: Briefcase,
    headerGrad: 'from-[#0f766e] to-[#166235]',
    cardBorder: 'border-teal-200',
    badgeBg: 'bg-teal-100 text-teal-900 border-teal-200',
    activeCard: 'bg-teal-50 border-teal-600 ring-2 ring-teal-500/40',
    iconChip: 'bg-teal-700 text-white',
  },
  {
    id: 'evening',
    label: 'Evening',
    shortLabel: 'Evening',
    rangeLabel: '5:00 PM – 9:00 PM',
    defaultStart: '17:30',
    defaultEnd: '18:30',
    icon: Sunset,
    headerGrad: 'from-rose-500 to-purple-600',
    cardBorder: 'border-purple-200',
    badgeBg: 'bg-purple-100 text-purple-900 border-purple-200',
    activeCard: 'bg-purple-50 border-purple-500 ring-2 ring-purple-400/40',
    iconChip: 'bg-purple-600 text-white',
  },
  {
    id: 'night',
    label: 'Night',
    shortLabel: 'Night',
    rangeLabel: '9:00 PM – 4:00 AM',
    defaultStart: '21:30',
    defaultEnd: '22:30',
    icon: Moon,
    headerGrad: 'from-slate-800 to-indigo-900',
    cardBorder: 'border-indigo-200',
    badgeBg: 'bg-indigo-100 text-indigo-900 border-indigo-200',
    activeCard: 'bg-indigo-50 border-indigo-600 ring-2 ring-indigo-500/40',
    iconChip: 'bg-indigo-700 text-white',
  },
];

function getLocalTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function shiftDateStr(dateStr: string, deltaDays: number): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return getLocalTodayStr();
  const d = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function getCurrentLiveSlot(): PlannerDaySlot {
  const h = new Date().getHours();
  if (h >= 4 && h < 10) return 'morning';
  if (h >= 10 && h < 17) return 'working';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

function formatTime12h(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return hhmm;
  const [hRaw, mRaw] = hhmm.split(':');
  const h = Number(hRaw);
  const m = mRaw || '00';
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${suffix}`;
}

function timeSortWeight(hhmm: string, slot: PlannerDaySlot): number {
  if (!hhmm || !hhmm.includes(':')) return 9999;
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const mins = (Number.isNaN(hRaw) ? 0 : hRaw) * 60 + (Number.isNaN(mRaw) ? 0 : mRaw);
  // In Night (9 PM - 4 AM), 00:00..03:59 comes chronologically AFTER 21:00..23:59
  if (slot === 'night' && hRaw < 4) return mins + 24 * 60;
  return mins;
}

export default function PlannerDayPlanSection({
  token,
  items,
  categories,
  tasks = [],
  accTransactions = [],
  accHoldings = [],
  accBanks = [],
  compact24hMode = false,
  onBack,
  onSaveItem,
  onDeleteItem,
  onSaveTask,
  onTaskAction,
  onOpenNewTask,
  onNavigateTab,
}: Props) {
  const { t } = usePlannerLang();
  const [selectedDate, setSelectedDate] = useState<string>(getLocalTodayStr());
  const [phase2Tab, setPhase2Tab] = useState<Phase2HubTab>('today');
  const [activeSlotFilter, setActiveSlotFilter] = useState<'hub' | 'all' | PlannerDaySlot>('hub');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Add / Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PlannerItem | null>(null);
  const [slot, setSlot] = useState<PlannerDaySlot>(getCurrentLiveSlot());
  const [startTime, setStartTime] = useState('06:00');
  const [endTime, setEndTime] = useState('07:00');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [isDaily, setIsDaily] = useState(false);
  const [syncAlarm, setSyncAlarm] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const liveSlot = getCurrentLiveSlot();

  const dayPlanItems = useMemo(
    () => items.filter((i) => i.itemType === 'day_plan'),
    [items]
  );

  const itemsForDate = useMemo(() => {
    return dayPlanItems.filter((it) => {
      if (it.data?.daily) return true;
      const d = String(it.data?.date || '').slice(0, 10);
      return d === selectedDate;
    });
  }, [dayPlanItems, selectedDate]);

  const isItemDone = (it: PlannerItem): boolean => {
    if (it.data?.daily) {
      return Boolean(it.data?.completedDates?.[selectedDate]);
    }
    return it.data?.status === 'done' || Boolean(it.data?.done);
  };

  const toggleItemDone = async (it: PlannerItem) => {
    const currentlyDone = isItemDone(it);
    const nextDone = !currentlyDone;
    const nextData: Record<string, any> = {
      ...(it.data || {}),
    };
    if (it.data?.daily) {
      const completedDates = { ...(it.data?.completedDates || {}) };
      if (nextDone) completedDates[selectedDate] = true;
      else delete completedDates[selectedDate];
      nextData.completedDates = completedDates;
    } else {
      nextData.done = nextDone;
      nextData.status = nextDone ? 'done' : 'pending';
    }
    await onSaveItem({
      id: it.id,
      itemType: 'day_plan',
      title: it.title,
      category: it.category || 'morning',
      data: nextData,
    });
  };

  const openNewModal = (slotOverride?: PlannerDaySlot) => {
    const targetSlot =
      slotOverride ||
      (activeSlotFilter !== 'hub' && activeSlotFilter !== 'all' ? activeSlotFilter : getCurrentLiveSlot());
    const meta = DAY_SLOTS.find((s) => s.id === targetSlot) || DAY_SLOTS[0];
    setEditingItem(null);
    setSlot(meta.id);
    setStartTime(meta.defaultStart);
    setEndTime(meta.defaultEnd);
    setTitle('');
    setNotes('');
    setIsDaily(false);
    setSyncAlarm(false);
    setImageUrl('');
    setUploadError('');
    setModalOpen(true);
  };

  const openEditModal = (it: PlannerItem) => {
    const itemSlot = ((it.data?.slot || it.category || 'morning') as PlannerDaySlot);
    setEditingItem(it);
    setSlot(DAY_SLOTS.some((s) => s.id === itemSlot) ? itemSlot : 'morning');
    setStartTime(String(it.data?.startTime || '06:00'));
    setEndTime(String(it.data?.endTime || '07:00'));
    setTitle(it.title);
    setNotes(String(it.data?.notes || ''));
    setIsDaily(Boolean(it.data?.daily));
    setSyncAlarm(false);
    setImageUrl(String(it.data?.imageUrl || ''));
    setUploadError('');
    setModalOpen(true);
  };

  const handleSlotPickInModal = (nextSlot: PlannerDaySlot) => {
    setSlot(nextSlot);
    if (!editingItem) {
      const meta = DAY_SLOTS.find((s) => s.id === nextSlot);
      if (meta) {
        setStartTime(meta.defaultStart);
        setEndTime(meta.defaultEnd);
      }
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const optimized = await compressPlannerImage(file, {
        maxDimension: 960,
        targetBytes: 180 * 1024,
      });
      const form = new FormData();
      form.append('file', optimized);
      form.append('folder', 'planner-dayplan');
      const res = await fetch('/api/planner/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: 'include',
        body: form,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.url) {
        setUploadError(json?.error || `Could not upload image (HTTP ${res.status}).`);
        return;
      }
      setImageUrl(json.url);
    } catch {
      setUploadError('Network error while uploading image.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const existingData = editingItem?.data || {};
      const wasDone = editingItem ? isItemDone(editingItem) : false;
      const saved = await onSaveItem({
        id: editingItem?.id,
        itemType: 'day_plan',
        title: title.trim(),
        category: slot,
        data: {
          ...existingData,
          slot,
          date: existingData.date || selectedDate,
          startTime: startTime || '06:00',
          endTime: endTime || '07:00',
          notes: notes.trim(),
          imageUrl: imageUrl.trim() || undefined,
          daily: isDaily,
          done: wasDone,
          status: wasDone ? 'done' : 'pending',
        },
      });

      if (saved && syncAlarm && onSaveTask) {
        const taskCats = categories.filter((c) => !c.section || c.section === 'task');
        const slotLabel = DAY_SLOTS.find((s) => s.id === slot)?.label || 'Day Plan';
        await onSaveTask({
          categoryId: taskCats[0]?.id || '',
          title: `${slotLabel}: ${title.trim()}`,
          notes: notes.trim() || `Day Plan (${formatTime12h(startTime)} – ${formatTime12h(endTime)})`,
          priority: 'medium',
          dueDate: selectedDate,
          dueTime: startTime || '06:00',
          repeatType: isDaily ? 'daily' : 'once',
          alertMode: 'both',
          ringtone: 'classic_bell',
          preReminderMins: 0,
          whatsappReminder: true,
        });
      }

      setModalOpen(false);
      setActiveSlotFilter((prev) => (prev === 'hub' ? slot : prev));
    } finally {
      setSaving(false);
    }
  };

  const slotBuckets = useMemo(() => {
    const map: Record<PlannerDaySlot, PlannerItem[]> = {
      morning: [],
      working: [],
      evening: [],
      night: [],
    };
    for (const it of itemsForDate) {
      const s = ((it.data?.slot || it.category || 'morning') as PlannerDaySlot);
      const validSlot: PlannerDaySlot = DAY_SLOTS.some((d) => d.id === s) ? s : 'morning';
      map[validSlot].push(it);
    }
    for (const s of Object.keys(map) as PlannerDaySlot[]) {
      map[s].sort(
        (a, b) =>
          timeSortWeight(String(a.data?.startTime || ''), s) -
          timeSortWeight(String(b.data?.startTime || ''), s)
      );
    }
    return map;
  }, [itemsForDate]);

  const totals = useMemo(() => {
    let done = 0;
    for (const it of itemsForDate) {
      if (isItemDone(it)) done += 1;
    }
    const total = itemsForDate.length;
    const pending = total - done;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pending, pct };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsForDate, selectedDate]);

  const visibleSlots = useMemo(
    () =>
      activeSlotFilter === 'all' || activeSlotFilter === 'hub'
        ? DAY_SLOTS
        : DAY_SLOTS.filter((s) => s.id === activeSlotFilter),
    [activeSlotFilter]
  );

  const slotPastelMap: Record<PlannerDaySlot, { card: string; badge: string; bar: string }> = {
    morning: {
      card: 'bg-[#FEF3C7]/80 hover:bg-[#FDE68A]/70 border-[#FDE68A]',
      badge: 'bg-amber-100 text-amber-900 border-amber-200',
      bar: 'bg-amber-500',
    },
    working: {
      card: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0]',
      badge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
      bar: 'bg-emerald-600',
    },
    evening: {
      card: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 border-[#E9D5FF]',
      badge: 'bg-purple-100 text-purple-900 border-purple-200',
      bar: 'bg-purple-600',
    },
    night: {
      card: 'bg-[#EEF2FF] hover:bg-[#E0E7FF]/80 border-[#C7D2FE]',
      badge: 'bg-indigo-100 text-indigo-900 border-indigo-200',
      bar: 'bg-indigo-600',
    },
  };

  const activeBlockMeta =
    activeSlotFilter !== 'hub' && activeSlotFilter !== 'all'
      ? DAY_SLOTS.find((d) => d.id === activeSlotFilter)
      : null;

  const itemsForDateSorted = useMemo(() => {
    const toMins = (hhmm: string) => {
      const [h, m] = String(hhmm || '00:00').split(':').map(Number);
      return (Number.isNaN(h) ? 0 : h) * 60 + (Number.isNaN(m) ? 0 : m);
    };
    return [...itemsForDate].sort(
      (a, b) => toMins(String(a.data?.startTime || '')) - toMins(String(b.data?.startTime || ''))
    );
  }, [itemsForDate]);

  return (
    <div className="space-y-3">
      {compact24hMode ? (
        <>
          {/* Compact 24h Day Plan Header */}
          <div className="flex items-center justify-between gap-1.5 flex-nowrap overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-center gap-1.5 shrink-0">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="p-1.5 sm:p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                  title="Back to My Today"
                  aria-label="Back to My Today"
                >
                  <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="text-sm sm:text-lg font-extrabold text-slate-900 whitespace-nowrap">
                  Day Plan (24 Hours)
                </h2>
                <p className="text-[10px] sm:text-xs text-slate-500 whitespace-nowrap">
                  {totals.done} Done • {totals.pending} Pending
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0 flex-nowrap">
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateStr(d, -1))}
                className="p-1.5 sm:p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                aria-label="Previous day"
              >
                <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value || getLocalTodayStr())}
                aria-label="Day plan date"
                className="w-[108px] sm:w-auto px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-[11px] sm:text-xs font-bold cursor-pointer shrink-0"
              />
              <button
                type="button"
                onClick={() => setSelectedDate(getLocalTodayStr())}
                className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-200 text-amber-950 text-[11px] sm:text-xs font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate((d) => shiftDateStr(d, 1))}
                className="p-1.5 sm:p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                aria-label="Next day"
              >
                <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              <button
                type="button"
                onClick={() => openNewModal()}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] sm:text-xs font-extrabold shadow-xs cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.8]" />
                <span>Add Time</span>
              </button>
            </div>
          </div>

          {/* Single Chronological 24-Hour Time & List */}
          {itemsForDateSorted.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-sky-300 p-8 text-center space-y-2">
              <Clock className="w-8 h-8 text-sky-600 mx-auto" />
              <p className="text-sm font-extrabold text-slate-900">No 24-hour schedule items for {selectedDate}</p>
              <p className="text-xs text-slate-500">Tap &ldquo;+ Add Time&rdquo; above to add your daily times.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {itemsForDateSorted.map((item) => {
                const done = isItemDone(item);
                const sTime = String(item.data?.startTime || '');
                const eTime = String(item.data?.endTime || '');
                const img = String(item.data?.imageUrl || '');

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3 sm:p-3.5 flex items-start gap-3 transition ${
                      done ? 'bg-emerald-50/50 border-emerald-200' : 'bg-white border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleItemDone(item)}
                      style={{
                        width: '24px',
                        height: '24px',
                        minWidth: '24px',
                        minHeight: '24px',
                        padding: 0,
                        borderRadius: '6px',
                        border: done ? '2px solid #047857' : '2px solid #94a3b8',
                        backgroundColor: done ? '#059669' : '#ffffff',
                        color: done ? '#ffffff' : '#cbd5e1',
                      }}
                      className="mt-0.5 flex items-center justify-center shrink-0 transition cursor-pointer"
                      aria-label={done ? 'Mark Pending' : 'Mark Done'}
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                    </button>

                    {img && (
                      <button
                        type="button"
                        onClick={() => setPreviewImage(img)}
                        className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0 cursor-pointer"
                      >
                        <img src={img} alt={item.title} className="w-full h-full object-cover" />
                      </button>
                    )}

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {sTime && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-900 border border-sky-200 text-[11px] font-extrabold">
                            <Clock className="w-3 h-3 text-sky-700" />
                            {formatTime12h(sTime)}
                            {eTime ? ` – ${formatTime12h(eTime)}` : ''}
                          </span>
                        )}
                        {item.data?.daily && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
                            <Repeat className="w-2.5 h-2.5" /> Daily
                          </span>
                        )}
                      </div>
                      <h4
                        className={`text-sm font-extrabold break-words ${
                          done ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </h4>
                      {item.data?.notes && (
                        <p className="text-xs text-slate-600 leading-relaxed break-words">
                          {String(item.data.notes)}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-2 rounded-xl text-slate-400 hover:text-teal-700 hover:bg-teal-50 cursor-pointer"
                        title="Edit Day Task"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Day Task"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
      {/* Row 1: Title + Date Switcher + Add Task (Strictly Single Row) */}
      <div className="flex items-center justify-between gap-1.5 flex-nowrap overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center gap-1.5 shrink-0">
          {activeSlotFilter !== 'hub' && (
            <button
              type="button"
              onClick={() => setActiveSlotFilter('hub')}
              className="p-1.5 sm:p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              title="Back to Day Plan Cards"
              aria-label="Back to Day Plan Cards"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          )}
          <div className="min-w-0 flex items-center gap-1.5">
            <h2 className="text-sm sm:text-lg font-extrabold text-slate-900 whitespace-nowrap">
              {activeBlockMeta
                ? activeBlockMeta.label
                : activeSlotFilter === 'all'
                  ? '24h Timeline'
                  : 'Day Plan'}
            </h2>
            <span className="hidden md:inline text-xs font-semibold text-slate-500 whitespace-nowrap">
              •{' '}
              {activeBlockMeta
                ? activeBlockMeta.rangeLabel
                : `${totals.done}/${totals.total} (${totals.pct}%)`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 flex-nowrap">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateStr(d, -1))}
            className="p-1.5 sm:p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value || getLocalTodayStr())}
            aria-label="Day plan date"
            className="w-[108px] sm:w-auto px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-[11px] sm:text-xs font-bold cursor-pointer shrink-0"
          />
          <button
            type="button"
            onClick={() => setSelectedDate(getLocalTodayStr())}
            className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-200 text-amber-950 text-[11px] sm:text-xs font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateStr(d, 1))}
            className="p-1.5 sm:p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            aria-label="Next day"
          >
            <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <button
            type="button"
            onClick={() => openNewModal()}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] sm:text-xs font-extrabold shadow-xs cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.8]" />
            <span className="sm:hidden">Task</span>
            <span className="hidden sm:inline">{t('btn.addTask')}</span>
          </button>
        </div>
      </div>

      {/* HUB VIEW: Row 2 (Phase 2 Tabs) + Row 3 (Year/Month/Today Strip) + Latest Day Blocks */}
      {activeSlotFilter === 'hub' && (
        <div className="space-y-3">
          {/* Phase 2 Switcher Strip: Today Hub | Week | Month | Year */}
          <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(
              [
                { id: 'today', label: '☀️ Today Hub' },
                { id: 'week', label: '📆 Week' },
                { id: 'month', label: '🗓️ Month' },
                { id: 'year', label: '🎯 Year' },
              ] as const
            ).map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => setPhase2Tab(tb.id)}
                className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold border shrink-0 whitespace-nowrap transition cursor-pointer ${phase2Tab === tb.id
                    ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
              >
                {tb.label}
              </button>
            ))}
          </div>

          <PlannerPhase2Hub
            activeTab={phase2Tab}
            selectedDate={selectedDate}
            todayStr={getLocalTodayStr()}
            dayPlanDone={totals.done}
            dayPlanTotal={totals.total}
            items={items}
            tasks={tasks}
            accTransactions={accTransactions}
            accHoldings={accHoldings}
            accBanks={accBanks}
            categories={categories}
            onSaveItem={onSaveItem}
            onTaskAction={onTaskAction}
            onOpenNewTask={onOpenNewTask}
            onNavigateTab={onNavigateTab}
            childrenDayBlocks={
              <div className="space-y-3">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {DAY_SLOTS.map((meta) => {
                    const Icon = meta.icon;
                    const list = slotBuckets[meta.id];
                    const doneCnt = list.filter((it) => isItemDone(it)).length;
                    const slotPct = list.length > 0 ? Math.round((doneCnt / list.length) * 100) : 0;
                    const isLive = selectedDate === getLocalTodayStr() && liveSlot === meta.id;
                    const pal = slotPastelMap[meta.id];

                    return (
                      <button
                        key={meta.id}
                        type="button"
                        onClick={() => setActiveSlotFilter(meta.id)}
                        className={`rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 ${pal.card}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <div
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${meta.iconChip}`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            {isLive && (
                              <span
                                className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 animate-pulse"
                                title="Current active slot"
                              />
                            )}
                          </div>
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0 ${pal.badge}`}>
                            {doneCnt}/{list.length}
                          </span>
                        </div>

                        <div className="space-y-1.5 min-w-0">
                          <div className="text-sm font-extrabold text-slate-900 truncate">{meta.label}</div>
                          <div className="text-[11px] font-medium text-slate-600 truncate">{meta.rangeLabel}</div>
                          <div className="h-1.5 w-full rounded-full bg-white/80 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${pal.bar}`}
                              style={{ width: `${slotPct}%` }}
                            />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveSlotFilter('all')}
                  className="w-full rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-3 flex items-center justify-between text-xs font-extrabold text-slate-800 shadow-2xs cursor-pointer"
                >
                  <span>📋 View Full 24-Hour Timeline ({totals.total} Tasks • {totals.pct}% Done)</span>
                  <span className="text-teal-700">Open →</span>
                </button>
              </div>
            }
          />
        </div>
      )}

      {/* DRILL-DOWN FILTER STRIP + TIMELINE CARDS (Shown Only After Clicking a Card!) */}
      {activeSlotFilter !== 'hub' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200 p-2.5 shadow-2xs">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveSlotFilter('all')}
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold border shrink-0 cursor-pointer ${activeSlotFilter === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
              >
                All ({itemsForDate.length})
              </button>
              {DAY_SLOTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSlotFilter(s.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 cursor-pointer ${activeSlotFilter === s.id
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                >
                  {s.id === 'morning'
                    ? t('day.morning')
                    : s.id === 'working'
                      ? t('day.working')
                      : s.id === 'evening'
                        ? t('day.evening')
                        : t('day.night')}{' '}
                  ({slotBuckets[s.id].length})
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: `Pending (${totals.pending})` },
                  { id: 'done', label: `Done (${totals.done})` },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${statusFilter === st.id
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-600 border-slate-200'
                    }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Time-Block Timeline Cards */}
          <div className="space-y-4">
            {visibleSlots.map((meta) => {
              const SlotIcon = meta.icon;
              const rawList = slotBuckets[meta.id];
              const filteredList = rawList.filter((it) => {
                const done = isItemDone(it);
                if (statusFilter === 'pending') return !done;
                if (statusFilter === 'done') return done;
                return true;
              });
              const doneCount = rawList.filter((it) => isItemDone(it)).length;

              return (
                <section
                  key={meta.id}
                  className={`bg-white rounded-3xl border shadow-xs overflow-hidden ${meta.cardBorder}`}
                >
                  {/* Slot Header */}
                  <div
                    className={`bg-gradient-to-r ${meta.headerGrad} px-4 py-3 text-white flex items-center justify-between gap-2`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                        <SlotIcon className="w-4 h-4 text-white" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                          {meta.label}
                        </h3>
                        <p className="text-[11px] font-semibold text-white/90">{meta.rangeLabel}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-extrabold">
                        {doneCount}/{rawList.length} Done
                      </span>
                      <button
                        type="button"
                        onClick={() => openNewModal(meta.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-[11px] font-extrabold cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[3]" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  {/* Tasks inside Slot */}
                  <div className="p-3 sm:p-4 space-y-2.5">
                    {filteredList.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-center space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          {rawList.length === 0
                            ? `No tasks added for ${meta.label} (${meta.rangeLabel}) yet.`
                            : `No ${statusFilter} tasks in ${meta.label}.`}
                        </p>
                        {rawList.length === 0 && (
                          <button
                            type="button"
                            onClick={() => openNewModal(meta.id)}
                            className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 text-teal-800 text-xs font-bold cursor-pointer"
                          >
                            + Plan {meta.label}
                          </button>
                        )}
                      </div>
                    ) : (
                      filteredList.map((item) => {
                        const done = isItemDone(item);
                        const sTime = String(item.data?.startTime || '');
                        const eTime = String(item.data?.endTime || '');
                        const img = String(item.data?.imageUrl || '');

                        return (
                          <div
                            key={item.id}
                            className={`rounded-2xl border p-3 sm:p-3.5 flex items-start gap-3 transition ${done
                                ? 'bg-emerald-50/50 border-emerald-200'
                                : 'bg-white border-slate-200 hover:border-teal-300'
                              }`}
                          >
                            {/* 24x24 Square Checkbox (Auto-updates Done / Pending) */}
                            <button
                              type="button"
                              onClick={() => toggleItemDone(item)}
                              style={{
                                width: '24px',
                                height: '24px',
                                minWidth: '24px',
                                minHeight: '24px',
                                padding: 0,
                                borderRadius: '6px',
                                border: done ? '2px solid #047857' : '2px solid #94a3b8',
                                backgroundColor: done ? '#059669' : '#ffffff',
                                color: done ? '#ffffff' : '#cbd5e1',
                              }}
                              className="mt-0.5 flex items-center justify-center shrink-0 transition cursor-pointer"
                              aria-label={done ? 'Mark Pending' : 'Mark Done'}
                              title={done ? 'Done (tap to mark Pending)' : 'Pending (tap to mark Done)'}
                            >
                              <Check className="w-4 h-4 stroke-[3]" />
                            </button>

                            {/* Optional Small Image Thumbnail */}
                            {img && (
                              <button
                                type="button"
                                onClick={() => setPreviewImage(img)}
                                className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0 cursor-pointer"
                                title="View image"
                              >
                                <img src={img} alt={item.title} className="w-full h-full object-cover" />
                              </button>
                            )}

                            {/* Details */}
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {sTime && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[11px] font-extrabold">
                                    <Clock className="w-3 h-3 text-teal-700" />
                                    {formatTime12h(sTime)}
                                    {eTime ? ` – ${formatTime12h(eTime)}` : ''}
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${done
                                      ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                                      : 'bg-amber-100 text-amber-900 border-amber-200'
                                    }`}
                                >
                                  {done ? '✓ Done' : '⏳ Pending'}
                                </span>
                                {item.data?.daily && (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
                                    <Repeat className="w-2.5 h-2.5" /> Daily
                                  </span>
                                )}
                              </div>

                              <h4
                                className={`text-sm sm:text-base font-extrabold break-words ${done ? 'line-through text-slate-400' : 'text-slate-900'
                                  }`}
                              >
                                {item.title}
                              </h4>

                              {item.data?.notes && (
                                <p className="text-xs text-slate-600 leading-relaxed break-words">
                                  {String(item.data.notes)}
                                </p>
                              )}
                            </div>

                            {/* Edit & Delete Buttons */}
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                className="p-2 rounded-xl text-slate-400 hover:text-teal-700 hover:bg-teal-50 cursor-pointer"
                                title="Edit Day Task"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteItem(item.id)}
                                className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                title="Delete Day Task"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
        </>
      )}

      {/* Add / Edit Day Plan Task Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#0f766e] to-[#166235] text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-extrabold">
                  {editingItem ? 'Edit Day Plan Task' : 'Add Day Plan Task'}
                </h3>
                <p className="text-[11px] text-teal-100 flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> {selectedDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto">
              {/* Select Time Block (4 Icons) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Select Day Time Block *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DAY_SLOTS.map((m) => {
                    const Icon = m.icon;
                    const active = slot === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSlotPickInModal(m.id)}
                        className={`p-2 rounded-xl border text-left transition cursor-pointer flex flex-col gap-1 ${active
                            ? m.activeCard
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                          }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className={`w-6 h-6 rounded-lg flex items-center justify-center ${m.iconChip}`}>
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-[11px] font-extrabold text-slate-900 truncate">
                            {m.shortLabel}
                          </span>
                        </div>
                        <span className="text-[9px] font-semibold text-slate-500">
                          {m.rangeLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Start Time & End Time */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Start Time * ({formatTime12h(startTime)})
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    End Time * ({formatTime12h(endTime)})
                  </label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
                  />
                </div>
              </div>

              {/* Task Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Task / Activity Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Morning Pranayama, Client Calls, Family Dinner..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Details / Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Steps, place, preparation..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              {/* Optional Small Image */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-dashed border-slate-300 flex items-center gap-3">
                {imageUrl ? (
                  <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-white border border-slate-200 shrink-0">
                    <img src={imageUrl} alt="Day task" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="absolute top-1 right-1 p-0.5 rounded-full bg-slate-900/80 text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                    <ImagePlus className="w-5 h-5" />
                  </div>
                )}

                <div className="flex-1 space-y-1">
                  <div className="text-xs font-bold text-slate-700">Small Image (Optional)</div>
                  <label
                    className={`px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 ${uploading ? 'opacity-60 cursor-wait' : 'cursor-pointer hover:border-teal-600'
                      }`}
                  >
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      disabled={uploading}
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                    {uploading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3 h-3" />
                    )}
                    <span>{uploading ? 'Uploading...' : imageUrl ? 'Change Image' : 'Add Image'}</span>
                  </label>
                  {uploadError && <p className="text-[11px] text-rose-600 font-semibold">{uploadError}</p>}
                </div>
              </div>

              {/* Repeat Daily & Optional Alarm Sync */}
              <div className="space-y-2">
                <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-teal-50 border border-teal-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDaily}
                    onChange={(e) => setIsDaily(e.target.checked)}
                    className="w-4 h-4 accent-teal-700"
                  />
                  <span className="text-xs font-bold text-teal-950">
                    Repeat every day as my Daily Routine
                  </span>
                </label>

                {!editingItem && onSaveTask && (
                  <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncAlarm}
                      onChange={(e) => setSyncAlarm(e.target.checked)}
                      className="w-4 h-4 accent-amber-600"
                    />
                    <span className="text-xs font-bold text-amber-950">
                      Also set Auto-Ringing Alarm &amp; WhatsApp reminder at {formatTime12h(startTime)}
                    </span>
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !title.trim()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingItem ? 'Update Day Task' : 'Save Day Task'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox for Viewing Small Attached Image */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-[75] bg-slate-950/85 flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-md w-full bg-white rounded-2xl p-2 shadow-2xl">
            <img src={previewImage} alt="Preview" className="w-full max-h-[75vh] object-contain rounded-xl" />
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-slate-900/80 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
