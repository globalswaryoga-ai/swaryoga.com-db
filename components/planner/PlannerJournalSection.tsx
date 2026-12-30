'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Brain,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  FileSpreadsheet,
  Heart,
  ImagePlus,
  Lightbulb,
  Loader2,
  Moon,
  NotebookPen,
  Pin,
  Plus,
  Save,
  Search,
  Sparkles,
  Sprout,
  Star,
  Sun,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { compressPlannerImage } from '@/lib/plannerImageCompress';
import NotebookRichEditor, { sanitizeJournalHtml, stripHtmlToText } from './NotebookRichEditor';
import JournalExcelSheet from './JournalExcelSheet';
import { usePlannerLang } from './plannerTranslations';
import type {
  PlannerItem,
  PlannerItemType,
  PlannerJournalHabitKind,
  PlannerJournalIdeaStatus,
  PlannerJournalSection as JournalSectionKey,
} from './types';

interface Props {
  userId: string;
  token: string | null;
  items: PlannerItem[];
  initialSection?: JournalSectionKey;
  initialDate?: string;
  onBackHome?: () => void;
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
    silent?: boolean;
  }) => Promise<PlannerItem | null>;
  onDeleteItem: (id: string) => Promise<void>;
}

type JournalViewMode = 'hub' | 'calendar' | JournalSectionKey;

interface SectionThemeTokens {
  shellLight: string;
  shellDark: string;
  panelLight: string;
  panelDark: string;
  cardLight: string;
  cardDark: string;
  accentBtn: string;
  modalHeader: string;
  modalBodyLight: string;
  iconColor: string;
}

interface SectionMeta {
  key: JournalSectionKey;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  hubLight: string;
  hubDark: string;
  iconBoxLight: string;
  iconBoxDark: string;
  badgeLight: string;
  badgeDark: string;
  dotColor: string;
  theme: SectionThemeTokens;
}

const SECTION_META: Record<JournalSectionKey, SectionMeta> = {
  thoughts: {
    key: 'thoughts',
    title: 'My Thoughts',
    subtitle: 'Thoughts, feelings and reflections',
    icon: Brain,
    hubLight: 'bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 border-[#BFDBFE]',
    hubDark: 'bg-blue-950/50 hover:bg-blue-900/50 border-blue-800/70',
    iconBoxLight: 'text-blue-600',
    iconBoxDark: 'text-blue-300',
    badgeLight: 'bg-blue-100 text-blue-900 border-blue-200',
    badgeDark: 'bg-blue-900/70 text-blue-100 border-blue-700',
    dotColor: 'bg-blue-500',
    theme: {
      shellLight: 'bg-gradient-to-b from-[#EFF6FF]/45 via-[#FAFBFD] to-white border-[#DBEAFE]',
      shellDark: 'bg-gradient-to-b from-blue-950/35 via-slate-950 to-slate-950 border-blue-900/60',
      panelLight: 'bg-[#EFF6FF]/35 border-[#DBEAFE]',
      panelDark: 'bg-blue-950/25 border-blue-900/50',
      cardLight: 'bg-[#EFF6FF]/28 hover:bg-[#EFF6FF]/55 border-[#DBEAFE]',
      cardDark: 'bg-blue-950/25 hover:bg-blue-900/35 border-blue-800/50',
      accentBtn: 'bg-blue-600 hover:bg-blue-700 text-white',
      modalHeader: 'bg-blue-600 text-white',
      modalBodyLight: 'bg-[#FAFCFF]',
      iconColor: 'text-blue-600',
    },
  },
  ideas: {
    key: 'ideas',
    title: 'My Ideas',
    subtitle: 'Creativity and new possibilities',
    icon: Lightbulb,
    hubLight: 'bg-[#FEF3C7]/75 hover:bg-[#FDE68A]/70 border-[#FDE68A]',
    hubDark: 'bg-amber-950/45 hover:bg-amber-900/45 border-amber-800/70',
    iconBoxLight: 'text-amber-600',
    iconBoxDark: 'text-amber-300',
    badgeLight: 'bg-amber-100 text-amber-900 border-amber-200',
    badgeDark: 'bg-amber-900/70 text-amber-100 border-amber-700',
    dotColor: 'bg-amber-500',
    theme: {
      shellLight: 'bg-gradient-to-b from-[#FEF9C3]/30 via-[#FFFDF7] to-white border-[#FDE68A]/80',
      shellDark: 'bg-gradient-to-b from-amber-950/35 via-slate-950 to-slate-950 border-amber-900/60',
      panelLight: 'bg-[#FEF9C3]/25 border-[#FDE68A]/80',
      panelDark: 'bg-amber-950/25 border-amber-900/50',
      cardLight: 'bg-[#FEF9C3]/20 hover:bg-[#FEF3C7]/45 border-[#FDE68A]/80',
      cardDark: 'bg-amber-950/25 hover:bg-amber-900/30 border-amber-800/50',
      accentBtn: 'bg-amber-600 hover:bg-amber-700 text-white',
      modalHeader: 'bg-amber-600 text-white',
      modalBodyLight: 'bg-[#FFFEFA]',
      iconColor: 'text-amber-600',
    },
  },
  habits: {
    key: 'habits',
    title: 'My Habits',
    subtitle: 'Awareness and self-improvement',
    icon: Sprout,
    hubLight: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0]',
    hubDark: 'bg-emerald-950/50 hover:bg-emerald-900/50 border-emerald-800/70',
    iconBoxLight: 'text-emerald-700',
    iconBoxDark: 'text-emerald-300',
    badgeLight: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    badgeDark: 'bg-emerald-900/70 text-emerald-100 border-emerald-700',
    dotColor: 'bg-emerald-500',
    theme: {
      shellLight: 'bg-gradient-to-b from-[#ECFDF5]/45 via-[#F9FEFB] to-white border-[#D1FAE5]',
      shellDark: 'bg-gradient-to-b from-emerald-950/35 via-slate-950 to-slate-950 border-emerald-900/60',
      panelLight: 'bg-[#ECFDF5]/35 border-[#D1FAE5]',
      panelDark: 'bg-emerald-950/25 border-emerald-900/50',
      cardLight: 'bg-[#ECFDF5]/30 hover:bg-[#D1FAE5]/45 border-[#D1FAE5]',
      cardDark: 'bg-emerald-950/25 hover:bg-emerald-900/35 border-emerald-800/50',
      accentBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
      modalHeader: 'bg-emerald-700 text-white',
      modalBodyLight: 'bg-[#FAFEFC]',
      iconColor: 'text-emerald-700',
    },
  },
  notebook: {
    key: 'notebook',
    title: 'Notebook',
    subtitle: 'Knowledge, notes and learning',
    icon: NotebookPen,
    hubLight: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 border-[#E9D5FF]',
    hubDark: 'bg-purple-950/50 hover:bg-purple-900/50 border-purple-800/70',
    iconBoxLight: 'text-purple-700',
    iconBoxDark: 'text-purple-300',
    badgeLight: 'bg-purple-100 text-purple-900 border-purple-200',
    badgeDark: 'bg-purple-900/70 text-purple-100 border-purple-700',
    dotColor: 'bg-purple-500',
    theme: {
      shellLight: 'bg-gradient-to-b from-[#FAF5FF]/50 via-[#FEFCFF] to-white border-[#F3E8FF]',
      shellDark: 'bg-gradient-to-b from-purple-950/35 via-slate-950 to-slate-950 border-purple-900/60',
      panelLight: 'bg-[#FAF5FF]/40 border-[#F3E8FF]',
      panelDark: 'bg-purple-950/25 border-purple-900/50',
      cardLight: 'bg-[#FAF5FF]/32 hover:bg-[#F3E8FF]/50 border-[#F3E8FF]',
      cardDark: 'bg-purple-950/25 hover:bg-purple-900/35 border-purple-800/50',
      accentBtn: 'bg-purple-700 hover:bg-purple-800 text-white',
      modalHeader: 'bg-purple-700 text-white',
      modalBodyLight: 'bg-[#FEFCFF]',
      iconColor: 'text-purple-700',
    },
  },
};

const BAD_HABIT_THEME: SectionThemeTokens = {
  shellLight: 'bg-gradient-to-b from-[#FFF1F2]/45 via-[#FFFBFB] to-white border-[#FFE4E6]',
  shellDark: 'bg-gradient-to-b from-rose-950/35 via-slate-950 to-slate-950 border-rose-900/60',
  panelLight: 'bg-[#FFF1F2]/35 border-[#FFE4E6]',
  panelDark: 'bg-rose-950/25 border-rose-900/50',
  cardLight: 'bg-[#FFF1F2]/30 hover:bg-[#FFE4E6]/45 border-[#FFE4E6]',
  cardDark: 'bg-rose-950/25 hover:bg-rose-900/35 border-rose-800/50',
  accentBtn: 'bg-rose-600 hover:bg-rose-700 text-white',
  modalHeader: 'bg-rose-600 text-white',
  modalBodyLight: 'bg-[#FFFBFB]',
  iconColor: 'text-rose-600',
};

function getEntryThemeTokens(
  section: JournalSectionKey,
  habitKind?: PlannerJournalHabitKind
): SectionThemeTokens {
  if (section === 'habits' && habitKind === 'bad') {
    return BAD_HABIT_THEME;
  }
  return SECTION_META[section].theme;
}

const IDEA_STATUS_LABELS: Record<
  PlannerJournalIdeaStatus,
  { label: string; light: string; dark: string }
> = {
  new_idea: {
    label: 'New Idea',
    light: 'bg-amber-100 text-amber-900 border-amber-300',
    dark: 'bg-amber-900/70 text-amber-100 border-amber-700',
  },
  under_consideration: {
    label: 'Under Consideration',
    light: 'bg-sky-100 text-sky-900 border-sky-300',
    dark: 'bg-sky-900/70 text-sky-100 border-sky-700',
  },
  in_progress: {
    label: 'In Progress',
    light: 'bg-indigo-100 text-indigo-900 border-indigo-300',
    dark: 'bg-indigo-900/70 text-indigo-100 border-indigo-700',
  },
  implemented: {
    label: 'Implemented',
    light: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    dark: 'bg-emerald-900/70 text-emerald-100 border-emerald-700',
  },
};

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function getNowTimeStr(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatReadableDate(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function addDaysToYmd(dateStr: string, offsetDays: number): string {
  const [y, m, d] = String(dateStr || '').split('-').map(Number);
  const base = y && m && d ? new Date(y, m - 1, d) : new Date();
  base.setDate(base.getDate() + offsetDays);
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(
    base.getDate()
  ).padStart(2, '0')}`;
}

function countHabitDays(startStr: string, endStr?: string): number {
  if (!startStr || !endStr) return 30;
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return 30;
  const startDt = new Date(sy, sm - 1, sd);
  const endDt = new Date(ey, em - 1, ed);
  const diff = Math.round((endDt.getTime() - startDt.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  if (!Number.isFinite(diff) || diff < 1) return 1;
  return Math.min(366, diff);
}

function formatShortDayMonth(dateStr: string): string {
  const [y, m, d] = String(dateStr || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  return `${d}/${m}`;
}

function clampImageScale(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return 100;
  return Math.min(100, Math.max(40, Math.round(n)));
}

interface JournalDraftState {
  id?: string;
  section: JournalSectionKey;
  title: string;
  date: string;
  time: string;
  description: string;
  richHtml: string;
  images: string[];
  imagePositions: Record<string, 'top' | 'bottom'>;
  imageScales: Record<string, number>;
  pinned: boolean;
  favourite: boolean;
  completed: boolean;
  ideaStatus: PlannerJournalIdeaStatus;
  habitKind: PlannerJournalHabitKind;
  habitBenefits: string;
  habitEffects: string;
  habitFeelings: string;
  habitActionPlan: string;
  habitTrackStartDate: string;
  habitTrackEndDate: string;
  habitCompletedDates: Record<string, boolean>;
}

export default function PlannerJournalSection({
  userId,
  token,
  items,
  initialSection,
  initialDate,
  onBackHome,
  onSaveItem,
  onDeleteItem,
}: Props) {
  const { t } = usePlannerLang();
  const [notebookMode, setNotebookMode] = useState<'simple' | 'excel'>('simple');
  const [viewMode, setViewMode] = useState<JournalViewMode>(initialSection || 'hub');
  const [habitTab, setHabitTab] = useState<PlannerJournalHabitKind>('good');
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // Load persisted light/dark preference for Journal
  useEffect(() => {
    try {
      const saved = localStorage.getItem('lp_journal_theme');
      if (saved === 'dark') setDarkMode(true);
    } catch {}
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('lp_journal_theme', next ? 'dark' : 'light');
      } catch {}
      return next;
    });
  };

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDate, setFilterDate] = useState(initialDate || '');
  const [filterMonth, setFilterMonth] = useState('all'); // YYYY-MM
  const [filterYear, setFilterYear] = useState('all'); // YYYY
  const [filterChip, setFilterChip] = useState<'all' | 'pinned' | 'favourite' | 'completed' | 'pending'>('all');
  const [filterIdeaStatus, setFilterIdeaStatus] = useState<'all' | PlannerJournalIdeaStatus>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  // Calendar view state
  const [calMonthDate, setCalMonthDate] = useState<Date>(() => {
    const base = initialDate ? new Date(`${initialDate}T00:00:00`) : new Date();
    return Number.isNaN(base.getTime()) ? new Date() : new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const [calSelectedDate, setCalSelectedDate] = useState<string>(initialDate || getTodayStr());

  // Modals: Editor, Reader, Delete Confirm, Image Preview
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<JournalDraftState | null>(null);
  const [draftRestoredNotice, setDraftRestoredNotice] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [savingManual, setSavingManual] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'local' | 'saving' | 'saved' | 'error'>('idle');
  const [autoSaveTimeLabel, setAutoSaveTimeLabel] = useState('');
  const [readingItem, setReadingItem] = useState<PlannerItem | null>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<PlannerItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState<number>(100);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cloudSavingRef = useRef(false);
  const lastSavedSignatureRef = useRef('');

  // Extract all journal items for this user
  const journalItems = useMemo(() => {
    return items.filter((it) => it.itemType === 'journal');
  }, [items]);

  // Keep reading modal synced after edits/checkbox toggles
  useEffect(() => {
    if (!readingItem) return;
    const fresh = journalItems.find((x) => x.id === readingItem.id);
    if (fresh) setReadingItem(fresh);
  }, [journalItems, readingItem]);

  const getSection = (it: PlannerItem): JournalSectionKey => {
    const s = String(it.data?.section || 'thoughts').toLowerCase();
    if (s === 'ideas' || s === 'habits' || s === 'notebook') return s;
    return 'thoughts';
  };

  const getEntryDate = (it: PlannerItem): string => {
    const raw = String(it.data?.date || it.createdAt || '').slice(0, 10);
    return raw || getTodayStr();
  };

  const getEntryTime = (it: PlannerItem): string => {
    return String(it.data?.time || '07:00');
  };

  const getEntryImages = (it: PlannerItem): string[] => {
    if (Array.isArray(it.data?.images)) {
      return it.data.images.filter((u: unknown): u is string => typeof u === 'string' && Boolean(u.trim()));
    }
    if (typeof it.data?.imageUrl === 'string' && it.data.imageUrl.trim()) {
      return [it.data.imageUrl.trim()];
    }
    return [];
  };

  const getShortDescription = (it: PlannerItem): string => {
    const desc = String(it.data?.description || '').trim();
    if (desc) return desc;
    const html = String(it.data?.richHtml || '').trim();
    return stripHtmlToText(html);
  };

  // Counts per section
  const counts = useMemo(() => {
    let thoughts = 0;
    let ideas = 0;
    let habits = 0;
    let habitsGood = 0;
    let habitsBad = 0;
    let notebook = 0;
    for (const it of journalItems) {
      const sec = getSection(it);
      if (sec === 'thoughts') thoughts += 1;
      else if (sec === 'ideas') ideas += 1;
      else if (sec === 'habits') {
        habits += 1;
        if (it.data?.habitKind === 'bad') habitsBad += 1;
        else habitsGood += 1;
      } else if (sec === 'notebook') notebook += 1;
    }
    return { thoughts, ideas, habits, habitsGood, habitsBad, notebook, total: journalItems.length };
  }, [journalItems]);

  // Distinct years & months for filter dropdowns
  const { yearOptions, monthOptions } = useMemo(() => {
    const years = new Set<string>();
    const months = new Set<string>();
    for (const it of journalItems) {
      const d = getEntryDate(it);
      if (d.length >= 7) {
        years.add(d.slice(0, 4));
        months.add(d.slice(0, 7));
      }
    }
    return {
      yearOptions: Array.from(years).sort((a, b) => b.localeCompare(a)),
      monthOptions: Array.from(months).sort((a, b) => b.localeCompare(a)),
    };
  }, [journalItems]);

  // Apply section, habit tab, search, date/month/year, chips, and sort
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = journalItems.filter((it) => {
      const sec = getSection(it);
      if (viewMode === 'hub') {
        return false;
      } else if (viewMode === 'calendar') {
        if (calSelectedDate && getEntryDate(it) !== calSelectedDate) return false;
      } else {
        if (sec !== viewMode) return false;
        if (sec === 'notebook' && it.data?.notebookMode === 'excel') return false;
        if (sec === 'habits') {
          const kind = it.data?.habitKind === 'bad' ? 'bad' : 'good';
          if (kind !== habitTab) return false;
        }
      }

      if (viewMode === 'ideas' && filterIdeaStatus !== 'all') {
        const st = (it.data?.ideaStatus || 'new_idea') as PlannerJournalIdeaStatus;
        if (st !== filterIdeaStatus) return false;
      }

      const dt = getEntryDate(it);
      if (filterDate && dt !== filterDate) return false;
      if (filterMonth !== 'all' && !dt.startsWith(filterMonth)) return false;
      if (filterYear !== 'all' && !dt.startsWith(filterYear)) return false;

      if (filterChip === 'pinned' && !it.data?.pinned) return false;
      if (filterChip === 'favourite' && !it.data?.favourite) return false;
      if (filterChip === 'completed' && !it.data?.completed) return false;
      if (filterChip === 'pending' && it.data?.completed) return false;

      if (q) {
        const haystack = [
          it.title,
          getShortDescription(it),
          it.data?.habitBenefits,
          it.data?.habitEffects,
          it.data?.habitFeelings,
          it.data?.habitActionPlan,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      // Always float pinned entries first inside section & hub lists
      const pinDiff = Number(Boolean(b.data?.pinned)) - Number(Boolean(a.data?.pinned));
      if (pinDiff !== 0) return pinDiff;
      const keyA = `${getEntryDate(a)} ${getEntryTime(a)} ${a.createdAt || ''}`;
      const keyB = `${getEntryDate(b)} ${getEntryTime(b)} ${b.createdAt || ''}`;
      return sortOrder === 'newest' ? keyB.localeCompare(keyA) : keyA.localeCompare(keyB);
    });
  }, [
    journalItems,
    viewMode,
    calSelectedDate,
    habitTab,
    filterIdeaStatus,
    filterDate,
    filterMonth,
    filterYear,
    filterChip,
    searchQuery,
    sortOrder,
  ]);

  // Calendar day map for colored dots
  const entriesByDate = useMemo(() => {
    const map = new Map<string, { thoughts: number; ideas: number; habits: number; notebook: number }>();
    for (const it of journalItems) {
      const d = getEntryDate(it);
      const sec = getSection(it);
      const cur = map.get(d) || { thoughts: 0, ideas: 0, habits: 0, notebook: 0 };
      cur[sec] += 1;
      map.set(d, cur);
    }
    return map;
  }, [journalItems]);

  const draftStorageKey = useCallback(
    (section: JournalSectionKey) => `lp_journal_draft_${userId}_${section}`,
    [userId]
  );

  const makePayloadFromDraft = useCallback((d: JournalDraftState) => {
    const cleanHtml = d.section === 'notebook' ? sanitizeJournalHtml(d.richHtml) : '';
    const desc =
      d.section === 'notebook'
        ? stripHtmlToText(cleanHtml) || d.description.trim()
        : d.description.trim();

    const title = d.title.trim();
    return {
      id: d.id,
      itemType: 'journal' as PlannerItemType,
      title,
      category: SECTION_META[d.section].title,
      data: {
        section: d.section,
        date: d.date || getTodayStr(),
        time: d.time || getNowTimeStr(),
        description: desc,
        images: d.images,
        imagePositions: d.imagePositions,
        imageScales: d.imageScales,
        pinned: d.pinned,
        favourite: d.favourite,
        completed: d.completed,
        ...(d.section === 'ideas' ? { ideaStatus: d.ideaStatus } : {}),
        ...(d.section === 'habits'
          ? {
              habitKind: d.habitKind,
              habitBenefits: d.habitBenefits.trim(),
              habitEffects: d.habitEffects.trim(),
              habitFeelings: d.habitFeelings.trim(),
              habitActionPlan: d.habitActionPlan.trim(),
              habitTrackStartDate: d.date || d.habitTrackStartDate || getTodayStr(),
              habitTrackEndDate:
                d.habitTrackEndDate ||
                addDaysToYmd(d.date || d.habitTrackStartDate || getTodayStr(), 29),
              habitCompletedDates: d.habitCompletedDates || {},
            }
          : {}),
        ...(d.section === 'notebook' ? { richHtml: cleanHtml } : {}),
      },
    };
  }, []);

  const draftSignature = (d: JournalDraftState): string =>
    JSON.stringify({
      section: d.section,
      title: d.title.trim(),
      date: d.date,
      time: d.time,
      description: d.description,
      richHtml: d.richHtml,
      images: d.images,
      imagePositions: d.imagePositions,
      imageScales: d.imageScales,
      pinned: d.pinned,
      favourite: d.favourite,
      completed: d.completed,
      ideaStatus: d.ideaStatus,
      habitKind: d.habitKind,
      habitBenefits: d.habitBenefits,
      habitEffects: d.habitEffects,
      habitFeelings: d.habitFeelings,
      habitActionPlan: d.habitActionPlan,
      habitTrackStartDate: d.habitTrackStartDate,
      habitTrackEndDate: d.habitTrackEndDate,
      habitCompletedDates: d.habitCompletedDates,
    });

  // Open new entry composer (with automatic local draft restore)
  const openNewComposer = (section: JournalSectionKey, presetDate?: string) => {
    setUploadError('');
    setDraftRestoredNotice(false);
    setAutoSaveStatus('idle');
    setAutoSaveTimeLabel('');

    const startD = presetDate || getTodayStr();
    const fallback: JournalDraftState = {
      section,
      title: '',
      date: startD,
      time: getNowTimeStr(),
      description: '',
      richHtml: '',
      images: [],
      imagePositions: {},
      imageScales: {},
      pinned: false,
      favourite: false,
      completed: false,
      ideaStatus: 'new_idea',
      habitKind: section === 'habits' ? habitTab : 'good',
      habitBenefits: '',
      habitEffects: '',
      habitFeelings: '',
      habitActionPlan: '',
      habitTrackStartDate: startD,
      habitTrackEndDate: addDaysToYmd(startD, 29),
      habitCompletedDates: {},
    };

    try {
      const raw = localStorage.getItem(draftStorageKey(section));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<JournalDraftState>;
        if (!parsed.id && (parsed.title || parsed.description || parsed.richHtml || parsed.images?.length)) {
          const restored: JournalDraftState = {
            ...fallback,
            ...parsed,
            section,
            date: presetDate || parsed.date || getTodayStr(),
            habitKind: section === 'habits' ? parsed.habitKind || habitTab : 'good',
          };
          lastSavedSignatureRef.current = '';
          setDraft(restored);
          setDraftRestoredNotice(true);
          setEditorOpen(true);
          return;
        }
      }
    } catch {}

    lastSavedSignatureRef.current = draftSignature(fallback);
    setDraft(fallback);
    setEditorOpen(true);
  };

  // Open existing entry for editing
  const openEditComposer = (it: PlannerItem) => {
    const sec = getSection(it);
    const loaded: JournalDraftState = {
      id: it.id,
      section: sec,
      title: it.title || '',
      date: getEntryDate(it),
      time: getEntryTime(it),
      description: String(it.data?.description || ''),
      richHtml: String(it.data?.richHtml || ''),
      images: getEntryImages(it),
      imagePositions:
        it.data?.imagePositions && typeof it.data.imagePositions === 'object'
          ? { ...(it.data.imagePositions as Record<string, 'top' | 'bottom'>) }
          : {},
      imageScales:
        it.data?.imageScales && typeof it.data.imageScales === 'object'
          ? { ...(it.data.imageScales as Record<string, number>) }
          : {},
      pinned: Boolean(it.data?.pinned),
      favourite: Boolean(it.data?.favourite),
      completed: Boolean(it.data?.completed),
      ideaStatus: (it.data?.ideaStatus || 'new_idea') as PlannerJournalIdeaStatus,
      habitKind: it.data?.habitKind === 'bad' ? 'bad' : 'good',
      habitBenefits: String(it.data?.habitBenefits || ''),
      habitEffects: String(it.data?.habitEffects || ''),
      habitFeelings: String(it.data?.habitFeelings || ''),
      habitActionPlan: String(it.data?.habitActionPlan || ''),
      habitTrackStartDate: String(it.data?.habitTrackStartDate || getEntryDate(it) || getTodayStr()),
      habitTrackEndDate: String(
        it.data?.habitTrackEndDate ||
          addDaysToYmd(String(it.data?.habitTrackStartDate || getEntryDate(it) || getTodayStr()), 29)
      ),
      habitCompletedDates:
        it.data?.habitCompletedDates && typeof it.data.habitCompletedDates === 'object'
          ? { ...(it.data.habitCompletedDates as Record<string, boolean>) }
          : {},
    };
    lastSavedSignatureRef.current = draftSignature(loaded);
    setUploadError('');
    setDraftRestoredNotice(false);
    setAutoSaveStatus('idle');
    setAutoSaveTimeLabel('');
    setDraft(loaded);
    setEditorOpen(true);
  };

  // Clear local draft helper
  const clearLocalDraft = useCallback(
    (section: JournalSectionKey) => {
      try {
        localStorage.removeItem(draftStorageKey(section));
      } catch {}
    },
    [draftStorageKey]
  );

  // Automatic local draft save (400ms) + Automatic Cloud Auto-Save (1200ms) while editing
  useEffect(() => {
    if (!editorOpen || !draft) return;

    const currentSig = draftSignature(draft);
    if (currentSig === lastSavedSignatureRef.current) return;

    const localTimer = setTimeout(() => {
      if (!draft.id) {
        try {
          localStorage.setItem(draftStorageKey(draft.section), JSON.stringify(draft));
          setAutoSaveStatus((cur) => (cur === 'saving' ? cur : 'local'));
        } catch {}
      }
    }, 350);

    const cloudTimer = setTimeout(async () => {
      if (cloudSavingRef.current || uploadingImage) return;
      if (draft.title.trim().length < 2) return;
      // Only auto-create in cloud once some body text or images exist, or always auto-update existing entry
      const hasBody =
        Boolean(draft.description.trim()) ||
        Boolean(stripHtmlToText(draft.richHtml)) ||
        draft.images.length > 0 ||
        Boolean(draft.habitBenefits.trim()) ||
        Boolean(draft.habitEffects.trim());
      if (!draft.id && !hasBody) return;

      cloudSavingRef.current = true;
      setAutoSaveStatus('saving');
      try {
        const payload = makePayloadFromDraft(draft);
        const saved = await onSaveItem({ ...payload, silent: true });
        if (saved?.id) {
          lastSavedSignatureRef.current = currentSig;
          clearLocalDraft(draft.section);
          setDraft((prev) => (prev ? { ...prev, id: saved.id } : prev));
          setAutoSaveStatus('saved');
          setAutoSaveTimeLabel(getNowTimeStr());
        } else {
          setAutoSaveStatus('error');
        }
      } catch {
        setAutoSaveStatus('error');
      } finally {
        cloudSavingRef.current = false;
      }
    }, 1200);

    return () => {
      clearTimeout(localTimer);
      clearTimeout(cloudTimer);
    };
  }, [editorOpen, draft, uploadingImage, draftStorageKey, makePayloadFromDraft, clearLocalDraft, onSaveItem]);

  // Multi-image upload into Bunny Storage (`planner-journal`)
  const handleUploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !draft) return;
    setUploadError('');
    setUploadingImage(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const optimized = await compressPlannerImage(file, {
          maxDimension: 1280,
          targetBytes: 240 * 1024,
        });
        const form = new FormData();
        form.append('file', optimized);
        form.append('folder', 'planner-journal');
        const res = await fetch('/api/planner/upload', {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: 'include',
          body: form,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success || !json.url) {
          setUploadError(json?.error || `Could not upload image (HTTP ${res.status}).`);
          continue;
        }
        uploadedUrls.push(String(json.url));
      }
      if (uploadedUrls.length > 0) {
        setDraft((prev) => {
          if (!prev) return prev;
          const nextPositions = { ...prev.imagePositions };
          const nextScales = { ...prev.imageScales };
          for (const url of uploadedUrls) {
            if (!nextPositions[url]) nextPositions[url] = 'top';
            if (!nextScales[url]) nextScales[url] = 100;
          }
          return {
            ...prev,
            images: [...prev.images, ...uploadedUrls],
            imagePositions: nextPositions,
            imageScales: nextScales,
          };
        });
      }
    } catch {
      setUploadError('Network error while uploading image.');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleManualSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.title.trim()) {
      setUploadError('Please enter a heading / title before saving.');
      return;
    }
    setSavingManual(true);
    try {
      const payload = makePayloadFromDraft(draft);
      const saved = await onSaveItem(payload);
      if (saved) {
        clearLocalDraft(draft.section);
        lastSavedSignatureRef.current = draftSignature(draft);
        if (draft.section === 'habits') {
          setHabitTab(draft.habitKind);
        }
        setEditorOpen(false);
        setDraft(null);
      }
    } finally {
      setSavingManual(false);
    }
  };

  const toggleItemFlag = async (
    it: PlannerItem,
    field: 'completed' | 'pinned' | 'favourite'
  ) => {
    const nextVal = !Boolean(it.data?.[field]);
    const saved = await onSaveItem({
      id: it.id,
      itemType: 'journal',
      title: it.title,
      category: it.category,
      data: {
        ...(it.data || {}),
        [field]: nextVal,
      },
    });
    if (saved && readingItem?.id === it.id) {
      setReadingItem(saved);
    }
  };

  const toggleHabitTodayCheck = async (it: PlannerItem, targetDate: string) => {
    const todayStr = getTodayStr();
    if (targetDate !== todayStr) return; // Strictly open for today's 24-hour window only
    const prevMap =
      it.data?.habitCompletedDates && typeof it.data.habitCompletedDates === 'object'
        ? { ...(it.data.habitCompletedDates as Record<string, boolean>) }
        : {};
    const nextDone = !Boolean(prevMap[todayStr]);
    if (nextDone) {
      prevMap[todayStr] = true;
    } else {
      delete prevMap[todayStr];
    }
    const saved = await onSaveItem({
      id: it.id,
      itemType: 'journal',
      title: it.title,
      category: it.category,
      data: {
        ...(it.data || {}),
        habitTrackStartDate: it.data?.habitTrackStartDate || getEntryDate(it) || todayStr,
        habitCompletedDates: prevMap,
      },
    });
    if (saved && readingItem?.id === it.id) {
      setReadingItem(saved);
    }
  };

  const startNextHabit30Days = async (it: PlannerItem) => {
    const todayStr = getTodayStr();
    const prevStart = String(it.data?.habitTrackStartDate || getEntryDate(it) || todayStr);
    const totalDays = countHabitDays(prevStart, it.data?.habitTrackEndDate);
    const nextEnd = addDaysToYmd(todayStr, totalDays - 1);
    const saved = await onSaveItem({
      id: it.id,
      itemType: 'journal',
      title: it.title,
      category: it.category,
      data: {
        ...(it.data || {}),
        habitTrackStartDate: todayStr,
        habitTrackEndDate: nextEnd,
      },
    });
    if (saved && readingItem?.id === it.id) {
      setReadingItem(saved);
    }
  };

  const renderHabit30DayTracker = (it: PlannerItem) => {
    const todayStr = getTodayStr();
    const startDate = String(it.data?.habitTrackStartDate || getEntryDate(it) || todayStr);
    const endDate = String(it.data?.habitTrackEndDate || addDaysToYmd(startDate, 29));
    const totalDays = countHabitDays(startDate, endDate);
    const completedMap =
      it.data?.habitCompletedDates && typeof it.data.habitCompletedDates === 'object'
        ? (it.data.habitCompletedDates as Record<string, boolean>)
        : {};

    const days = Array.from({ length: totalDays }, (_, idx) => {
      const dateStr = addDaysToYmd(startDate, idx);
      const isDone = Boolean(completedMap[dateStr]);
      const isToday = dateStr === todayStr;
      const isPast = dateStr < todayStr;
      return { dayNum: idx + 1, dateStr, isDone, isToday, isPast };
    });

    const doneCount = days.filter((d) => d.isDone).length;
    const missedCount = days.filter((d) => !d.isDone && d.isPast).length;
    const todayBox = days.find((d) => d.isToday);
    const cycleEnded = days[days.length - 1].dateStr < todayStr;

    return (
      <div
        className={`rounded-2xl border p-3 space-y-2.5 min-w-0 w-full ${
          darkMode ? 'bg-slate-900/75 border-slate-700' : 'bg-white/95 border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-extrabold flex flex-wrap items-center gap-1.5">
              <span>{totalDays}-Day Habit Tracker</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-extrabold">
                {doneCount}/{totalDays} Done
              </span>
              {missedCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold">
                  {missedCount} Missed
                </span>
              )}
            </div>
            <div className={`text-[10px] font-medium ${subText}`}>
              {getEntryTime(it) ? `Time: ${getEntryTime(it)} • ` : ''}
              {formatReadableDate(startDate)} → {formatReadableDate(endDate)} • Today open for 24h
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {todayBox && (
              <button
                type="button"
                onClick={() => toggleHabitTodayCheck(it, todayStr)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                  todayBox.isDone
                    ? 'bg-emerald-600 border-emerald-700 text-white'
                    : 'bg-yellow-100 hover:bg-yellow-200 border-yellow-400 text-amber-950 ring-1 ring-yellow-400'
                }`}
                title="Today window is open for 24 hours — click to mark today's habit done"
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>{todayBox.isDone ? t('journal.todayDone') : t('journal.checkToday')}</span>
              </button>
            )}
            {cycleEnded && (
              <button
                type="button"
                onClick={() => startNextHabit30Days(it)}
                className="px-2.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold cursor-pointer"
              >
                Start Next {totalDays} Days
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto flex-nowrap py-1 px-0.5 scroll-smooth [scrollbar-width:thin]">
          {days.map((day) => {
            const boxStyle = day.isDone
              ? 'bg-emerald-500 border-emerald-600 text-white'
              : day.isPast
              ? 'bg-rose-500 border-rose-600 text-white cursor-not-allowed'
              : day.isToday
              ? 'bg-yellow-100 border-yellow-400 text-amber-950 ring-2 ring-amber-400 hover:bg-yellow-200 cursor-pointer'
              : darkMode
              ? 'bg-yellow-950/60 border-yellow-500/60 text-yellow-100 cursor-not-allowed'
              : 'bg-[#FEF9C3]/80 border-[#FDE047] text-amber-900 cursor-not-allowed';

            const tooltip = day.isDone
              ? `Day ${day.dayNum} (${day.dateStr}): Completed`
              : day.isPast
              ? `Day ${day.dayNum} (${day.dateStr}): Pending / Missed (24h window closed)`
              : day.isToday
              ? `Day ${day.dayNum} (${day.dateStr}): Today — open for 24h, click to mark done`
              : `Day ${day.dayNum} (${day.dateStr}): Yet to complete`;

            return (
              <button
                key={day.dateStr}
                type="button"
                disabled={!day.isToday}
                onClick={() => day.isToday && toggleHabitTodayCheck(it, day.dateStr)}
                title={tooltip}
                className={`w-12 h-11 shrink-0 rounded-xl border flex flex-col items-center justify-center leading-none transition select-none ${boxStyle}`}
              >
                <div className="flex items-center gap-0.5 text-[10px] font-black">
                  {day.isDone ? (
                    <Check className="w-3 h-3 stroke-[3]" />
                  ) : day.isToday ? (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                  ) : null}
                  <span>{day.dayNum}</span>
                </div>
                <span className="text-[8px] font-semibold opacity-90 mt-0.5">
                  {day.isToday ? 'Today' : formatShortDayMonth(day.dateStr)}
                </span>
              </button>
            );
          })}
        </div>

        <div className={`flex flex-wrap items-center gap-3 text-[10px] font-semibold ${subText}`}>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 border border-emerald-600 inline-block" />
            Done (Green)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 border border-rose-600 inline-block" />
            Pending / Missed (Red)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FEF9C3] border border-[#FDE047] inline-block" />
            Yet to Complete (Light Yellow • Today 24h open)
          </span>
        </div>
      </div>
    );
  };

  const confirmDelete = async () => {
    if (!deleteConfirmItem) return;
    setDeleting(true);
    try {
      await onDeleteItem(deleteConfirmItem.id);
      if (readingItem?.id === deleteConfirmItem.id) {
        setReadingItem(null);
      }
      setDeleteConfirmItem(null);
    } finally {
      setDeleting(false);
    }
  };

  // Calendar grid dates for calMonthDate
  const calendarDays = useMemo(() => {
    const y = calMonthDate.getFullYear();
    const m = calMonthDate.getMonth();
    const firstWeekday = new Date(y, m, 1).getDay();
    const totalDays = new Date(y, m + 1, 0).getDate();
    const cells: Array<{ dateStr: string; dayNum: number; inMonth: boolean }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      const prev = new Date(y, m, -(firstWeekday - 1 - i));
      const str = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}-${String(
        prev.getDate()
      ).padStart(2, '0')}`;
      cells.push({ dateStr: str, dayNum: prev.getDate(), inMonth: false });
    }
    for (let d = 1; d <= totalDays; d += 1) {
      const str = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr: str, dayNum: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const offset = cells.length - firstWeekday - totalDays + 1;
      const next = new Date(y, m + 1, offset);
      const str = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
        next.getDate()
      ).padStart(2, '0')}`;
      cells.push({ dateStr: str, dayNum: next.getDate(), inMonth: false });
    }
    return cells;
  }, [calMonthDate]);

  const currentSectionMeta =
    viewMode !== 'hub' && viewMode !== 'calendar' ? SECTION_META[viewMode] : null;

  const activeTheme: SectionThemeTokens | null = useMemo(() => {
    if (viewMode === 'hub' || viewMode === 'calendar') return null;
    return getEntryThemeTokens(viewMode, viewMode === 'habits' ? habitTab : undefined);
  }, [viewMode, habitTab]);

  // Surface styling tokens (Light vs Dark, carrying active section pastel theme softly inside!)
  const shellBg = activeTheme
    ? darkMode
      ? `${activeTheme.shellDark} text-slate-100`
      : `${activeTheme.shellLight} text-slate-900`
    : darkMode
    ? 'bg-slate-950 text-slate-100 border-slate-800'
    : 'bg-white text-slate-900 border-slate-200';
  const subText = darkMode ? 'text-slate-400' : 'text-slate-600';
  const inputCls = darkMode
    ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder-slate-500'
    : 'bg-white border-slate-300/90 text-slate-900 placeholder-slate-400';

  const splitImagesByPosition = (it: PlannerItem) => {
    const imgs = getEntryImages(it);
    const posMap =
      it.data?.imagePositions && typeof it.data.imagePositions === 'object'
        ? (it.data.imagePositions as Record<string, 'top' | 'bottom'>)
        : {};
    const scaleMap =
      it.data?.imageScales && typeof it.data.imageScales === 'object'
        ? (it.data.imageScales as Record<string, number>)
        : {};
    const topImages: string[] = [];
    const bottomImages: string[] = [];
    for (const url of imgs) {
      if (posMap[url] === 'bottom') bottomImages.push(url);
      else topImages.push(url);
    }
    return { topImages, bottomImages, scaleMap };
  };

  const renderImageGrid = (
    urls: string[],
    title: string,
    scaleMap: Record<string, number> = {}
  ) => {
    if (urls.length === 0) return null;
    return (
      <div className={`grid gap-2 ${urls.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {urls.map((url, idx) => {
          const pct = clampImageScale(scaleMap[url]);
          return (
            <button
              key={`${url}-${idx}`}
              type="button"
              onClick={() => {
                setLightboxZoom(100);
                setLightboxImage(url);
              }}
              className="aspect-video w-full rounded-xl overflow-hidden border border-slate-300/60 bg-slate-900 cursor-pointer hover:ring-2 hover:ring-teal-500 transition flex items-center justify-center"
              title="Click to preview & zoom"
            >
              <img
                src={url}
                alt={`${title} ${idx + 1}`}
                style={{ transform: `scale(${pct / 100})` }}
                className="w-full h-full object-contain transition-transform duration-150"
              />
            </button>
          );
        })}
      </div>
    );
  };

  const renderEntryCard = (it: PlannerItem) => {
    const sec = getSection(it);
    const meta = SECTION_META[sec];
    const SecIcon = meta.icon;
    const isChecked = Boolean(it.data?.completed);
    const isPinned = Boolean(it.data?.pinned);
    const isFav = Boolean(it.data?.favourite);
    const { topImages, bottomImages, scaleMap } = splitImagesByPosition(it);
    const dt = getEntryDate(it);
    const tm = getEntryTime(it);
    const shortDesc = getShortDescription(it);
    const habitKind: PlannerJournalHabitKind = it.data?.habitKind === 'bad' ? 'bad' : 'good';
    const ideaSt = (it.data?.ideaStatus || 'new_idea') as PlannerJournalIdeaStatus;
    const entryTheme = getEntryThemeTokens(sec, habitKind);

    return (
      <div
        key={it.id}
        className={`rounded-2xl border p-4 transition shadow-2xs space-y-3 min-w-0 ${
          sec === 'habits' ? 'lg:col-span-2' : ''
        } ${darkMode ? entryTheme.cardDark : entryTheme.cardLight} ${
          isChecked ? 'ring-2 ring-emerald-400/70' : ''
        }`}
      >
        {/* Upper Side Images (fixed 16:9 card box, adjustable zoom <= 100%) */}
        {renderImageGrid(topImages, it.title, scaleMap)}

        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {/* Light-green Square Checkbox */}
            <button
              type="button"
              onClick={() => toggleItemFlag(it, 'completed')}
              title={isChecked ? 'Mark pending' : 'Mark reviewed / completed'}
              style={{
                width: '24px',
                height: '24px',
                minWidth: '24px',
                minHeight: '24px',
                padding: 0,
                borderRadius: '6px',
                border: isChecked ? '2px solid #16a34a' : '2px solid #4ade80',
                backgroundColor: isChecked ? '#bbf7d0' : '#f0fdf4',
                color: isChecked ? '#15803d' : 'rgba(22, 163, 74, 0.42)',
              }}
              className="mt-0.5 flex items-center justify-center shrink-0 cursor-pointer transition shadow-xs"
            >
              <Check className="w-4 h-4 stroke-[3]" />
            </button>

            <div
              onClick={() => setReadingItem(it)}
              className="min-w-0 flex-1 cursor-pointer space-y-1"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                    darkMode ? meta.badgeDark : meta.badgeLight
                  }`}
                >
                  <SecIcon className="w-3 h-3" />
                  <span>{meta.title}</span>
                </span>

                {sec === 'habits' && (
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                      habitKind === 'bad'
                        ? darkMode
                          ? 'bg-rose-900/70 text-rose-100 border-rose-700'
                          : 'bg-rose-100 text-rose-900 border-rose-300'
                        : darkMode
                        ? 'bg-emerald-900/70 text-emerald-100 border-emerald-700'
                        : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    }`}
                  >
                    {habitKind === 'bad' ? 'My New Habit' : 'Good Habit'}
                  </span>
                )}

                {sec === 'ideas' && (
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                      darkMode ? IDEA_STATUS_LABELS[ideaSt].dark : IDEA_STATUS_LABELS[ideaSt].light
                    }`}
                  >
                    {IDEA_STATUS_LABELS[ideaSt].label}
                  </span>
                )}

                {isPinned && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-extrabold">
                    <Pin className="w-2.5 h-2.5" /> Pinned
                  </span>
                )}

                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${subText}`}>
                  <Calendar className="w-3 h-3" />
                  {formatReadableDate(dt)}
                </span>
                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${subText}`}>
                  <Clock className="w-3 h-3" />
                  {tm}
                </span>
              </div>

              <h3
                className={`text-sm sm:text-base font-extrabold leading-snug ${
                  isChecked ? 'line-through opacity-70' : ''
                }`}
              >
                {it.title}
              </h3>

              {shortDesc && (
                <p className={`text-xs sm:text-sm line-clamp-2 leading-relaxed ${subText}`}>
                  {shortDesc}
                </p>
              )}

              {/* Habit structured preview pills */}
              {sec === 'habits' && (
                <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                  {habitKind === 'good' && it.data?.habitBenefits && (
                    <span
                      className={`px-2.5 py-1 rounded-lg border font-medium line-clamp-1 ${
                        darkMode
                          ? 'bg-emerald-950/60 border-emerald-800 text-emerald-200'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      }`}
                    >
                      ✨ Benefits: {it.data.habitBenefits}
                    </span>
                  )}
                  {habitKind === 'bad' && it.data?.habitEffects && (
                    <span
                      className={`px-2.5 py-1 rounded-lg border font-medium line-clamp-1 ${
                        darkMode
                          ? 'bg-rose-950/60 border-rose-800 text-rose-200'
                          : 'bg-rose-50 border-rose-200 text-rose-900'
                      }`}
                    >
                      ⚠️ Effects: {it.data.habitEffects}
                    </span>
                  )}
                  {habitKind === 'bad' && it.data?.habitActionPlan && (
                    <span
                      className={`px-2.5 py-1 rounded-lg border font-medium line-clamp-1 ${
                        darkMode
                          ? 'bg-slate-800 border-slate-700 text-slate-200'
                          : 'bg-slate-100 border-slate-200 text-slate-800'
                      }`}
                    >
                      🛠️ Plan: {it.data.habitActionPlan}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Action toolbar: Pin, Favourite, View, Edit, Delete */}
          <div className="flex flex-wrap items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => toggleItemFlag(it, 'pinned')}
              className={`p-1.5 rounded-xl transition cursor-pointer ${
                isPinned
                  ? 'bg-teal-600 text-white'
                  : darkMode
                  ? 'text-slate-400 hover:bg-slate-800 hover:text-teal-300'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-teal-700'
              }`}
              title={isPinned ? 'Unpin entry' : 'Pin entry'}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => toggleItemFlag(it, 'favourite')}
              className={`p-1.5 rounded-xl transition cursor-pointer ${
                isFav
                  ? 'bg-amber-400/20 text-amber-500'
                  : darkMode
                  ? 'text-slate-400 hover:bg-slate-800 hover:text-amber-400'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-amber-500'
              }`}
              title={isFav ? 'Remove favourite' : 'Mark favourite'}
            >
              <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setReadingItem(it)}
              className={`p-1.5 rounded-xl transition cursor-pointer ${
                darkMode
                  ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-800'
              }`}
              title="Read full entry"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => openEditComposer(it)}
              className={`p-1.5 rounded-xl transition cursor-pointer ${
                darkMode
                  ? 'text-slate-400 hover:bg-slate-800 hover:text-teal-300'
                  : 'text-slate-500 hover:bg-teal-50 hover:text-teal-700'
              }`}
              title="Edit entry"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteConfirmItem(it)}
              className={`p-1.5 rounded-xl transition cursor-pointer ${
                darkMode
                  ? 'text-slate-400 hover:bg-rose-950/60 hover:text-rose-300'
                  : 'text-slate-400 hover:bg-rose-50 hover:text-rose-600'
              }`}
              title="Delete entry"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 30-Day Habit Tracker with Today 24h Check Window (Every habit in Good & My New Habits) */}
        {sec === 'habits' && renderHabit30DayTracker(it)}

        {/* Bottom Images */}
        {bottomImages.length > 0 && (
          <div className="pt-1">{renderImageGrid(bottomImages, it.title, scaleMap)}</div>
        )}
      </div>
    );
  };

  const sectionTitle = (key: JournalSectionKey) =>
    key === 'thoughts'
      ? t('journal.thoughts')
      : key === 'ideas'
      ? t('journal.ideas')
      : key === 'habits'
      ? t('journal.habits')
      : t('journal.notebook');

  return (
    <div className={`rounded-3xl border p-4 sm:p-6 shadow-xs space-y-5 transition-colors ${shellBg}`}>
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {(viewMode !== 'hub' || onBackHome) && (
            <button
              type="button"
              onClick={() => {
                if (viewMode !== 'hub') {
                  setViewMode('hub');
                } else {
                  onBackHome?.();
                }
              }}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                darkMode
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
              title={viewMode !== 'hub' ? 'Back to My Journal' : 'Back to Home'}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
              {currentSectionMeta ? (
                <>
                  <currentSectionMeta.icon
                    className={`w-6 h-6 shrink-0 ${activeTheme?.iconColor || 'text-teal-600'}`}
                  />
                  <span className="truncate">{sectionTitle(currentSectionMeta.key)}</span>
                </>
              ) : viewMode === 'calendar' ? (
                <>
                  <Calendar className="w-6 h-6 text-teal-600 shrink-0" />
                  <span>Journal Calendar</span>
                </>
              ) : (
                <span>{t('journal.title')}</span>
              )}
            </h1>
            <p className={`text-xs sm:text-sm mt-0.5 ${subText}`}>
              {currentSectionMeta
                ? currentSectionMeta.subtitle
                : viewMode === 'calendar'
                ? 'Select any date to view or write Thoughts, Ideas, Habits and Notes.'
                : 'A personal space for your thoughts, ideas, habits and learning.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {viewMode !== 'hub' && viewMode !== 'calendar' && (
            <button
              type="button"
              onClick={() => openNewComposer(viewMode)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-xs cursor-pointer ${
                activeTheme ? activeTheme.accentBtn : 'bg-[#166235] hover:bg-[#0f4c28] text-white'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>{t('journal.addEntry')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleDarkMode}
            className={`p-2 rounded-xl border transition cursor-pointer ${
              darkMode
                ? 'border-slate-700 bg-slate-900 text-amber-300 hover:bg-slate-800'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setViewMode((v) => (v === 'calendar' ? 'hub' : 'calendar'))}
            className={`p-2 rounded-xl border transition cursor-pointer ${
              viewMode === 'calendar'
                ? 'border-teal-600 bg-teal-600 text-white'
                : darkMode
                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
            title="Calendar-based Journal View"
          >
            <Calendar className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* HUB DASHBOARD: 4 Clean Clickable Cards Only (2x2 Grid on Mobile/Tab/Laptop/Desktop) */}
      {viewMode === 'hub' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
          {(['thoughts', 'ideas', 'habits', 'notebook'] as JournalSectionKey[]).map((key) => {
            const meta = SECTION_META[key];
            const Icon = meta.icon;
            const countVal =
              key === 'thoughts'
                ? counts.thoughts
                : key === 'ideas'
                ? counts.ideas
                : key === 'habits'
                ? counts.habits
                : counts.notebook;

            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFilterChip('all');
                  setFilterDate('');
                  setViewMode(key);
                }}
                className={`rounded-3xl border p-5 sm:p-6 text-left transition active:scale-[0.99] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 ${
                  darkMode ? meta.hubDark : meta.hubLight
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <Icon className={`w-7 h-7 ${darkMode ? meta.iconBoxDark : meta.iconBoxLight}`} />
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${
                      darkMode ? meta.badgeDark : meta.badgeLight
                    }`}
                  >
                    {countVal} {countVal === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                    {sectionTitle(meta.key)}
                  </h2>
                  <p className={`text-xs sm:text-sm mt-1 ${subText}`}>{meta.subtitle}</p>
                  {key === 'habits' && (counts.habitsGood > 0 || counts.habitsBad > 0) && (
                    <div className="flex flex-wrap gap-1.5 mt-2 text-[10px] font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300">
                        {t('journal.goodHabits')}: {counts.habitsGood}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-600/15 text-rose-700 dark:text-rose-300">
                        {t('journal.newHabits')}: {counts.habitsBad}
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* HABITS HEADER TABS (Good Habits = Green Theme | Bad Habits = Red Theme) */}
      {viewMode === 'habits' && (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setHabitTab('good')}
            className={`py-3 px-4 rounded-2xl border-2 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
              habitTab === 'good'
                ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                : darkMode
                ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200 hover:bg-emerald-900/50'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
            }`}
          >
            <Sprout className="w-4 h-4" />
            <span>{t('journal.goodHabits')} ({counts.habitsGood})</span>
          </button>

          <button
            type="button"
            onClick={() => setHabitTab('bad')}
            className={`py-3 px-4 rounded-2xl border-2 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
              habitTab === 'bad'
                ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                : darkMode
                ? 'bg-rose-950/40 border-rose-800 text-rose-200 hover:bg-rose-900/50'
                : 'bg-rose-50 border-rose-200 text-rose-900 hover:bg-rose-100'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>{t('journal.newHabits')} ({counts.habitsBad})</span>
          </button>
        </div>
      )}

      {/* CALENDAR VIEW */}
      {viewMode === 'calendar' && (
        <div
          className={`rounded-2xl border p-3.5 sm:p-5 space-y-4 ${
            darkMode ? 'border-slate-800 bg-slate-900/70' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setCalMonthDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
              }
              className={`p-2 rounded-xl border cursor-pointer ${
                darkMode ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-sm sm:text-base font-extrabold">
              {calMonthDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
            </div>
            <button
              type="button"
              onClick={() =>
                setCalMonthDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
              }
              className={`p-2 rounded-xl border cursor-pointer ${
                darkMode ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white'
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-extrabold uppercase tracking-wider opacity-70">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell) => {
              const info = entriesByDate.get(cell.dateStr);
              const isSelected = calSelectedDate === cell.dateStr;
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setCalSelectedDate(cell.dateStr)}
                  className={`min-h-[48px] sm:min-h-[58px] rounded-xl p-1.5 border flex flex-col items-center justify-between transition cursor-pointer ${
                    isSelected
                      ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                      : !cell.inMonth
                      ? darkMode
                        ? 'border-slate-800/50 bg-slate-950/30 text-slate-600'
                        : 'border-slate-200/50 bg-white/40 text-slate-400'
                      : darkMode
                      ? 'border-slate-800 bg-slate-900 text-slate-100 hover:border-slate-600'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-teal-300'
                  }`}
                >
                  <span className="text-xs font-extrabold">{cell.dayNum}</span>
                  {info && (
                    <div className="flex flex-wrap justify-center gap-0.5">
                      {info.thoughts > 0 && <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />}
                      {info.ideas > 0 && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                      {info.habits > 0 && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                      {info.notebook > 0 && <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-300/40">
            <span className="text-xs font-extrabold">
              Entries on {formatReadableDate(calSelectedDate)} ({filteredEntries.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(['thoughts', 'ideas', 'habits', 'notebook'] as JournalSectionKey[]).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => openNewComposer(sec, calSelectedDate)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>{SECTION_META[sec].title.replace('My ', '')}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* NOTEBOOK MODE SWITCHER: Simple Notebook | Excel Sheet */}
      {viewMode === 'notebook' && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setNotebookMode('simple')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl border text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              notebookMode === 'simple'
                ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                : 'bg-white text-slate-700 border-purple-200 hover:bg-purple-50'
            }`}
          >
            <NotebookPen className="w-4 h-4" />
            <span>Simple Notebook</span>
          </button>
          <button
            type="button"
            onClick={() => setNotebookMode('excel')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl border text-xs sm:text-sm font-extrabold transition cursor-pointer ${
              notebookMode === 'excel'
                ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel Sheet</span>
          </button>
        </div>
      )}

      {/* EXCEL WORKBOOK STUDIO INSIDE NOTEBOOK */}
      {viewMode === 'notebook' && notebookMode === 'excel' && (
        <JournalExcelSheet
          items={items}
          darkMode={darkMode}
          onSaveItem={onSaveItem}
          onDeleteItem={onDeleteItem}
        />
      )}

      {/* COMMON SEARCH, DATE / MONTH / YEAR FILTER & SORT BAR (Inside sections only) */}
      {viewMode !== 'hub' && viewMode !== 'calendar' && !(viewMode === 'notebook' && notebookMode === 'excel') && (
        <div
          className={`rounded-2xl border p-3 space-y-2.5 ${
            activeTheme
              ? darkMode
                ? activeTheme.panelDark
                : activeTheme.panelLight
              : darkMode
              ? 'border-slate-800 bg-slate-900/60'
              : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
            <div className="relative md:col-span-5">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by heading or description..."
                className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs sm:text-sm ${inputCls}`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 md:col-span-7">
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className={`px-2.5 py-2 rounded-xl border text-xs font-semibold ${inputCls}`}
                title="Filter by exact date"
              />
              {filterDate && (
                <button
                  type="button"
                  onClick={() => setFilterDate('')}
                  className="px-2 py-1.5 rounded-lg bg-rose-100 text-rose-800 text-[11px] font-bold cursor-pointer"
                >
                  Clear Date
                </button>
              )}

              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className={`px-2.5 py-2 rounded-xl border text-xs font-semibold ${inputCls}`}
              >
                <option value="all">All Months</option>
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className={`px-2.5 py-2 rounded-xl border text-xs font-semibold ${inputCls}`}
              >
                <option value="all">All Years</option>
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setSortOrder((s) => (s === 'newest' ? 'oldest' : 'newest'))}
                className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${inputCls}`}
              >
                Sort: {sortOrder === 'newest' ? 'Newest First' : 'Oldest First'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { k: 'all', l: 'All' },
                { k: 'pinned', l: '📌 Pinned' },
                { k: 'favourite', l: '⭐ Favourites' },
                { k: 'pending', l: 'Unchecked' },
                { k: 'completed', l: '✅ Checked' },
              ] as const
            ).map((chip) => (
              <button
                key={chip.k}
                type="button"
                onClick={() => setFilterChip(chip.k)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer ${
                  filterChip === chip.k
                    ? 'bg-teal-700 text-white'
                    : darkMode
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                {chip.l}
              </button>
            ))}

            {viewMode === 'ideas' && (
              <select
                value={filterIdeaStatus}
                onChange={(e) => setFilterIdeaStatus(e.target.value as 'all' | PlannerJournalIdeaStatus)}
                className={`ml-auto px-2.5 py-1 rounded-xl border text-[11px] font-bold ${inputCls}`}
              >
                <option value="all">All Idea Statuses</option>
                {(Object.keys(IDEA_STATUS_LABELS) as PlannerJournalIdeaStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {IDEA_STATUS_LABELS[st].label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* ENTRIES LIST & FLOATING + BUTTON (Only inside sections & calendar, keeping Hub clean) */}
      {viewMode !== 'hub' && !(viewMode === 'notebook' && notebookMode === 'excel') && (
        <>
          {filteredEntries.length === 0 ? (
            <div
              className={`rounded-3xl border border-dashed p-8 text-center space-y-3 ${
                activeTheme
                  ? darkMode
                    ? activeTheme.panelDark
                    : activeTheme.panelLight
                  : darkMode
                  ? 'border-slate-700 bg-slate-900/40'
                  : 'border-slate-300 bg-slate-50/50'
              }`}
            >
              <Sparkles className={`w-8 h-8 mx-auto ${activeTheme?.iconColor || 'text-teal-600'}`} />
              <p className="text-sm font-bold">No journal entries found for this view yet.</p>
              <p className={`text-xs ${subText}`}>
                Tap &ldquo;Add New Entry&rdquo; or the floating + button to record your thoughts, ideas, habits, or notes.
              </p>
              <button
                type="button"
                onClick={() =>
                  openNewComposer(
                    viewMode !== 'calendar' ? viewMode : 'thoughts',
                    viewMode === 'calendar' ? calSelectedDate : undefined
                  )
                }
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  activeTheme ? activeTheme.accentBtn : 'bg-[#166235] hover:bg-[#0f4c28] text-white'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Write First Entry</span>
              </button>
            </div>
          ) : (
            <div
              className={
                viewMode === 'habits'
                  ? 'grid grid-cols-1 gap-3.5'
                  : 'grid grid-cols-1 lg:grid-cols-2 gap-3.5'
              }
            >
              {filteredEntries.map(renderEntryCard)}
            </div>
          )}

          {/* Floating Add (+) Button inside Section */}
          <button
            type="button"
            onClick={() =>
              openNewComposer(
                viewMode !== 'calendar' ? viewMode : 'thoughts',
                viewMode === 'calendar' ? calSelectedDate : undefined
              )
            }
            className={`fixed bottom-20 right-4 lg:bottom-8 lg:right-8 z-30 w-13 h-13 sm:w-14 sm:h-14 rounded-full shadow-xl flex items-center justify-center active:scale-95 transition cursor-pointer ${
              activeTheme ? activeTheme.accentBtn : 'bg-[#166235] hover:bg-[#0f4c28] text-white'
            }`}
            title="Add New Journal Entry"
            aria-label="Add New Journal Entry"
          >
            <Plus className="w-7 h-7 stroke-[2.5]" />
          </button>
        </>
      )}

      {/* ADD / EDIT JOURNAL ENTRY MODAL WITH AUTO-SAVE */}
      {editorOpen && draft && (() => {
        const modalTheme = getEntryThemeTokens(draft.section, draft.habitKind);
        return (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleManualSave}
            className={`w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl border shadow-2xl overflow-hidden ${
              darkMode
                ? 'bg-slate-950 border-slate-800 text-slate-100'
                : `${modalTheme.modalBodyLight} border-slate-200 text-slate-900`
            }`}
          >
            {/* Modal Header + Live Auto-Save Indicator */}
            <div className={`px-5 py-3.5 ${modalTheme.modalHeader} flex items-center justify-between gap-2 shrink-0`}>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-extrabold truncate">
                  {draft.id ? `Edit ${SECTION_META[draft.section].title}` : `New ${SECTION_META[draft.section].title}`}
                </div>
                <div className="text-[11px] text-emerald-100 flex items-center gap-2">
                  {autoSaveStatus === 'saving' && <span>Auto-saving to cloud...</span>}
                  {autoSaveStatus === 'saved' && <span>Auto-saved to cloud ✓ ({autoSaveTimeLabel})</span>}
                  {autoSaveStatus === 'local' && <span>Draft auto-saved locally ✓</span>}
                  {autoSaveStatus === 'error' && <span className="text-amber-200">Auto-save pending retry (local draft safe)</span>}
                  {autoSaveStatus === 'idle' && (
                    <span>{draftRestoredNotice ? 'Restored unsaved draft ✓' : 'Auto-save active'}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {!draft.id && draftRestoredNotice && (
                  <button
                    type="button"
                    onClick={() => {
                      clearLocalDraft(draft.section);
                      setDraftRestoredNotice(false);
                      openNewComposer(draft.section);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold cursor-pointer"
                  >
                    Discard Draft
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditorOpen(false);
                    setDraft(null);
                  }}
                  className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {/* Habits Good / Bad Toggle inside Modal */}
              {draft.section === 'habits' && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, habitKind: 'good' })}
                    className={`py-2 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      draft.habitKind === 'good'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : darkMode
                        ? 'border-emerald-800 text-emerald-300'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    }`}
                  >
                    🌱 Good Habit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, habitKind: 'bad' })}
                    className={`py-2 px-3 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      draft.habitKind === 'bad'
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : darkMode
                        ? 'border-rose-800 text-rose-300'
                        : 'border-rose-200 bg-rose-50 text-rose-900'
                    }`}
                  >
                    ✨ My New Habit
                  </button>
                </div>
              )}

              {/* Title / Heading / Habit Name */}
              <div>
                <label className="block text-xs font-bold mb-1">
                  {draft.section === 'habits'
                    ? t('journal.habitName')
                    : draft.section === 'ideas'
                    ? `${t('common.title')} *`
                    : `${t('common.title')} *`}
                </label>
                <input
                  type="text"
                  required
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder={
                    draft.section === 'thoughts'
                      ? 'e.g., Morning meditation reflection...'
                      : draft.section === 'ideas'
                      ? 'e.g., Guided Breathwork Audio Series...'
                      : draft.section === 'habits'
                      ? draft.habitKind === 'good'
                        ? 'e.g., Waking up at 5:00 AM daily'
                        : 'e.g., Using mobile phone late at night'
                      : 'e.g., Swar Vigyan Session Notes...'
                  }
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold ${inputCls}`}
                />
              </div>

              {/* Date, Time & Optional Idea Status */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {draft.section === 'habits' ? 'Start Date' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setDraft((prev) => {
                        if (!prev) return prev;
                        const needEndShift =
                          prev.section === 'habits' &&
                          (!prev.habitTrackEndDate || prev.habitTrackEndDate < nextDate);
                        return {
                          ...prev,
                          date: nextDate,
                          habitTrackStartDate: nextDate,
                          ...(needEndShift
                            ? { habitTrackEndDate: addDaysToYmd(nextDate, 29) }
                            : {}),
                        };
                      });
                    }}
                    className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm ${inputCls}`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Time</label>
                  <input
                    type="time"
                    value={draft.time}
                    onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                    className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm ${inputCls}`}
                  />
                </div>
                {draft.section === 'ideas' && (
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-xs font-bold mb-1">Idea Status (Optional)</label>
                    <select
                      value={draft.ideaStatus}
                      onChange={(e) =>
                        setDraft({ ...draft, ideaStatus: e.target.value as PlannerJournalIdeaStatus })
                      }
                      className={`w-full px-3 py-2 rounded-xl border text-xs sm:text-sm ${inputCls}`}
                    >
                      {(Object.keys(IDEA_STATUS_LABELS) as PlannerJournalIdeaStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {IDEA_STATUS_LABELS[st].label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Rich Editor for Notebook OR Textarea for Thoughts / Ideas / Habits */}
              {draft.section === 'notebook' ? (
                <div>
                  <label className="block text-xs font-bold mb-1">
                    Detailed Notes (Rich Formatting, Bullets & Numbered Lists)
                  </label>
                  <NotebookRichEditor
                    valueHtml={draft.richHtml}
                    darkMode={darkMode}
                    onChange={(html, plainText) =>
                      setDraft((prev) =>
                        prev ? { ...prev, richHtml: html, description: plainText } : prev
                      )
                    }
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold mb-1">
                  {t('common.description')}
                </label>
                  <textarea
                    rows={4}
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    placeholder={
                      draft.section === 'thoughts'
                        ? 'Write your thoughts, feelings, experiences, or inner reflection...'
                        : draft.section === 'ideas'
                        ? 'Describe your idea, why it matters, and how it can work...'
                        : 'Describe what happens during this habit and your routine...'
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm leading-relaxed ${inputCls}`}
                  />
                </div>
              )}

              {/* Habits Extra Fields */}
              {draft.section === 'habits' && (
                <div className="space-y-3">
                  {draft.habitKind === 'good' ? (
                    <div>
                      <label className="block text-xs font-bold mb-1 text-emerald-700 dark:text-emerald-300">
                        {t('journal.benefits')}
                      </label>
                      <textarea
                        rows={2}
                        value={draft.habitBenefits}
                        onChange={(e) => setDraft({ ...draft, habitBenefits: e.target.value })}
                        placeholder="e.g., Better productivity, more time for meditation and improved daily routine."
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm ${inputCls}`}
                      />
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-bold mb-1 text-rose-700 dark:text-rose-300">
                          Why I Want to Build This Habit / Challenges
                        </label>
                        <textarea
                          rows={2}
                          value={draft.habitEffects}
                          onChange={(e) => setDraft({ ...draft, habitEffects: e.target.value })}
                          placeholder="e.g., Staying consistent with better sleep and morning energy."
                          className={`w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm ${inputCls}`}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">
                          {t('journal.actionPlan')}
                        </label>
                        <textarea
                          rows={2}
                          value={draft.habitActionPlan}
                          onChange={(e) => setDraft({ ...draft, habitActionPlan: e.target.value })}
                          placeholder="e.g., Switch off mobile 30 minutes before bedtime."
                          className={`w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm ${inputCls}`}
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="block text-xs font-bold mb-1">{t('journal.feelings')}</label>
                    <textarea
                      rows={2}
                      value={draft.habitFeelings}
                      onChange={(e) => setDraft({ ...draft, habitFeelings: e.target.value })}
                      placeholder={
                        draft.habitKind === 'good'
                          ? 'e.g., I feel fresh, peaceful and confident.'
                          : 'e.g., I feel motivated and peaceful building this new habit.'
                      }
                      className={`w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm ${inputCls}`}
                    />
                  </div>

                  {/* Month Tracker (Custom End Date, Default 30 Days) inside Add/Edit Modal */}
                  {(() => {
                    const todayStr = getTodayStr();
                    const trackStart = draft.date || draft.habitTrackStartDate || todayStr;
                    const trackEnd = draft.habitTrackEndDate || addDaysToYmd(trackStart, 29);
                    const totalDays = countHabitDays(trackStart, trackEnd);
                    const trackDays = Array.from({ length: totalDays }, (_, idx) => {
                      const dStr = addDaysToYmd(trackStart, idx);
                      const isDone = Boolean(draft.habitCompletedDates?.[dStr]);
                      const isToday = dStr === todayStr;
                      const isPast = dStr < todayStr;
                      return { dayNum: idx + 1, dateStr: dStr, isDone, isToday, isPast };
                    });
                    const todayDone = Boolean(draft.habitCompletedDates?.[todayStr]);

                    const toggleDraftToday = () => {
                      setDraft((prev) => {
                        if (!prev) return prev;
                        const nextMap = { ...(prev.habitCompletedDates || {}) };
                        if (nextMap[todayStr]) {
                          delete nextMap[todayStr];
                        } else {
                          nextMap[todayStr] = true;
                        }
                        return {
                          ...prev,
                          habitTrackStartDate: trackStart,
                          habitTrackEndDate: trackEnd,
                          habitCompletedDates: nextMap,
                        };
                      });
                    };

                    return (
                      <div
                        className={`rounded-2xl border p-3.5 space-y-2.5 ${
                          darkMode ? 'bg-slate-900/75 border-slate-700' : 'bg-slate-50/90 border-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-extrabold flex items-center gap-1.5">
                              <span>📅 Month Tracker ({totalDays} Days)</span>
                              <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 text-[10px] font-extrabold">
                                Daily • 24h Window
                              </span>
                            </div>
                            <div className={`text-[10px] font-medium mt-0.5 ${subText}`}>
                              Starts {formatReadableDate(trackStart)} • Track automatically added to habit card
                            </div>
                          </div>

                          {trackDays.some((d) => d.isToday) && (
                            <button
                              type="button"
                              onClick={toggleDraftToday}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                                todayDone
                                  ? 'bg-emerald-600 border-emerald-700 text-white'
                                  : 'bg-yellow-100 hover:bg-yellow-200 border-yellow-400 text-amber-950'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                              <span>{todayDone ? t('journal.todayDone') : t('journal.checkToday')}</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                          <div>
                            <label className="block text-[11px] font-bold mb-1">
                              Month Tracker End Date
                            </label>
                            <input
                              type="date"
                              min={trackStart}
                              value={trackEnd}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  habitTrackStartDate: trackStart,
                                  habitTrackEndDate: e.target.value || addDaysToYmd(trackStart, 29),
                                })
                              }
                              className={`w-full px-3 py-1.5 rounded-xl border text-xs font-semibold ${inputCls}`}
                            />
                          </div>
                          <div className={`text-[11px] ${subText} sm:pt-4`}>
                            <strong>{totalDays}-day cycle:</strong> {formatReadableDate(trackStart)} →{' '}
                            {formatReadableDate(trackEnd)}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap py-1 px-0.5 scroll-smooth [scrollbar-width:thin]">
                          {trackDays.map((day) => {
                            const boxStyle = day.isDone
                              ? 'bg-emerald-500 border-emerald-600 text-white'
                              : day.isPast
                              ? 'bg-rose-500 border-rose-600 text-white cursor-not-allowed'
                              : day.isToday
                              ? 'bg-yellow-100 border-yellow-400 text-amber-950 ring-2 ring-amber-400 hover:bg-yellow-200 cursor-pointer'
                              : darkMode
                              ? 'bg-yellow-950/60 border-yellow-500/60 text-yellow-100 cursor-not-allowed'
                              : 'bg-[#FEF9C3]/80 border-[#FDE047] text-amber-900 cursor-not-allowed';

                            return (
                              <button
                                key={day.dateStr}
                                type="button"
                                disabled={!day.isToday}
                                onClick={() => day.isToday && toggleDraftToday()}
                                className={`w-11 h-10 shrink-0 rounded-xl border flex flex-col items-center justify-center leading-none transition select-none ${boxStyle}`}
                              >
                                <div className="flex items-center gap-0.5 text-[10px] font-black">
                                  {day.isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                  <span>{day.dayNum}</span>
                                </div>
                                <span className="text-[8px] font-semibold opacity-90 mt-0.5">
                                  {day.isToday ? 'Today' : formatShortDayMonth(day.dateStr)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Quick Pin / Favourite / Checked toggles inside editor */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, completed: !draft.completed })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    draft.completed
                      ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                      : inputCls
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{draft.completed ? 'Checked ✓' : 'Mark Checked'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, pinned: !draft.pinned })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    draft.pinned ? 'bg-teal-600 border-teal-600 text-white' : inputCls
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>{draft.pinned ? 'Pinned' : 'Pin Entry'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, favourite: !draft.favourite })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    draft.favourite ? 'bg-amber-100 border-amber-400 text-amber-900' : inputCls
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${draft.favourite ? 'fill-amber-500 text-amber-500' : ''}`} />
                  <span>{draft.favourite ? 'Favourite' : 'Add Favourite'}</span>
                </button>
              </div>

              {/* Multiple Image Attachments (Bunny Cloud Storage) */}
              <div
                className={`p-3.5 rounded-2xl border border-dashed space-y-2.5 ${
                  darkMode ? 'border-slate-700 bg-slate-900/60' : 'border-slate-300 bg-slate-50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold">Image Attachments (Optional, Multiple Allowed)</div>
                    <div className={`text-[11px] ${subText}`}>
                      Upload photos or reference snapshots securely to Bunny Cloud Storage.
                    </div>
                  </div>
                  <label
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${
                      darkMode
                        ? 'border-slate-700 bg-slate-800 text-white hover:bg-slate-700'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-teal-600'
                    } ${uploadingImage ? 'opacity-60 cursor-wait' : 'cursor-pointer'}`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingImage}
                      onChange={handleUploadImages}
                      className="sr-only"
                    />
                    {uploadingImage ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5 text-teal-600" />
                    )}
                    <span>{uploadingImage ? 'Uploading...' : 'Add Images'}</span>
                  </label>
                </div>

                {uploadError && <p className="text-xs font-semibold text-rose-500">{uploadError}</p>}

                {draft.images.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-[11px] font-bold ${subText}`}>
                        Choose placement per image: Upper Side (Top) or Bottom
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const nextPos: Record<string, 'top' | 'bottom'> = {};
                            for (const u of draft.images) nextPos[u] = 'top';
                            setDraft({ ...draft, imagePositions: nextPos });
                          }}
                          className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${inputCls}`}
                        >
                          All Upper Side
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextPos: Record<string, 'top' | 'bottom'> = {};
                            for (const u of draft.images) nextPos[u] = 'bottom';
                            setDraft({ ...draft, imagePositions: nextPos });
                          }}
                          className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${inputCls}`}
                        >
                          All Bottom
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {draft.images.map((url, idx) => {
                        const pos = draft.imagePositions[url] === 'bottom' ? 'bottom' : 'top';
                        const imgScale = clampImageScale(draft.imageScales[url]);
                        return (
                          <div
                            key={`${url}-${idx}`}
                            className={`rounded-xl border p-2 space-y-2 ${
                              darkMode ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-900 flex items-center justify-center">
                              <img
                                src={url}
                                alt={`Attachment ${idx + 1}`}
                                style={{ transform: `scale(${imgScale / 100})` }}
                                onClick={() => {
                                  setLightboxZoom(100);
                                  setLightboxImage(url);
                                }}
                                className="w-full h-full object-contain cursor-pointer transition-transform duration-150"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const nextPos = { ...draft.imagePositions };
                                  const nextScales = { ...draft.imageScales };
                                  delete nextPos[url];
                                  delete nextScales[url];
                                  setDraft({
                                    ...draft,
                                    images: draft.images.filter((_, i) => i !== idx),
                                    imagePositions: nextPos,
                                    imageScales: nextScales,
                                  });
                                }}
                                className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 cursor-pointer"
                                title="Remove image"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>

                            {/* Zoom Out (-) / Zoom In (+) inside fixed 16:9 frame (40% to 100% max) */}
                            <div className="flex items-center justify-between gap-1.5 px-0.5">
                              <span className={`text-[10px] font-bold ${subText}`}>
                                Image Size ({imgScale}%)
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={imgScale <= 40}
                                  onClick={() =>
                                    setDraft({
                                      ...draft,
                                      imageScales: {
                                        ...draft.imageScales,
                                        [url]: Math.max(40, imgScale - 10),
                                      },
                                    })
                                  }
                                  className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border text-[10px] font-extrabold disabled:opacity-35 cursor-pointer ${inputCls}`}
                                  title="Zoom Out (make smaller)"
                                >
                                  <ZoomOut className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={imgScale >= 100}
                                  onClick={() =>
                                    setDraft({
                                      ...draft,
                                      imageScales: {
                                        ...draft.imageScales,
                                        [url]: Math.min(100, imgScale + 10),
                                      },
                                    })
                                  }
                                  className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border text-[10px] font-extrabold disabled:opacity-35 cursor-pointer ${inputCls}`}
                                  title="Zoom In (up to 100% final size)"
                                >
                                  <ZoomIn className="w-3 h-3" />
                                </button>
                                {imgScale < 100 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDraft({
                                        ...draft,
                                        imageScales: { ...draft.imageScales, [url]: 100 },
                                      })
                                    }
                                    className="px-1.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-bold cursor-pointer"
                                    title="Reset to 100% max size"
                                  >
                                    100%
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft({
                                      ...draft,
                                      imagePositions: { ...draft.imagePositions, [url]: 'top' },
                                    })
                                  }
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                                    pos === 'top'
                                      ? 'bg-teal-700 text-white'
                                      : darkMode
                                      ? 'bg-slate-800 text-slate-300'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  <ArrowUp className="w-3 h-3" /> Upper
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft({
                                      ...draft,
                                      imagePositions: { ...draft.imagePositions, [url]: 'bottom' },
                                    })
                                  }
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                                    pos === 'bottom'
                                      ? 'bg-teal-700 text-white'
                                      : darkMode
                                      ? 'bg-slate-800 text-slate-300'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  <ArrowDown className="w-3 h-3" /> Bottom
                                </button>
                              </div>

                              {draft.images.length > 1 && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => {
                                      const next = [...draft.images];
                                      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                      setDraft({ ...draft, images: next });
                                    }}
                                    className="p-1 rounded border border-slate-300/60 disabled:opacity-30 cursor-pointer"
                                    title="Move left"
                                  >
                                    <ArrowLeft className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === draft.images.length - 1}
                                    onClick={() => {
                                      const next = [...draft.images];
                                      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                                      setDraft({ ...draft, images: next });
                                    }}
                                    className="p-1 rounded border border-slate-300/60 disabled:opacity-30 cursor-pointer"
                                    title="Move right"
                                  >
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div
              className={`px-5 py-3 border-t flex items-center justify-end gap-2 shrink-0 ${
                darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setEditorOpen(false);
                  setDraft(null);
                }}
                className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${inputCls}`}
              >
                Close
              </button>
              <button
                type="submit"
                disabled={savingManual || uploadingImage}
                className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-60 ${modalTheme.accentBtn}`}
              >
                {savingManual ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{savingManual ? 'Saving...' : 'Save Entry'}</span>
              </button>
            </div>
          </form>
        </div>
        );
      })()}

      {/* FULL ENTRY READER MODAL */}
      {readingItem && (() => {
        const readSec = getSection(readingItem);
        const readHabitKind: PlannerJournalHabitKind = readingItem.data?.habitKind === 'bad' ? 'bad' : 'good';
        const readTheme = getEntryThemeTokens(readSec, readHabitKind);
        const {
          topImages: readTopImgs,
          bottomImages: readBottomImgs,
          scaleMap: readScaleMap,
        } = splitImagesByPosition(readingItem);
        return (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div
            className={`w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
              darkMode
                ? 'bg-slate-950 border-slate-800 text-slate-100'
                : `${readTheme.modalBodyLight} border-slate-200 text-slate-900`
            }`}
          >
            <div className={`px-5 py-3.5 ${readTheme.modalHeader} flex items-center justify-between gap-2 shrink-0`}>
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">
                  {SECTION_META[getSection(readingItem)].title}
                </span>
                <span className="text-xs text-emerald-100 truncate">
                  {formatReadableDate(getEntryDate(readingItem))} • {getEntryTime(readingItem)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReadingItem(null)}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {renderImageGrid(readTopImgs, readingItem.title, readScaleMap)}
              <h2 className="text-xl sm:text-2xl font-extrabold">{readingItem.title}</h2>

              {getSection(readingItem) === 'notebook' && readingItem.data?.richHtml ? (
                <div
                  className={`text-sm leading-relaxed space-y-2 [&_h3]:text-base [&_h3]:font-extrabold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-4 [&_blockquote]:border-purple-400 [&_blockquote]:pl-3 [&_blockquote]:italic ${
                    darkMode ? 'text-slate-200' : 'text-slate-700'
                  }`}
                  dangerouslySetInnerHTML={{
                    __html: sanitizeJournalHtml(String(readingItem.data.richHtml)),
                  }}
                />
              ) : (
                getShortDescription(readingItem) && (
                  <p className={`text-sm whitespace-pre-wrap leading-relaxed ${subText}`}>
                    {getShortDescription(readingItem)}
                  </p>
                )
              )}

              {getSection(readingItem) === 'habits' && (
                <div className="space-y-2.5">
                  {readingItem.data?.habitBenefits && (
                    <div className="p-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 text-emerald-950 text-xs sm:text-sm">
                      <strong>Benefits Experienced:</strong> {readingItem.data.habitBenefits}
                    </div>
                  )}
                  {readingItem.data?.habitEffects && (
                    <div className="p-3 rounded-2xl border border-rose-200 bg-rose-50/70 text-rose-950 text-xs sm:text-sm">
                      <strong>Purpose / Challenges:</strong> {readingItem.data.habitEffects}
                    </div>
                  )}
                  {readingItem.data?.habitActionPlan && (
                    <div className="p-3 rounded-2xl border border-teal-200 bg-teal-50/70 text-teal-950 text-xs sm:text-sm">
                      <strong>Action Plan:</strong> {readingItem.data.habitActionPlan}
                    </div>
                  )}
                  {readingItem.data?.habitFeelings && (
                    <div
                      className={`p-3 rounded-2xl border text-xs sm:text-sm ${
                        darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <strong>Personal Feelings:</strong> {readingItem.data.habitFeelings}
                    </div>
                  )}
                  {renderHabit30DayTracker(readingItem)}
                </div>
              )}

              {renderImageGrid(readBottomImgs, readingItem.title, readScaleMap)}
            </div>

            <div
              className={`px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleItemFlag(readingItem, 'completed')}
                  className="px-3 py-1.5 rounded-xl border border-emerald-400 bg-emerald-50 text-emerald-900 text-xs font-bold cursor-pointer"
                >
                  {readingItem.data?.completed ? '✅ Checked' : '☐ Check'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleItemFlag(readingItem, 'pinned')}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${inputCls}`}
                >
                  {readingItem.data?.pinned ? 'Unpin' : 'Pin'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleItemFlag(readingItem, 'favourite')}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${inputCls}`}
                >
                  {readingItem.data?.favourite ? '★ Favourite' : '☆ Favourite'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = readingItem;
                    setReadingItem(null);
                    openEditComposer(target);
                  }}
                  className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${readTheme.accentBtn}`}
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteConfirmItem(readingItem)}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-[60] bg-slate-950/75 flex items-center justify-center p-4">
          <div
            className={`w-full max-w-sm rounded-3xl border p-5 space-y-4 shadow-2xl ${
              darkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <h3 className="text-base font-extrabold">Delete Journal Entry?</h3>
            <p className={`text-xs sm:text-sm ${subText}`}>
              Are you sure you want to permanently delete &ldquo;{deleteConfirmItem.title}&rdquo;? This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                disabled={deleting}
                className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer ${inputCls}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL-SCREEN IMAGE LIGHTBOX PREVIEW WITH ZOOM CONTROLS */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-4 left-4 flex items-center gap-1.5 bg-white/15 backdrop-blur-xs rounded-full px-3 py-1.5 text-white"
          >
            <button
              type="button"
              onClick={() => setLightboxZoom((z) => Math.max(50, z - 25))}
              className="p-1 hover:bg-white/20 rounded-full cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-extrabold px-1">{lightboxZoom}%</span>
            <button
              type="button"
              onClick={() => setLightboxZoom((z) => Math.min(200, z + 25))}
              className="p-1 hover:bg-white/20 rounded-full cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            {lightboxZoom !== 100 && (
              <button
                type="button"
                onClick={() => setLightboxZoom(100)}
                className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/20 text-white hover:bg-white/30 cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxImage}
            alt="Full preview"
            onClick={(e) => e.stopPropagation()}
            style={{ transform: `scale(${lightboxZoom / 100})` }}
            className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl transition-transform duration-150"
          />
        </div>
      )}
    </div>
  );
}
