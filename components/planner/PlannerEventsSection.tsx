'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Cake,
  Calendar,
  CalendarDays,
  CheckSquare,
  Clock,
  Edit3,
  Eye,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { compressPlannerImage } from '@/lib/plannerImageCompress';
import EventA4ToolsModal from './EventA4ToolsModal';
import { usePlannerLang } from './plannerTranslations';
import type {
  PlannerCategory,
  PlannerCategorySection,
  PlannerEventSubtype,
  PlannerItem,
  PlannerItemType,
  PlannerRepeatType,
  PlannerTask,
} from './types';

interface Props {
  token: string;
  items: PlannerItem[];
  categories: PlannerCategory[];
  tasks: PlannerTask[];
  prefillDate?: string;
  autoOpenKey?: number;
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
  }) => Promise<PlannerItem | null>;
  onDeleteItem: (id: string) => Promise<void>;
  onSaveTask: (
    payload: Partial<PlannerTask> & { title: string; dueDate: string; dueTime: string }
  ) => Promise<PlannerTask | null>;
  onOpenCategoryManager?: (section: PlannerCategorySection) => void;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const SUBTYPE_META: Record<
  PlannerEventSubtype,
  { label: string; badge: string; icon: React.ComponentType<{ className?: string }> }
> = {
  meeting: { label: 'Meeting', badge: 'bg-emerald-600 text-white', icon: Briefcase },
  event: { label: 'Event', badge: 'bg-blue-600 text-white', icon: CalendarDays },
  birthday: { label: 'Birthday', badge: 'bg-pink-600 text-white', icon: Cake },
};

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function PlannerEventsSection({
  token,
  items,
  categories,
  tasks,
  prefillDate,
  autoOpenKey = 0,
  onSaveItem,
  onDeleteItem,
  onSaveTask,
  onOpenCategoryManager,
}: Props) {
  const { t } = usePlannerLang();
  const events = useMemo(
    () => items.filter((i) => i.itemType === 'event' && i.data?.subtype !== 'tool_sheet'),
    [items]
  );
  const toolSheets = useMemo(
    () => items.filter((i) => i.itemType === 'event' && i.data?.subtype === 'tool_sheet'),
    [items]
  );
  const eventCategoryChoices = useMemo(
    () => categories.filter((c) => c.section === 'event').map((c) => c.name),
    [categories]
  );

  // Dashboard & Filters
  const [eventHubOpen, setEventHubOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSubtype, setFilterSubtype] = useState<PlannerEventSubtype | 'all' | 'tool_sheet'>('all');
  const [filterMonth, setFilterMonth] = useState<(typeof MONTHS)[number] | 'all'>('all');

  // Event Tools (A4 Table & List Sheet) State
  const [toolModalOpen, setToolModalOpen] = useState(false);
  const [activeToolSheet, setActiveToolSheet] = useState<PlannerItem | null>(null);
  const [toolModalMode, setToolModalMode] = useState<'edit' | 'preview'>('edit');

  const openToolEditor = (sheet?: PlannerItem | null, mode: 'edit' | 'preview' = 'edit') => {
    setActiveToolSheet(sheet || null);
    setToolModalMode(mode);
    setToolModalOpen(true);
  };

  // Modal Form State (faithful to legacy Life Planner EventModal)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [subtype, setSubtype] = useState<PlannerEventSubtype>('event');
  const [evCategory, setEvCategory] = useState('Event');
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(getTodayStr());
  const [startTime, setStartTime] = useState('10:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('');
  const [notes, setNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Inline Todos / Tasks linked to Event
  const [showTodos, setShowTodos] = useState(false);
  const [todoDraftTitle, setTodoDraftTitle] = useState('');
  const [todoDraftDate, setTodoDraftDate] = useState(getTodayStr());
  const [todoDraftTime, setTodoDraftTime] = useState('11:00');
  const [pendingTodos, setPendingTodos] = useState<Array<{ id: string; title: string; date: string; time: string }>>([]);

  // Inline Reminder / Alarm linked to Event
  const [showReminder, setShowReminder] = useState(false);
  const [remDate, setRemDate] = useState(getTodayStr());
  const [remTime, setRemTime] = useState('11:00');
  const [remFreq, setRemFreq] = useState<PlannerRepeatType>('once');
  const [remWhatsapp, setRemWhatsapp] = useState(true);

  const openNewModal = (dateOverride?: string) => {
    const d = dateOverride || prefillDate || getTodayStr();
    setEditingId(null);
    const defaultSubtype: PlannerEventSubtype =
      filterSubtype === 'meeting' || filterSubtype === 'birthday' || filterSubtype === 'event'
        ? filterSubtype
        : 'event';
    setSubtype(defaultSubtype);
    setEvCategory(eventCategoryChoices[0] || SUBTYPE_META[defaultSubtype].label);
    setTitle('');
    setStartDate(d);
    setStartTime('10:00');
    setEndDate('');
    setEndTime('');
    setNotes('');
    setImageUrl('');
    setUploadError('');
    setShowTodos(false);
    setTodoDraftTitle('');
    setTodoDraftDate(d);
    setTodoDraftTime('10:00');
    setPendingTodos([]);
    setShowReminder(false);
    setRemDate(d);
    setRemTime('10:00');
    setRemFreq('once');
    setRemWhatsapp(true);
    setModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenKey > 0) {
      openNewModal(prefillDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenKey]);

  const openEditModal = (evt: PlannerItem) => {
    const st = (evt.data?.subtype as PlannerEventSubtype) || 'event';
    const sd = evt.data?.startDate || getTodayStr();
    setEditingId(evt.id);
    setSubtype(st);
    setEvCategory(evt.category || eventCategoryChoices[0] || SUBTYPE_META[st].label);
    setTitle(evt.title);
    setStartDate(sd);
    setStartTime(evt.data?.startTime || '');
    setEndDate(evt.data?.endDate || '');
    setEndTime(evt.data?.endTime || '');
    setNotes(evt.data?.notes || '');
    setImageUrl(evt.data?.imageUrl || '');
    setUploadError('');
    setShowTodos(false);
    setTodoDraftTitle('');
    setTodoDraftDate(sd);
    setTodoDraftTime(evt.data?.startTime || '10:00');
    setPendingTodos([]);
    setShowReminder(false);
    setRemDate(sd);
    setRemTime(evt.data?.startTime || '10:00');
    setRemFreq('once');
    setRemWhatsapp(true);
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploading(true);
    try {
      const optimized = await compressPlannerImage(file, {
        maxDimension: 1200,
        targetBytes: 220 * 1024,
      });
      const form = new FormData();
      form.append('file', optimized);
      form.append('folder', 'planner-events');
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

  const handleAddPendingTodo = () => {
    const t = todoDraftTitle.trim();
    if (!t) return;
    setPendingTodos((prev) => [
      ...prev,
      {
        id: `etodo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: t,
        date: todoDraftDate || startDate || getTodayStr(),
        time: todoDraftTime || '11:00',
      },
    ]);
    setTodoDraftTitle('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startDate) return;
    setSaving(true);
    try {
      const cleanTitle = title.trim();
      const saved = await onSaveItem({
        id: editingId || undefined,
        itemType: 'event',
        title: cleanTitle,
        category: evCategory.trim() || SUBTYPE_META[subtype].label,
        data: {
          subtype,
          startDate,
          startTime: startTime.trim() || undefined,
          endDate: endDate.trim() || undefined,
          endTime: endTime.trim() || undefined,
          notes: notes.trim(),
          imageUrl: imageUrl.trim() || undefined,
        },
      });

      const defaultCat =
        categories.find((c) => c.name.toLowerCase().includes('event') || c.name.toLowerCase().includes('personal')) ||
        categories[0];
      const eventTag = saved?.id ? `[Event:${saved.id}]` : `[Event:${cleanTitle}]`;

      for (const td of pendingTodos) {
        await onSaveTask({
          categoryId: defaultCat?.id || '',
          title: `${td.title} (${cleanTitle})`,
          notes: `${eventTag} Task linked to event "${cleanTitle}"`,
          priority: 'medium',
          dueDate: td.date,
          dueTime: td.time,
          repeatType: 'once',
          alertMode: 'both',
          ringtone: 'classic_bell',
          preReminderMins: 0,
          whatsappReminder: remWhatsapp,
        });
      }

      if (showReminder) {
        await onSaveTask({
          categoryId: defaultCat?.id || '',
          title: `📅 ${SUBTYPE_META[subtype].label}: ${cleanTitle}`,
          notes: `${eventTag} Event reminder`,
          priority: 'high',
          dueDate: remDate || startDate,
          dueTime: remTime || startTime || '10:00',
          repeatType: remFreq,
          alertMode: 'both',
          ringtone: 'classic_bell',
          preReminderMins: 0,
          whatsappReminder: remWhatsapp,
        });
      }

      setModalOpen(false);
      setEventHubOpen(true);
    } finally {
      setSaving(false);
    }
  };

  const stats = useMemo(() => {
    let meetings = 0;
    let birthdays = 0;
    let generalEvents = 0;
    for (const ev of events) {
      const st = ev.data?.subtype || 'event';
      if (st === 'meeting') meetings += 1;
      else if (st === 'birthday') birthdays += 1;
      else generalEvents += 1;
    }
    return { total: events.length, meetings, birthdays, generalEvents };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...events]
      .sort((a, b) => String(a.data?.startDate || '').localeCompare(String(b.data?.startDate || '')))
      .filter((ev) => {
        if (q && !ev.title.toLowerCase().includes(q)) return false;
        const st = (ev.data?.subtype as PlannerEventSubtype) || 'event';
        if (filterSubtype !== 'all' && st !== filterSubtype) return false;
        if (filterMonth !== 'all') {
          const sd = String(ev.data?.startDate || '');
          const mIdx = Number(sd.slice(5, 7)) - 1;
          if (MONTHS[mIdx] !== filterMonth) return false;
        }
        return true;
      });
  }, [events, searchTerm, filterSubtype, filterMonth]);

  const eventViewTitle =
    filterSubtype === 'tool_sheet'
      ? 'Event Tools — A4 Lists & Tables'
      : filterSubtype === 'meeting'
      ? 'Meetings'
      : filterSubtype === 'birthday'
      ? 'Birthdays'
      : filterSubtype === 'event'
      ? 'General Events'
      : 'All Events';

  return (
    <div className="space-y-4">
      {/* Header with Optional Back Arrow + + Tools + + Add Event Button */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {eventHubOpen && (
            <button
              type="button"
              onClick={() => {
                setEventHubOpen(false);
                setFilterSubtype('all');
              }}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              title="Back to Events Dashboard"
              aria-label="Back to Events Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
              {eventHubOpen ? eventViewTitle : 'Events & Meets'}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 truncate">
              {filterSubtype === 'tool_sheet'
                ? `${toolSheets.length} A4 list${toolSheets.length === 1 ? '' : 's'} & table sheet${toolSheets.length === 1 ? '' : 's'}`
                : eventHubOpen
                ? `${filteredEvents.length} event${filteredEvents.length === 1 ? '' : 's'} shown`
                : 'Tap any card to open & manage events or A4 sheets'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setFilterSubtype('tool_sheet');
              setEventHubOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-extrabold shadow-2xs cursor-pointer"
          >
            <Table2 className="w-3.5 h-3.5 text-indigo-700" />
            <span>{t('ev.addTools')}</span>
          </button>

          <button
            type="button"
            onClick={() => openNewModal()}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('ev.addEvent')}</span>
          </button>
        </div>
      </div>

      {/* 5 Pastel Dashboard Cards (Shown ONLY on Dashboard; click any card to go inside) */}
      {!eventHubOpen && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            {
              key: 'all' as const,
              label: t('ev.allEvents'),
              sub: 'Meetings, events & birthdays',
              count: stats.total,
              icon: CalendarDays,
              cardCls: 'bg-[#F0F9FF] hover:bg-[#E0F2FE]/80 border-[#BAE6FD]',
              iconCls: 'text-sky-700',
              badgeCls: 'bg-sky-100 text-sky-900 border-sky-200',
            },
            {
              key: 'meeting' as const,
              label: t('ev.meetings'),
              sub: 'Appointments & sessions',
              count: stats.meetings,
              icon: Briefcase,
              cardCls: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0]',
              iconCls: 'text-emerald-700',
              badgeCls: 'bg-emerald-100 text-emerald-900 border-emerald-200',
            },
            {
              key: 'birthday' as const,
              label: t('ev.birthdays'),
              sub: 'Special celebrations',
              count: stats.birthdays,
              icon: Cake,
              cardCls: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]/80 border-[#FECDD3]',
              iconCls: 'text-rose-600',
              badgeCls: 'bg-rose-100 text-rose-900 border-rose-200',
            },
            {
              key: 'event' as const,
              label: t('ev.generalEvents'),
              sub: 'Workshops & festivals',
              count: stats.generalEvents,
              icon: Sparkles,
              cardCls: 'bg-[#FEF3C7]/80 hover:bg-[#FDE68A]/70 border-[#FDE68A]',
              iconCls: 'text-amber-600',
              badgeCls: 'bg-amber-100 text-amber-900 border-amber-200',
            },
            {
              key: 'tool_sheet' as const,
              label: t('ev.toolsTitle'),
              sub: 'Name, mobile, email & Excel table',
              count: toolSheets.length,
              icon: Table2,
              cardCls: 'bg-[#EEF2FF] hover:bg-[#E0E7FF]/85 border-[#C7D2FE] col-span-2 lg:col-span-2',
              iconCls: 'text-indigo-700',
              badgeCls: 'bg-indigo-100 text-indigo-900 border-indigo-200',
            },
          ].map((card) => {
            const CIcon = card.icon;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => {
                  setFilterSubtype(card.key);
                  setEventHubOpen(true);
                }}
                className={`rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2.5 ${card.cardCls}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <CIcon className={`w-5 h-5 shrink-0 ${card.iconCls}`} />
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0 ${card.badgeCls}`}>
                    {card.count}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-slate-900 truncate">{card.label}</div>
                  <div className="text-[11px] font-medium text-slate-600 truncate mt-0.5">{card.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* EVENT TOOLS VIEW: Saved A4 Lists & Custom Excel Tables */}
      {eventHubOpen && filterSubtype === 'tool_sheet' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-[#EEF2FF] via-white to-[#F0FDFA] rounded-3xl border border-indigo-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4" /> A4 Report &amp; Table Builder
              </div>
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                Create Name Lists with Mobile, Email, Remark &amp; Custom Columns
              </h3>
              <p className="text-xs text-slate-600">
                Set Heading 1, Heading 2, add rows &amp; columns freely, and download clean A4 PDF or Excel (.csv).
              </p>
            </div>
            <button
              type="button"
              onClick={() => openToolEditor(null, 'edit')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold shadow-xs cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t('ev.createA4')}</span>
            </button>
          </div>

          {toolSheets.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-indigo-300 p-8 text-center space-y-2">
              <Table2 className="w-9 h-9 text-indigo-600 mx-auto" />
              <p className="text-sm font-extrabold text-slate-900">No A4 Event Lists created yet</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click &ldquo;{t('ev.createA4')}&rdquo; above to build a custom table with Heading 1, Heading 2, Name, Mobile, Email, Remark or your own columns.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {toolSheets.map((sheet) => {
                const d = sheet.data || {};
                const cols = Array.isArray(d.columns) ? d.columns : ['Name', 'Mobile', 'Email', 'Remark'];
                const rowsArr = Array.isArray(d.rows) ? d.rows : [];
                const filledCount = rowsArr.filter(
                  (r: any) => Array.isArray(r) && r.some((cell: any) => String(cell || '').trim() !== '')
                ).length;

                return (
                  <div
                    key={sheet.id}
                    className="bg-white rounded-3xl border border-indigo-200 p-4 shadow-2xs flex flex-col justify-between gap-3 hover:border-indigo-400 transition"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-[10px] font-extrabold uppercase">
                            A4 {d.orientation === 'landscape' ? 'Landscape' : 'Portrait'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold capitalize ${
                              d.eventType === 'meeting'
                                ? 'bg-emerald-100 text-emerald-900'
                                : d.eventType === 'birthday'
                                ? 'bg-rose-100 text-rose-900'
                                : 'bg-sky-100 text-sky-900'
                            }`}
                          >
                            {d.eventType || 'event'}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-slate-500">
                          {filledCount} rows • {cols.length} cols
                        </span>
                      </div>
                      <h4 className="text-base font-extrabold text-slate-900 truncate">
                        {d.heading1 || sheet.title}
                      </h4>
                      {d.heading2 && (
                        <p className="text-xs text-slate-600 truncate">{d.heading2}</p>
                      )}
                      <div className="flex flex-wrap gap-1 pt-1">
                        {cols.map((col: string, i: number) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700"
                          >
                            {col}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openToolEditor(sheet, 'preview')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> A4 / PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => openToolEditor(sheet, 'edit')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-extrabold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit Rows
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(sheet.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete A4 List"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Filters & Event List (Shown ONLY After Clicking a Regular Event Dashboard Card) */}
      {eventHubOpen && filterSubtype !== 'tool_sheet' && (
      <>
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search events..."
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
          />
        </div>
        <select
          value={filterSubtype}
          onChange={(e) => setFilterSubtype(e.target.value as any)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold"
        >
          <option value="all">All Types</option>
          <option value="meeting">Meeting</option>
          <option value="event">Event</option>
          <option value="birthday">Birthday</option>
        </select>
        <select
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value as any)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold"
        >
          <option value="all">All Months</option>
          {MONTHS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setSearchTerm('');
            setFilterSubtype('all');
            setFilterMonth('all');
          }}
          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
        >
          Clear Filters
        </button>
      </div>

      {/* Events List */}
      {filteredEvents.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center space-y-2.5">
          <Sparkles className="w-8 h-8 text-teal-600 mx-auto" />
          <p className="text-sm font-bold text-slate-800">No events added yet</p>
          <p className="text-xs text-slate-500">
            Track Meetings, Events &amp; Birthdays with optional cover photos and auto-synced reminders.
          </p>
          <button
            type="button"
            onClick={() => openNewModal()}
            className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
          >
            + Add Your First Event
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEvents.map((ev) => {
            const st = (ev.data?.subtype as PlannerEventSubtype) || 'event';
            const meta = SUBTYPE_META[st] || SUBTYPE_META.event;
            const SubIcon = meta.icon;
            const linkedCount = tasks.filter((t) => (t.notes || '').includes(`[Event:${ev.id}]`)).length;

            return (
              <div
                key={ev.id}
                className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between hover:border-teal-300 transition"
              >
                <div>
                  {ev.data?.imageUrl ? (
                    <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
                      <img src={ev.data.imageUrl} alt={ev.title} className="w-full h-full object-contain" />
                      <span
                        className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                  ) : (
                    <div className="bg-gradient-to-r from-[#0f766e] to-[#065f46] px-4 py-3 flex items-center justify-between text-white">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-100">
                        <SubIcon className="w-4 h-4" />
                        {meta.label}
                      </span>
                      <span className="text-[11px] font-bold bg-white/15 px-2 py-0.5 rounded-full">
                        {ev.data?.startDate}
                        {ev.data?.startTime ? ` • ${ev.data.startTime}` : ''}
                      </span>
                    </div>
                  )}

                  <div className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ev.category && ev.category !== meta.label && (
                        <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
                          {ev.category}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 leading-snug">{ev.title}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                        <Calendar className="w-3.5 h-3.5 text-teal-700" />
                        {ev.data?.startDate}
                        {ev.data?.endDate ? ` → ${ev.data.endDate}` : ''}
                      </span>
                      {ev.data?.startTime && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200">
                          <Clock className="w-3.5 h-3.5 text-amber-700" />
                          {ev.data.startTime}
                          {ev.data?.endTime ? ` – ${ev.data.endTime}` : ''}
                        </span>
                      )}
                      {linkedCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200">
                          <Bell className="w-3 h-3" /> {linkedCount} synced
                        </span>
                      )}
                    </div>
                    {ev.data?.notes && <p className="text-xs text-slate-600 leading-relaxed">{ev.data.notes}</p>}
                  </div>
                </div>

                <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(ev)}
                    className="p-2 rounded-xl text-slate-500 hover:text-teal-700 hover:bg-teal-50 cursor-pointer"
                    title="Edit Event"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(ev.id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Delete Event"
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
      )}

      {/* Event Add / Edit Modal (Classic Life Planner Design) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-start sm:items-center justify-center pt-20 sm:pt-4 px-3 sm:px-4">
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl max-h-[82vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#0f766e] to-[#065f46] text-white flex items-center justify-between">
              <h3 className="text-base font-extrabold">{editingId ? 'Edit Event' : 'Add Event'}</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto">
              {/* Subtype */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Event Type *</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['meeting', 'event', 'birthday'] as PlannerEventSubtype[]).map((st) => {
                    const m = SUBTYPE_META[st];
                    const active = subtype === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setSubtype(st)}
                        className={`py-2 px-3 rounded-xl text-xs font-extrabold border cursor-pointer transition ${
                          active
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-bold text-slate-700">Event Category</label>
                  {onOpenCategoryManager && (
                    <button
                      type="button"
                      onClick={() => onOpenCategoryManager('event')}
                      className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                    >
                      + Add / Edit / Delete
                    </button>
                  )}
                </div>
                <select
                  value={evCategory}
                  onChange={(e) => setEvCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {eventCategoryChoices.length === 0 && <option value={SUBTYPE_META[subtype].label}>{SUBTYPE_META[subtype].label}</option>}
                  {evCategory && !eventCategoryChoices.includes(evCategory) && (
                    <option value={evCategory}>{evCategory}</option>
                  )}
                  {eventCategoryChoices.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Swar Yoga Retreat, Team Meeting, Mom's Birthday"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Time (Start)</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">End Date (Optional)</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">End Time (Optional)</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Venue, agenda, gift ideas..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              {/* Cover Image */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-dashed border-slate-300 flex items-center gap-3">
                {imageUrl ? (
                  <div className="relative aspect-video w-28 rounded-xl overflow-hidden bg-slate-900 shrink-0">
                    <img src={imageUrl} alt="Event" className="w-full h-full object-contain" />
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
                  <div className="text-xs font-bold text-slate-700">Event Photo (Optional)</div>
                  <label
                    className={`px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 ${
                      uploading ? 'opacity-60 cursor-wait' : 'cursor-pointer hover:border-teal-600'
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
                    {uploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <ImagePlus className="w-3 h-3" />}
                    <span>{uploading ? 'Uploading...' : imageUrl ? 'Change Image' : 'Upload Image'}</span>
                  </label>
                  {uploadError && <p className="text-[11px] text-rose-600 font-semibold">{uploadError}</p>}
                </div>
              </div>

              {/* Linked Tasks Toggle (classic EventModal feature) */}
              <div className="rounded-2xl border border-slate-200 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4 text-teal-700" /> Add Linked Tasks ({pendingTodos.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowTodos((v) => !v)}
                    className="text-xs font-bold text-teal-700 cursor-pointer"
                  >
                    {showTodos ? 'Hide' : '+ Add Tasks'}
                  </button>
                </div>

                {showTodos && (
                  <div className="space-y-2 pt-1">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={todoDraftTitle}
                        onChange={(e) => setTodoDraftTitle(e.target.value)}
                        placeholder="Task for this event..."
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddPendingTodo}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={todoDraftDate}
                        onChange={(e) => setTodoDraftDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
                      />
                      <input
                        type="time"
                        value={todoDraftTime}
                        onChange={(e) => setTodoDraftTime(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                    {pendingTodos.map((td) => (
                      <div
                        key={td.id}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 text-xs"
                      >
                        <span className="font-semibold text-slate-800 truncate">
                          {td.title} • {td.date} {td.time}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPendingTodos((prev) => prev.filter((x) => x.id !== td.id))}
                          className="text-rose-600 font-bold ml-2 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Linked Reminder / Alarm Toggle */}
              <div className="rounded-2xl border border-slate-200 p-3 space-y-2.5">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-amber-600" /> Add Auto-Ringing Reminder / WhatsApp
                  </span>
                  <input
                    type="checkbox"
                    checked={showReminder}
                    onChange={(e) => setShowReminder(e.target.checked)}
                    className="w-4 h-4 accent-teal-700"
                  />
                </label>

                {showReminder && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <input
                      type="date"
                      value={remDate}
                      onChange={(e) => setRemDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
                    />
                    <input
                      type="time"
                      value={remTime}
                      onChange={(e) => setRemTime(e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
                    />
                    <select
                      value={remFreq}
                      onChange={(e) => setRemFreq(e.target.value as PlannerRepeatType)}
                      className="px-2 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
                    >
                      <option value="once">Once</option>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingId ? 'Update Event' : 'Save Event'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* EVENT TOOLS: A4 LIST & TABLE MODAL */}
      {toolModalOpen && (
        <EventA4ToolsModal
          initialSheet={activeToolSheet}
          initialMode={toolModalMode}
          events={events}
          onClose={() => setToolModalOpen(false)}
          onSaveItem={onSaveItem}
        />
      )}
    </div>
  );
}
