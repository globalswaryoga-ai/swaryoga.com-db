'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Gem,
  ImagePlus,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { compressPlannerImage } from '@/lib/plannerImageCompress';
import { formatShortDateLabel } from '@/lib/plannerHorizonSync';
import { usePlannerLang } from './plannerTranslations';
import type {
  PlannerCategory,
  PlannerCategorySection,
  PlannerItem,
  PlannerItemType,
  PlannerPowerWordStatus,
  PlannerSubtask,
  PlannerTask,
} from './types';

interface Props {
  token: string;
  items: PlannerItem[];
  categories: PlannerCategory[];
  tasks: PlannerTask[];
  initialTab?: 'word' | 'diamond_person';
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
  onTaskAction: (task: PlannerTask, action: 'complete' | 'reopen') => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onOpenCategoryManager?: (section: PlannerCategorySection) => void;
}

const STATUS_META: Record<
  PlannerPowerWordStatus,
  { label: string; pill: string; activeBtn: string }
> = {
  pending: {
    label: 'Pending',
    pill: 'bg-amber-100 text-amber-900 border-amber-200',
    activeBtn: 'bg-amber-600 text-white border-amber-600',
  },
  working_progress: {
    label: 'Working Progress',
    pill: 'bg-cyan-100 text-cyan-900 border-cyan-200',
    activeBtn: 'bg-cyan-700 text-white border-cyan-700',
  },
  done: {
    label: 'Done',
    pill: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    activeBtn: 'bg-emerald-700 text-white border-emerald-700',
  },
};

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}`;
}

export default function PowerWordsAndDiamondPeople({
  token,
  items,
  categories,
  tasks,
  initialTab = 'word',
  onSaveItem,
  onDeleteItem,
  onSaveTask,
  onTaskAction,
  onDeleteTask,
  onOpenCategoryManager,
}: Props) {
  const { t } = usePlannerLang();
  const [tab, setTab] = useState<'word' | 'diamond_person'>(initialTab);
  const [wordHubOpen, setWordHubOpen] = useState<boolean>(false);

  const wordCategoryChoices = useMemo(
    () => categories.filter((c) => c.section === 'word').map((c) => c.name),
    [categories]
  );

  const diamondCategoryChoices = useMemo(
    () => categories.filter((c) => c.section === 'diamond').map((c) => c.name),
    [categories]
  );

  useEffect(() => {
    setTab(initialTab);
    setWordHubOpen(false);
    setSelectedDpCat(null);
    setDpCategoryFilter('all');
  }, [initialTab]);

  const powerWords = useMemo(() => items.filter((i) => i.itemType === 'word'), [items]);
  const diamondPeople = useMemo(() => items.filter((i) => i.itemType === 'diamond_person'), [items]);
  const taskMap = useMemo(() => {
    const m = new Map<string, PlannerTask>();
    for (const t of tasks) m.set(t.id, t);
    return m;
  }, [tasks]);

  // ══════════════════════════════════════════════════
  // POWER WORD (COMMITMENTS GIVEN & TO COMPLETE)
  // ══════════════════════════════════════════════════
  const [wordStatusFilter, setWordStatusFilter] = useState<'all' | PlannerPowerWordStatus>('all');
  const [wordFormOpen, setWordFormOpen] = useState<boolean>(false);
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [wTitle, setWTitle] = useState('');
  const [wCategory, setWCategory] = useState('');
  const [wDueDate, setWDueDate] = useState(getTodayStr());
  const [wDueTime, setWDueTime] = useState('18:00');
  const [wStatus, setWStatus] = useState<PlannerPowerWordStatus>('pending');
  const [wNotes, setWNotes] = useState('');
  const [wSyncReminder, setWSyncReminder] = useState(true);
  const [wSubtasks, setWSubtasks] = useState<PlannerSubtask[]>([]);
  const [wNewSubTitle, setWNewSubTitle] = useState('');
  const [wSaving, setWSaving] = useState(false);

  // Inline quick-add subtask state + expand-on-click per Power Word row
  const [inlineSubDrafts, setInlineSubDrafts] = useState<Record<string, string>>({});
  const [expandedWordIds, setExpandedWordIds] = useState<Record<string, boolean>>({});

  const resetWordForm = () => {
    setEditingWordId(null);
    setWTitle('');
    setWCategory(wordCategoryChoices[0] || '');
    setWDueDate(getTodayStr());
    setWDueTime('18:00');
    setWStatus('pending');
    setWNotes('');
    setWSyncReminder(true);
    setWSubtasks([]);
    setWNewSubTitle('');
  };

  const startEditWord = (item: PlannerItem) => {
    setEditingWordId(item.id);
    setWTitle(item.title);
    setWCategory(item.category || '');
    setWDueDate(item.data?.dueDate || getTodayStr());
    setWDueTime(item.data?.dueTime || '18:00');
    setWStatus((item.data?.status as PlannerPowerWordStatus) || 'pending');
    setWNotes(item.data?.notes || item.data?.meaning || '');
    setWSyncReminder(Boolean(item.data?.linkedTaskId));
    setWSubtasks(Array.isArray(item.data?.subtasks) ? item.data.subtasks : []);
    setWNewSubTitle('');
    setWordFormOpen(true);
  };

  const handleAddDraftSubtask = () => {
    if (!wNewSubTitle.trim()) return;
    setWSubtasks((prev) => [
      ...prev,
      { id: newId('pw_sub'), title: wNewSubTitle.trim(), done: false },
    ]);
    setWNewSubTitle('');
  };

  const handleSaveWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wTitle.trim()) return;
    setWSaving(true);
    try {
      const existing = editingWordId ? powerWords.find((w) => w.id === editingWordId) : undefined;
      let linkedTaskId: string | undefined = existing?.data?.linkedTaskId;

      if (wSyncReminder && !linkedTaskId && wDueDate) {
        const created = await onSaveTask({
          categoryId: categories[0]?.id || '',
          title: `🤝 Power Word: ${wTitle.trim()}`,
          notes: [wCategory ? `Category: ${wCategory}` : '', wNotes.trim()].filter(Boolean).join(' • '),
          priority: 'high',
          dueDate: wDueDate,
          dueTime: wDueTime || '18:00',
          repeatType: 'once',
          alertMode: 'both',
          ringtone: 'classic_bell',
          preReminderMins: 15,
          whatsappReminder: true,
        });
        if (created?.id) linkedTaskId = created.id;
      } else if (linkedTaskId) {
        const liveTask = taskMap.get(linkedTaskId);
        if (liveTask) {
          if (wStatus === 'done' && liveTask.status !== 'completed') {
            await onTaskAction(liveTask, 'complete');
          } else if (wStatus !== 'done' && liveTask.status === 'completed') {
            await onTaskAction(liveTask, 'reopen');
          }
        }
      }

      await onSaveItem({
        id: editingWordId || undefined,
        itemType: 'word',
        title: wTitle.trim(),
        category: wCategory.trim() || 'Commitment',
        data: {
          ...(existing?.data || {}),
          dueDate: wDueDate,
          dueTime: wDueTime,
          status: wStatus,
          notes: wNotes.trim(),
          subtasks: wSubtasks,
          linkedTaskId: linkedTaskId || '',
        },
      });
      resetWordForm();
      setWordFormOpen(false);
      setWordHubOpen(true);
    } finally {
      setWSaving(false);
    }
  };

  const updateWordData = async (item: PlannerItem, nextData: Record<string, any>) => {
    await onSaveItem({
      id: item.id,
      itemType: 'word',
      title: item.title,
      category: item.category,
      data: { ...(item.data || {}), ...nextData },
    });
  };

  const handleSetWordStatus = async (item: PlannerItem, nextStatus: PlannerPowerWordStatus) => {
    if (item.data?.linkedTaskId) {
      const liveTask = taskMap.get(item.data.linkedTaskId);
      if (liveTask) {
        if (nextStatus === 'done' && liveTask.status !== 'completed') {
          await onTaskAction(liveTask, 'complete');
        } else if (nextStatus !== 'done' && liveTask.status === 'completed') {
          await onTaskAction(liveTask, 'reopen');
        }
      }
    }
    await updateWordData(item, { status: nextStatus });
  };

  const handleToggleWordSubtask = async (item: PlannerItem, subId: string) => {
    const subs: PlannerSubtask[] = Array.isArray(item.data?.subtasks) ? item.data.subtasks : [];
    const nextSubs = subs.map((s) => (s.id === subId ? { ...s, done: !s.done } : s));
    await updateWordData(item, { subtasks: nextSubs });
  };

  const handleAddInlineSubtask = async (e: React.FormEvent, item: PlannerItem) => {
    e.preventDefault();
    const draft = (inlineSubDrafts[item.id] || '').trim();
    if (!draft) return;
    const subs: PlannerSubtask[] = Array.isArray(item.data?.subtasks) ? item.data.subtasks : [];
    const nextSubs: PlannerSubtask[] = [...subs, { id: newId('pw_sub'), title: draft, done: false }];
    await updateWordData(item, { subtasks: nextSubs });
    setInlineSubDrafts((prev) => ({ ...prev, [item.id]: '' }));
  };

  const handleDeleteWordSubtask = async (item: PlannerItem, subId: string) => {
    const subs: PlannerSubtask[] = Array.isArray(item.data?.subtasks) ? item.data.subtasks : [];
    await updateWordData(item, { subtasks: subs.filter((s) => s.id !== subId) });
  };

  const handleDeleteWord = async (item: PlannerItem) => {
    if (item.data?.linkedTaskId) {
      await onDeleteTask(item.data.linkedTaskId).catch(() => {});
    }
    await onDeleteItem(item.id);
  };

  const filteredWords = useMemo(() => {
    if (wordStatusFilter === 'all') return powerWords;
    return powerWords.filter(
      (w) => ((w.data?.status as PlannerPowerWordStatus) || 'pending') === wordStatusFilter
    );
  }, [powerWords, wordStatusFilter]);

  // ══════════════════════════════════════════════════
  // DIAMOND PEOPLE (NAME, PLACE, ADDRESS, PHOTO, CONTACT, EMAIL, CATEGORY)
  // ══════════════════════════════════════════════════
  const [personFormOpen, setPersonFormOpen] = useState<boolean>(false);
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [dpName, setDpName] = useState('');
  const [dpCategory, setDpCategory] = useState('Mentor');
  const [dpPlace, setDpPlace] = useState('');
  const [dpAddress, setDpAddress] = useState('');
  const [dpPhone, setDpPhone] = useState('');
  const [dpEmail, setDpEmail] = useState('');
  const [dpImageUrl, setDpImageUrl] = useState('');
  const [dpNotes, setDpNotes] = useState('');
  const [dpUploading, setDpUploading] = useState(false);
  const [dpUploadErr, setDpUploadErr] = useState('');
  const [dpSaving, setDpSaving] = useState(false);
  const [dpCategoryFilter, setDpCategoryFilter] = useState('all');
  const [selectedDpCat, setSelectedDpCat] = useState<string | null>(null);
  const [dpSearch, setDpSearch] = useState('');
  const dpFileRef = useRef<HTMLInputElement | null>(null);

  const resetPersonForm = () => {
    setEditingPersonId(null);
    setDpName('');
    setDpCategory(diamondCategoryChoices[0] || 'Mentor');
    setDpPlace('');
    setDpAddress('');
    setDpPhone('');
    setDpEmail('');
    setDpImageUrl('');
    setDpNotes('');
    setDpUploadErr('');
  };

  const startEditPerson = (item: PlannerItem) => {
    setEditingPersonId(item.id);
    setDpName(item.title);
    setDpCategory(item.category || 'Mentor');
    setDpPlace(item.data?.place || '');
    setDpAddress(item.data?.address || '');
    setDpPhone(item.data?.phone || '');
    setDpEmail(item.data?.email || '');
    setDpImageUrl(item.data?.imageUrl || '');
    setDpNotes(item.data?.notes || '');
    setDpUploadErr('');
    setPersonFormOpen(true);
  };

  const handleUploadPersonPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDpUploadErr('');
    setDpUploading(true);
    try {
      const optimized = await compressPlannerImage(file, {
        maxDimension: 960,
        targetBytes: 180 * 1024,
      });
      const form = new FormData();
      form.append('file', optimized);
      form.append('folder', 'planner-people');
      const res = await fetch('/api/planner/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: 'include',
        body: form,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.url) {
        setDpUploadErr(json?.error || `Could not upload photo (HTTP ${res.status}).`);
        return;
      }
      setDpImageUrl(json.url);
    } catch {
      setDpUploadErr('Network error while uploading photo.');
    } finally {
      setDpUploading(false);
      if (dpFileRef.current) dpFileRef.current.value = '';
    }
  };

  const handleSavePerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dpName.trim()) return;
    setDpSaving(true);
    try {
      await onSaveItem({
        id: editingPersonId || undefined,
        itemType: 'diamond_person',
        title: dpName.trim(),
        category: dpCategory.trim() || 'Mentor',
        data: {
          place: dpPlace.trim(),
          address: dpAddress.trim(),
          phone: dpPhone.trim(),
          email: dpEmail.trim(),
          imageUrl: dpImageUrl.trim(),
          notes: dpNotes.trim(),
        },
      });
      resetPersonForm();
      setPersonFormOpen(false);
      setSelectedDpCat((prev) => prev || dpCategory.trim() || '__ALL__');
      setDpCategoryFilter((prev) => (prev === 'all' ? 'all' : dpCategory.trim() || prev));
    } finally {
      setDpSaving(false);
    }
  };

  const dpUsedCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of diamondPeople) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [diamondPeople]);

  const filteredPeople = useMemo(() => {
    const q = dpSearch.trim().toLowerCase();
    return diamondPeople.filter((p) => {
      if (dpCategoryFilter !== 'all' && p.category !== dpCategoryFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.data?.place || '').toLowerCase().includes(q) ||
        (p.data?.address || '').toLowerCase().includes(q) ||
        (p.data?.phone || '').toLowerCase().includes(q) ||
        (p.data?.email || '').toLowerCase().includes(q)
      );
    });
  }, [diamondPeople, dpCategoryFilter, dpSearch]);

  const todayStr = getTodayStr();
  const pendingWordsCount = powerWords.filter((w) => ((w.data?.status as string) || 'pending') === 'pending').length;
  const workingWordsCount = powerWords.filter((w) => w.data?.status === 'working_progress').length;
  const doneWordsCount = powerWords.filter((w) => w.data?.status === 'done').length;

  return (
    <div className="space-y-4">
      {/* Header Row: Separated strictly between Word vs Diamond */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {((tab === 'diamond_person' && selectedDpCat !== null) || (tab === 'word' && wordHubOpen)) && (
            <button
              type="button"
              onClick={() => {
                if (tab === 'diamond_person') {
                  setSelectedDpCat(null);
                  setDpCategoryFilter('all');
                } else {
                  setWordHubOpen(false);
                }
              }}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              title="Back"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
              {tab === 'diamond_person'
                ? selectedDpCat && selectedDpCat !== '__ALL__'
                  ? selectedDpCat
                  : selectedDpCat === '__ALL__'
                  ? `${t('hdr.myDiamondPeople')} (${diamondPeople.length})`
                  : t('hdr.myDiamondPeople')
                : wordHubOpen
                ? t('hdr.myWords')
                : t('hdr.myWords')}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 truncate">
              {tab === 'diamond_person'
                ? selectedDpCat
                  ? `${filteredPeople.length} contact${filteredPeople.length === 1 ? '' : 's'} shown`
                  : 'Tap All or any category card'
                : wordHubOpen
                ? 'Commitments, vows & subtasks'
                : 'Tap any card to open & see all details'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {tab === 'word' && (
            <button
              type="button"
              onClick={() => {
                resetWordForm();
                setWordFormOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('vis.addWord')}</span>
            </button>
          )}
          {tab === 'diamond_person' && (
            <button
              type="button"
              onClick={() => {
                resetPersonForm();
                if (selectedDpCat && selectedDpCat !== '__ALL__') {
                  setDpCategory(selectedDpCat);
                }
                setPersonFormOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('vis.addPerson')}</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Small Nice Word Cards at Header Side (Word-only; click any card to open details) */}
      {tab === 'word' && !wordHubOpen && (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => {
            setWordStatusFilter('all');
            setWordHubOpen(true);
          }}
          className="rounded-2xl sm:rounded-3xl border p-3.5 text-left transition hover:shadow-sm active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2 bg-[#FFF1F2] hover:bg-[#FFE4E6]/80 border-[#FECDD3]"
        >
          <div className="flex items-center justify-between gap-2">
            <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 text-rose-600" />
            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-200 text-[10px] font-extrabold">
              {powerWords.length}
            </span>
          </div>
          <div>
            <div className="text-xs sm:text-sm font-extrabold text-slate-900">All Words</div>
            <div className="text-[10px] sm:text-[11px] font-medium text-slate-600 truncate">Commitments &amp; vows</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setWordStatusFilter('pending');
            setWordHubOpen(true);
          }}
          className="rounded-2xl sm:rounded-3xl border p-3.5 text-left transition hover:shadow-sm active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2 bg-[#FEF3C7]/80 hover:bg-[#FDE68A]/70 border-[#FDE68A]"
        >
          <div className="flex items-center justify-between gap-2">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" />
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-extrabold">
              {pendingWordsCount}
            </span>
          </div>
          <div>
            <div className="text-xs sm:text-sm font-extrabold text-slate-900">Pending</div>
            <div className="text-[10px] sm:text-[11px] font-medium text-slate-600 truncate">To be started</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setWordStatusFilter('working_progress');
            setWordHubOpen(true);
          }}
          className="rounded-2xl sm:rounded-3xl border p-3.5 text-left transition hover:shadow-sm active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2 bg-[#F0F9FF] hover:bg-[#E0F2FE]/80 border-[#BAE6FD]"
        >
          <div className="flex items-center justify-between gap-2">
            <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-sky-700" />
            <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-900 border border-sky-200 text-[10px] font-extrabold">
              {workingWordsCount}
            </span>
          </div>
          <div>
            <div className="text-xs sm:text-sm font-extrabold text-slate-900">Working</div>
            <div className="text-[10px] sm:text-[11px] font-medium text-slate-600 truncate">Active commitments</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setWordStatusFilter('done');
            setWordHubOpen(true);
          }}
          className="rounded-2xl sm:rounded-3xl border p-3.5 text-left transition hover:shadow-sm active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2 bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0]"
        >
          <div className="flex items-center justify-between gap-2">
            <CheckSquare className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-700" />
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 text-[10px] font-extrabold">
              {doneWordsCount}
            </span>
          </div>
          <div>
            <div className="text-xs sm:text-sm font-extrabold text-slate-900">Done Words</div>
            <div className="text-[10px] sm:text-[11px] font-medium text-slate-600 truncate">Completed promises</div>
          </div>
        </button>
      </div>
      )}

      {/* ══════════════════════════════════════════════════ */}
      {/* ADD / EDIT POWER WORD MODAL (ALWAYS AVAILABLE FROM + ADD WORD) */}
      {/* ══════════════════════════════════════════════════ */}
      {tab === 'word' && wordFormOpen && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-start sm:items-center justify-center pt-20 sm:pt-4 px-3 sm:px-4">
              <form
                onSubmit={handleSaveWord}
                className="bg-white w-full sm:max-w-2xl max-h-[82vh] sm:max-h-[90vh] overflow-y-auto rounded-3xl border border-teal-200 p-4 sm:p-6 shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-teal-600" />
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      {editingWordId ? 'Edit Power Word / Commitment' : 'Add to Power Word (My Commitment)'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetWordForm();
                      setWordFormOpen(false);
                    }}
                    className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                    aria-label="Close Word Form"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Commitment / Given Word *
                  </label>
                  <input
                    type="text"
                    required
                    value={wTitle}
                    onChange={(e) => setWTitle(e.target.value)}
                    placeholder="e.g., Deliver complete Swarodaya notes to team"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-xs font-bold text-slate-700">Category</label>
                    {onOpenCategoryManager && (
                      <button
                        type="button"
                        onClick={() => onOpenCategoryManager('word')}
                        className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                      >
                        + Add / Edit / Delete
                      </button>
                    )}
                  </div>
                  <select
                    value={wCategory}
                    onChange={(e) => setWCategory(e.target.value)}
                    aria-label="Power Word Category"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {wordCategoryChoices.length === 0 && <option value="Commitment">Commitment</option>}
                    {wCategory && !wordCategoryChoices.includes(wCategory) && (
                      <option value={wCategory}>{wCategory}</option>
                    )}
                    {wordCategoryChoices.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-700 mb-1 truncate">
                    Due Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={wDueDate}
                    onChange={(e) => setWDueDate(e.target.value)}
                    className="w-full min-w-0 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-700 mb-1 truncate">
                    Due Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={wDueTime}
                    onChange={(e) => setWDueTime(e.target.value)}
                    className="w-full min-w-0 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-700 mb-1 truncate">
                    Status
                  </label>
                  <select
                    value={wStatus}
                    onChange={(e) => setWStatus(e.target.value as PlannerPowerWordStatus)}
                    className="w-full min-w-0 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold"
                  >
                    <option value="pending">Pending</option>
                    <option value="working_progress">Working Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="block text-xs font-bold text-slate-700 mb-1 truncate">
                    Notes / Context (Optional)
                  </label>
                  <input
                    type="text"
                    value={wNotes}
                    onChange={(e) => setWNotes(e.target.value)}
                    placeholder="Details or promise context..."
                    className="w-full min-w-0 px-2.5 sm:px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                  />
                </div>
              </div>

              {/* Subtasks Builder inside Form */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <label className="block text-xs font-bold text-slate-800">
                  Subtasks Checklist (Optional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={wNewSubTitle}
                    onChange={(e) => setWNewSubTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddDraftSubtask();
                      }
                    }}
                    placeholder="Add subtask step (e.g., Draft outline)"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddDraftSubtask}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    + Add Subtask
                  </button>
                </div>

                {wSubtasks.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {wSubtasks.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200"
                      >
                        <label className="flex items-center gap-2 text-xs text-slate-800 cursor-pointer min-w-0">
                          <input
                            type="checkbox"
                            checked={sub.done}
                            onChange={() =>
                              setWSubtasks((prev) =>
                                prev.map((s) => (s.id === sub.id ? { ...s, done: !s.done } : s))
                              )
                            }
                            className="w-4 h-4 accent-teal-700"
                          />
                          <span className={sub.done ? 'line-through text-slate-400' : ''}>
                            {sub.title}
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setWSubtasks((prev) => prev.filter((s) => s.id !== sub.id))
                          }
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>


              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wSyncReminder}
                  onChange={(e) => setWSyncReminder(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                <span className="text-xs font-bold text-emerald-950">
                  Sync with Auto-Ringing Alarm &amp; WhatsApp Reminder on Due Date &amp; Time
                </span>
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetWordForm();
                    setWordFormOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={wSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {wSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingWordId ? 'Update Power Word' : 'Save Power Word'}</span>
                </button>
              </div>
            </form>
            </div>
          )}

      {/* ══════════════════════════════════════════════════ */}
      {/* TAB 1: POWER WORDS (SHOWN ONLY AFTER CLICKING A CARD) */}
      {/* ══════════════════════════════════════════════════ */}
      {tab === 'word' && wordHubOpen && (
        <div className="space-y-4">
          {/* Status Filter Bar */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { k: 'all', l: `All (${powerWords.length})` },
                {
                  k: 'pending',
                  l: `Pending (${
                    powerWords.filter((w) => ((w.data?.status as string) || 'pending') === 'pending')
                      .length
                  })`,
                },
                {
                  k: 'working_progress',
                  l: `Working (${
                    powerWords.filter((w) => w.data?.status === 'working_progress').length
                  })`,
                },
                {
                  k: 'done',
                  l: `Done (${powerWords.filter((w) => w.data?.status === 'done').length})`,
                },
              ] as Array<{ k: 'all' | PlannerPowerWordStatus; l: string }>
            ).map((f) => (
              <button
                key={f.k}
                type="button"
                onClick={() => setWordStatusFilter(f.k)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                  wordStatusFilter === f.k
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {f.l}
              </button>
            ))}
          </div>

          {/* Simple Words List: Checkbox + Word Headline + Due Date (tap headline for full details) */}
          <div className="space-y-2">
            {filteredWords.map((item) => {
              const status: PlannerPowerWordStatus =
                (item.data?.status as PlannerPowerWordStatus) || 'pending';
              const isDone = status === 'done';
              const subs: PlannerSubtask[] = Array.isArray(item.data?.subtasks)
                ? item.data.subtasks
                : [];
              const doneSubs = subs.filter((s) => s.done).length;
              const subPct = subs.length > 0 ? Math.round((doneSubs / subs.length) * 100) : isDone ? 100 : 0;
              const dueDate = item.data?.dueDate || '';
              const dueTime = item.data?.dueTime || '';
              const isOverdue = Boolean(dueDate && dueDate < todayStr && !isDone);
              const meta = STATUS_META[status] || STATUS_META.pending;
              const isExpanded = Boolean(expandedWordIds[item.id]);

              return (
                <div
                  key={item.id}
                  className={`bg-white rounded-2xl border transition shadow-2xs ${
                    isDone
                      ? 'border-emerald-200 bg-emerald-50/25'
                      : isOverdue
                      ? 'border-rose-300 bg-rose-50/25'
                      : 'border-slate-200 hover:border-teal-300'
                  }`}
                >
                  {/* Clean Main Line: Green Checkbox | Word Headline | Due Date + Eye Button */}
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleSetWordStatus(item, isDone ? 'pending' : 'done')}
                        aria-label={isDone ? 'Mark Pending' : 'Mark Done'}
                        className={`!p-0 w-5 h-5 rounded-md !border-2 !border-solid flex items-center justify-center shrink-0 transition cursor-pointer ${
                          isDone
                            ? '!bg-emerald-600 !border-emerald-600 text-white'
                            : '!bg-emerald-50 !border-emerald-600 hover:!bg-emerald-100 text-emerald-600/35 hover:text-emerald-700'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedWordIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        className="!p-0 !bg-transparent !border-0 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <span
                          className={`block text-xs sm:text-sm font-extrabold break-words ${
                            isDone ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {item.title}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {dueDate && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedWordIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                          }
                          className={`inline-flex items-center gap-1 !px-2 sm:!px-2.5 !py-1 !rounded-lg text-[10px] sm:text-[11px] font-bold shrink-0 cursor-pointer ${
                            isOverdue
                              ? '!bg-rose-100 text-rose-800'
                              : '!bg-slate-100 text-slate-700 hover:!bg-slate-200/70'
                          }`}
                        >
                          <Calendar className={`w-3 h-3 shrink-0 ${isOverdue ? 'text-rose-700' : 'text-teal-700'}`} />
                          <span className="sm:hidden">{formatShortDateLabel(dueDate)}</span>
                          <span className="hidden sm:inline">{dueDate}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedWordIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        title={isExpanded ? 'Hide full details' : 'Open full details'}
                        aria-label={isExpanded ? 'Hide full details' : 'Open full details'}
                        className={`!p-1.5 !rounded-lg !border !border-solid flex items-center justify-center shrink-0 transition cursor-pointer shadow-2xs ${
                          isExpanded
                            ? '!bg-emerald-700 !border-emerald-700 text-white'
                            : '!bg-emerald-600 !border-emerald-600 text-white hover:!bg-emerald-700'
                        }`}
                      >
                        {isExpanded ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Full Details (Opens only when headline / date is clicked) */}
                  {isExpanded && (
                    <div className="px-3.5 sm:px-4 pb-4 pt-2.5 border-t border-slate-100 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.pill}`}>
                            {meta.label}
                          </span>
                          {item.category && (
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                              {item.category}
                            </span>
                          )}
                          {dueTime && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                              <Clock className="w-3 h-3 text-teal-700" />
                              {dueTime}
                            </span>
                          )}
                          {isOverdue && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold uppercase">
                              Overdue
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditWord(item)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-teal-700 hover:bg-slate-50 cursor-pointer"
                            title="Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteWord(item)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {item.data?.notes && (
                        <p className="text-xs text-slate-600 leading-relaxed">{String(item.data.notes)}</p>
                      )}

                      {/* Quick 1-Tap Status Switcher */}
                      <div className="flex flex-wrap gap-1.5">
                        {(['pending', 'working_progress', 'done'] as PlannerPowerWordStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleSetWordStatus(item, st)}
                            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                              status === st
                                ? STATUS_META[st].activeBtn
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {STATUS_META[st].label}
                          </button>
                        ))}
                      </div>

                      {/* Subtasks Checklist Section */}
                      <div className="pt-2 border-t border-slate-100 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                          <span>Subtasks ({doneSubs}/{subs.length})</span>
                          {subs.length > 0 && <span className="text-teal-700">{subPct}%</span>}
                        </div>
                        {subs.length > 0 && (
                          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-teal-600 transition-all"
                              style={{ width: `${subPct}%` }}
                            />
                          </div>
                        )}

                        <div className="space-y-1.5">
                          {subs.map((sub) => (
                            <div
                              key={sub.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80"
                            >
                              <button
                                type="button"
                                onClick={() => handleToggleWordSubtask(item, sub.id)}
                                className="!p-0 !bg-transparent !border-0 flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
                              >
                                <span
                                  className={`w-4 h-4 rounded border-2 border-solid flex items-center justify-center shrink-0 ${
                                    sub.done
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'bg-emerald-50 border-emerald-600 text-emerald-600/30'
                                  }`}
                                >
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </span>
                                <span
                                  className={`text-xs break-words ${
                                    sub.done ? 'line-through text-slate-400' : 'text-slate-800 font-medium'
                                  }`}
                                >
                                  {sub.title}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteWordSubtask(item, sub.id)}
                                className="text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                                title="Delete Subtask"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <form onSubmit={(e) => handleAddInlineSubtask(e, item)} className="flex gap-1.5 pt-1">
                          <input
                            type="text"
                            value={inlineSubDrafts[item.id] || ''}
                            onChange={(e) =>
                              setInlineSubDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            placeholder="+ Add subtask..."
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-teal-500"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            Add
                          </button>
                        </form>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredWords.length === 0 && (
              <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center text-xs sm:text-sm text-slate-500">
                No Power Words match this filter — add your given commitment above!
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════ */}
      {/* TAB 2: DIAMOND PEOPLE (CATEGORY HUB -> CLICK CARD TO VIEW CONTACTS) */}
      {/* ══════════════════════════════════════════════════ */}
      {tab === 'diamond_person' && (() => {
        const dpCatSet = new Set<string>([...diamondCategoryChoices, ...dpUsedCategories]);
        const allDpCats = Array.from(dpCatSet);
        const dpPalettes = [
          { cardCls: 'bg-[#FFF7ED] hover:bg-[#FFEDD5]/80 border-[#FED7AA]', iconCls: 'text-orange-600', badgeCls: 'bg-orange-100 text-orange-900 border-orange-200' },
          { cardCls: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]/80 border-[#FECDD3]', iconCls: 'text-rose-600', badgeCls: 'bg-rose-100 text-rose-900 border-rose-200' },
          { cardCls: 'bg-[#EEF2FF] hover:bg-[#E0E7FF]/80 border-[#C7D2FE]', iconCls: 'text-indigo-700', badgeCls: 'bg-indigo-100 text-indigo-900 border-indigo-200' },
          { cardCls: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0]', iconCls: 'text-emerald-700', badgeCls: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
          { cardCls: 'bg-[#F0F9FF] hover:bg-[#E0F2FE]/80 border-[#BAE6FD]', iconCls: 'text-sky-700', badgeCls: 'bg-sky-100 text-sky-900 border-sky-200' },
          { cardCls: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 border-[#E9D5FF]', iconCls: 'text-purple-700', badgeCls: 'bg-purple-100 text-purple-900 border-purple-200' },
        ];

        return (
        <div className="space-y-4">
          {/* 1. Categories Hub (All Contacts + Category Cards + Manage Categories) */}
          {selectedDpCat === null && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => {
                  setDpCategoryFilter('all');
                  setSelectedDpCat('__ALL__');
                }}
                className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2.5 bg-[#FEF3C7]/80 hover:bg-[#FDE68A]/70 border-[#FDE68A]"
              >
                <div className="flex items-start justify-between gap-2">
                  <Gem className="w-5 h-5 text-amber-600 shrink-0" />
                  <span className="px-2 py-0.5 rounded-full border text-[10px] font-extrabold bg-amber-100 text-amber-900 border-amber-200">
                    {diamondPeople.length}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-slate-900 truncate">All Contacts</h3>
                  <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">View every person</p>
                </div>
              </button>

              {allDpCats.map((catName, idx) => {
                const pal = dpPalettes[idx % dpPalettes.length];
                const cnt = diamondPeople.filter((p) => p.category === catName).length;
                return (
                  <button
                    key={catName}
                    type="button"
                    onClick={() => {
                      setDpCategoryFilter(catName);
                      setSelectedDpCat(catName);
                    }}
                    className={`rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2.5 ${pal.cardCls}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Users className={`w-5 h-5 shrink-0 ${pal.iconCls}`} />
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0 ${pal.badgeCls}`}>
                        {cnt}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-slate-900 truncate">{catName}</h3>
                      <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">
                        {cnt === 0 ? 'Tap to add contact' : `${cnt} contact${cnt === 1 ? '' : 's'}`}
                      </p>
                    </div>
                  </button>
                );
              })}

              {onOpenCategoryManager && (
                <button
                  type="button"
                  onClick={() => onOpenCategoryManager('diamond')}
                  className="rounded-3xl border-2 border-dashed border-teal-300 bg-teal-50/40 hover:bg-teal-50 p-4 text-center transition active:scale-[0.98] cursor-pointer flex flex-col items-center justify-center gap-1.5 min-h-[108px]"
                >
                  <Tag className="w-5 h-5 text-teal-700" />
                  <span className="text-xs font-extrabold text-teal-900">+ Manage Categories</span>
                  <span className="text-[10px] font-medium text-teal-700">Add, Edit &amp; Delete</span>
                </button>
              )}
            </div>
          )}

          {/* Search & Category Filter (Shown only after clicking a Category Card) */}
          {selectedDpCat !== null && diamondPeople.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setDpCategoryFilter('all')}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                    dpCategoryFilter === 'all'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  All ({diamondPeople.length})
                </button>
                {dpUsedCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDpCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                      dpCategoryFilter === cat
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dpSearch}
                  onChange={(e) => setDpSearch(e.target.value)}
                  placeholder="Search name, place, phone..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
            </div>
          )}

          {/* Add / Edit Diamond Person Modal (Header Side on Mobile & Desktop) */}
          {personFormOpen && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-start sm:items-center justify-center pt-20 sm:pt-4 px-3 sm:px-4">
              <form
                onSubmit={handleSavePerson}
                className="bg-white w-full sm:max-w-2xl max-h-[82vh] sm:max-h-[90vh] overflow-y-auto rounded-3xl border border-teal-200 p-4 sm:p-6 shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-teal-600" />
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      {editingPersonId ? 'Edit Diamond Person' : 'Add Diamond Person'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetPersonForm();
                      setPersonFormOpen(false);
                    }}
                    className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                    aria-label="Close Person Form"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={dpName}
                    onChange={(e) => setDpName(e.target.value)}
                    placeholder="e.g., Shri Ramesh Kulkarni Ji"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-xs font-bold text-slate-700">Category *</label>
                    {onOpenCategoryManager && (
                      <button
                        type="button"
                        onClick={() => onOpenCategoryManager('diamond')}
                        className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                      >
                        + Add / Edit / Delete
                      </button>
                    )}
                  </div>
                  <select
                    value={dpCategory}
                    onChange={(e) => setDpCategory(e.target.value)}
                    aria-label="Diamond Person Category"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {diamondCategoryChoices.length === 0 && <option value="General">General</option>}
                    {dpCategory && !diamondCategoryChoices.includes(dpCategory) && (
                      <option value={dpCategory}>{dpCategory}</option>
                    )}
                    {diamondCategoryChoices.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Contact Number (Phone / WhatsApp)
                  </label>
                  <input
                    type="tel"
                    value={dpPhone}
                    onChange={(e) => setDpPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email Details</label>
                  <input
                    type="email"
                    value={dpEmail}
                    onChange={(e) => setDpEmail(e.target.value)}
                    placeholder="person@example.com"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Place / City</label>
                  <input
                    type="text"
                    value={dpPlace}
                    onChange={(e) => setDpPlace(e.target.value)}
                    placeholder="e.g., Pune, Maharashtra"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Address</label>
                  <input
                    type="text"
                    value={dpAddress}
                    onChange={(e) => setDpAddress(e.target.value)}
                    placeholder="Street, Area, Landmark, Pincode..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Photo Upload */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                {dpImageUrl ? (
                  <div className="relative w-16 h-16 rounded-2xl overflow-hidden border border-slate-200 shrink-0 bg-white">
                    <img src={dpImageUrl} alt={dpName || 'Contact'} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setDpImageUrl('')}
                      className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
                    <ImagePlus className="w-6 h-6" />
                  </div>
                )}

                <div className="flex-1 space-y-1">
                  <div className="text-xs font-bold text-slate-800">Person Photo (Optional)</div>
                  <p className="text-[11px] text-slate-500">
                    Upload profile photo (JPG, PNG, WebP up to 5 MB).
                  </p>
                  <label
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-slate-300 hover:border-teal-600 text-xs font-bold text-slate-800 ${
                      dpUploading ? 'opacity-50 cursor-wait' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      ref={dpFileRef}
                      type="file"
                      accept="image/*"
                      disabled={dpUploading}
                      onChange={handleUploadPersonPhoto}
                      className="sr-only"
                    />
                    {dpUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5 text-teal-700" />
                    )}
                    <span>{dpUploading ? 'Uploading...' : dpImageUrl ? 'Change Photo' : 'Upload Photo'}</span>
                  </label>
                  {dpUploadErr && <p className="text-[11px] font-semibold text-rose-600">{dpUploadErr}</p>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Why Important / Notes (Optional)
                </label>
                <input
                  type="text"
                  value={dpNotes}
                  onChange={(e) => setDpNotes(e.target.value)}
                  placeholder="Role, relationship, birthday or key notes..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetPersonForm();
                    setPersonFormOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={dpSaving || dpUploading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {dpSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingPersonId ? 'Update Contact' : 'Save Diamond Person'}</span>
                </button>
              </div>
            </form>
            </div>
          )}

          {/* Diamond People Cards Grid (Shown only after clicking All or a Category Card) */}
          {selectedDpCat !== null && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPeople.map((person) => {
              const initials = person.title
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('');
              const waDigits = String(person.data?.phone || '').replace(/\D/g, '');
              return (
                <div
                  key={person.id}
                  className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {person.data?.imageUrl ? (
                        <img
                          src={person.data.imageUrl}
                          alt={person.title}
                          className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white font-extrabold text-base flex items-center justify-center shrink-0">
                          {initials || 'DP'}
                        </div>
                      )}

                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 text-[10px] font-bold uppercase">
                            {person.category || 'Diamond Person'}
                          </span>
                          {person.data?.place && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                              <MapPin className="w-3 h-3 text-teal-700" />
                              {person.data.place}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm sm:text-base font-extrabold text-slate-900 break-words">
                          {person.title}
                        </h4>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditPerson(person)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-teal-700 hover:bg-slate-50 cursor-pointer"
                        title="Edit"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(person.id)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-700">
                    {person.data?.address && (
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                        <span className="break-words">{person.data.address}</span>
                      </div>
                    )}
                    {person.data?.phone && (
                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={`tel:${person.data.phone}`}
                          className="inline-flex items-center gap-1.5 font-semibold text-teal-700 hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{person.data.phone}</span>
                        </a>
                        {waDigits.length >= 10 && (
                          <a
                            href={`https://wa.me/${waDigits}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold hover:bg-emerald-100"
                          >
                            <MessageCircle className="w-3 h-3" /> WhatsApp
                          </a>
                        )}
                      </div>
                    )}
                    {person.data?.email && (
                      <a
                        href={`mailto:${person.data.email}`}
                        className="inline-flex items-center gap-1.5 text-slate-700 hover:text-teal-700 hover:underline break-all"
                      >
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{person.data.email}</span>
                      </a>
                    )}
                    {person.data?.notes && (
                      <p className="text-slate-500 pt-1 border-t border-slate-100">
                        {person.data.notes}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredPeople.length === 0 && (
              <div className="md:col-span-2 bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center text-xs sm:text-sm text-slate-500">
                No Diamond People found — tap <strong>+ Add Person</strong> above to add one!
              </div>
            )}
          </div>
          )}
        </div>
        );
      })()}
    </div>
  );
}
