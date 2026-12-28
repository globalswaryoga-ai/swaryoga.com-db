'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Flag,
  ImagePlus,
  Loader2,
  MessageCircle,
  Plus,
  Sparkles,
  Tag,
  Target,
  Trash2,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { compressPlannerImage } from '@/lib/plannerImageCompress';
import {
  computeVisionRollups,
  formatShortDateLabel,
  formatShortRangeLabel,
} from '@/lib/plannerHorizonSync';
import VisionA4PreviewModal from './VisionA4PreviewModal';
import { usePlannerLang } from './plannerTranslations';
import type {
  PlannerActionMilestone,
  PlannerAlertMode,
  PlannerCategory,
  PlannerCategorySection,
  PlannerItem,
  PlannerItemType,
  PlannerMilestoneSubItem,
  PlannerRepeatType,
  PlannerTask,
} from './types';

interface Props {
  token: string;
  items: PlannerItem[];
  categories: PlannerCategory[];
  tasks: PlannerTask[];
  initialSubView?: SubView;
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

type SubView = 'vision' | 'action_plan' | 'goal';

const MILESTONE_PASTEL_THEMES = [
  {
    card: 'bg-[#F0FDFA] hover:bg-[#CCFBF1]/45 border-[#99F6E4]',
    chip: 'bg-teal-100 text-teal-900 border-teal-200',
  },
  {
    card: 'bg-[#F0F9FF] hover:bg-[#E0F2FE]/60 border-[#BAE6FD]',
    chip: 'bg-sky-100 text-sky-900 border-sky-200',
  },
  {
    card: 'bg-[#FFFBEB] hover:bg-[#FEF3C7]/60 border-[#FDE68A]',
    chip: 'bg-amber-100 text-amber-900 border-amber-200',
  },
  {
    card: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]/60 border-[#E9D5FF]',
    chip: 'bg-purple-100 text-purple-900 border-purple-200',
  },
  {
    card: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]/50 border-[#FECDD3]',
    chip: 'bg-rose-100 text-rose-900 border-rose-200',
  },
  {
    card: 'bg-[#EEF2FF] hover:bg-[#E0E7FF]/55 border-[#C7D2FE]',
    chip: 'bg-indigo-100 text-indigo-900 border-indigo-200',
  },
];

function getTodayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysStr(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function newLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export default function VisionBoardAndActionPlan({
  token,
  items,
  categories,
  tasks,
  initialSubView = 'vision',
  onSaveItem,
  onDeleteItem,
  onSaveTask,
  onTaskAction,
  onDeleteTask,
  onOpenCategoryManager,
}: Props) {
  const { t } = usePlannerLang();
  const [subView, setSubView] = useState<SubView>(initialSubView);

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  // ── User-managed Vision/Goal Categories from Bunny DB ──
  const visionCategories = useMemo(
    () => categories.filter((c) => c.section === 'vision'),
    [categories]
  );

  const categorySuggestions = useMemo(() => {
    const names = new Set<string>();
    for (const c of visionCategories) {
      if (c.name) names.add(c.name);
    }
    return Array.from(names);
  }, [visionCategories]);

  const taskMap = useMemo(() => {
    const map = new Map<string, PlannerTask>();
    for (const t of tasks) map.set(t.id, t);
    return map;
  }, [tasks]);

  const visions = useMemo(() => items.filter((i) => i.itemType === 'vision'), [items]);
  const actionPlans = useMemo(() => items.filter((i) => i.itemType === 'action_plan'), [items]);
  const standaloneGoals = useMemo(() => items.filter((i) => i.itemType === 'goal'), [items]);
  const habits = useMemo(
    () => items.filter((i) => i.itemType === 'journal' && i.data?.section === 'habits'),
    [items]
  );

  const visionRollups = useMemo(
    () =>
      computeVisionRollups(
        visions,
        actionPlans,
        standaloneGoals,
        habits,
        tasks,
        categories,
        getTodayStr()
      ),
    [visions, actionPlans, standaloneGoals, habits, tasks, categories]
  );

  type UnifiedGoalEntry = {
    key: string;
    title: string;
    category: string;
    startDate?: string;
    targetDate: string;
    time?: string;
    notes?: string;
    done: boolean;
    standaloneItem?: PlannerItem;
    sourcePlan?: PlannerItem;
    sourceMilestone?: PlannerActionMilestone;
    sourceSub?: PlannerMilestoneSubItem;
  };

  const allGoalsList = useMemo<UnifiedGoalEntry[]>(() => {
    const standaloneById = new Map<string, PlannerItem>();
    const standaloneBySubKey = new Map<string, PlannerItem>();
    for (const g of standaloneGoals) {
      standaloneById.set(g.id, g);
      if (g.data?.planId && g.data?.milestoneId && g.data?.milestoneSubId) {
        standaloneBySubKey.set(
          `${g.data.planId}:${g.data.milestoneId}:${g.data.milestoneSubId}`,
          g
        );
      }
    }

    const planMap = new Map<string, PlannerItem>();
    for (const p of actionPlans) planMap.set(p.id, p);

    const list: UnifiedGoalEntry[] = [];
    const seenStandaloneIds = new Set<string>();

    // Include all Milestone Goals (both newly synced and previously created ones)
    for (const plan of actionPlans) {
      const milestones: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
        ? plan.data.milestones
        : [];
      for (const ms of milestones) {
        for (const sub of ms.items || []) {
          if (sub.kind !== 'goal') continue;
          const linked =
            (sub.linkedGoalId ? standaloneById.get(sub.linkedGoalId) : undefined) ||
            standaloneBySubKey.get(`${plan.id}:${ms.id}:${sub.id}`);
          if (linked) {
            seenStandaloneIds.add(linked.id);
          }
          list.push({
            key: linked?.id || `msgoal_${plan.id}_${ms.id}_${sub.id}`,
            title: sub.title || linked?.title || '',
            category: linked?.category || plan.category || 'Milestone Goal',
            startDate: sub.startDate || linked?.data?.startDate || '',
            targetDate: sub.endDate || linked?.data?.targetDate || sub.startDate || '',
            time: sub.time || linked?.data?.time || '',
            notes: linked?.data?.notes || `${plan.title} • ${ms.title}`,
            done: Boolean(sub.done || linked?.data?.done),
            standaloneItem: linked,
            sourcePlan: plan,
            sourceMilestone: ms,
            sourceSub: sub,
          });
        }
      }
    }

    // Include standalone Quick Goals not tied to a milestone sub-item
    for (const g of standaloneGoals) {
      if (seenStandaloneIds.has(g.id)) continue;
      const linkedPlan = g.data?.planId ? planMap.get(String(g.data.planId)) : undefined;
      list.push({
        key: g.id,
        title: g.title,
        category: g.category || 'Personal Goals',
        startDate: g.data?.startDate || '',
        targetDate: g.data?.targetDate || '',
        time: g.data?.time || '',
        notes: g.data?.notes || '',
        done: Boolean(g.data?.done),
        standaloneItem: g,
        sourcePlan: linkedPlan,
      });
    }

    return list;
  }, [standaloneGoals, actionPlans]);

  const visionMap = useMemo(() => {
    const map = new Map<string, PlannerItem>();
    for (const v of visions) map.set(v.id, v);
    return map;
  }, [visions]);

  // Helper to check completion state of a milestone sub-item (respecting synced PlannerTask!)
  const isSubItemDone = (sub: PlannerMilestoneSubItem): boolean => {
    if (sub.linkedTaskId) {
      const liveTask = taskMap.get(sub.linkedTaskId);
      if (liveTask) return liveTask.status === 'completed';
    }
    return Boolean(sub.done);
  };

  // Compute progress for a list of milestones
  const getPlanProgress = (plan: PlannerItem) => {
    const milestones: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
      ? plan.data.milestones
      : [];
    let total = 0;
    let completed = 0;
    for (const ms of milestones) {
      for (const sub of ms.items || []) {
        total += 1;
        if (isSubItemDone(sub)) completed += 1;
      }
    }
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { milestoneCount: milestones.length, total, completed, pct };
  };

  const getVisionProgress = (visionId: string) => {
    const linkedPlans = actionPlans.filter((p) => p.data?.visionId === visionId);
    let milestones = 0;
    let total = 0;
    let completed = 0;
    for (const p of linkedPlans) {
      const prog = getPlanProgress(p);
      milestones += prog.milestoneCount;
      total += prog.total;
      completed += prog.completed;
    }
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { planCount: linkedPlans.length, milestones, total, completed, pct };
  };

  // ── VISION FORM STATE & CATEGORY HUB STATE ──
  const [selectedVisionCat, setSelectedVisionCat] = useState<string | null>(null);
  const [editingVisionId, setEditingVisionId] = useState<string | null>(null);
  const [visionFormOpen, setVisionFormOpen] = useState<boolean>(false);
  const [vTitle, setVTitle] = useState('');
  const [vCategory, setVCategory] = useState('Health');
  const [vImageUrl, setVImageUrl] = useState('');
  const [vStartDate, setVStartDate] = useState(getTodayStr());
  const [vTargetDate, setVTargetDate] = useState(addDaysStr(90));
  const [vCurrentMetric, setVCurrentMetric] = useState('');
  const [vTargetMetric, setVTargetMetric] = useState('');
  const [vNotes, setVNotes] = useState('');
  const [vUploading, setVUploading] = useState(false);
  const [vUploadError, setVUploadError] = useState('');
  const [vSaving, setVSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetVisionForm = () => {
    setEditingVisionId(null);
    setVTitle('');
    setVCategory('Health');
    setVImageUrl('');
    setVStartDate(getTodayStr());
    setVTargetDate(addDaysStr(90));
    setVCurrentMetric('');
    setVTargetMetric('');
    setVNotes('');
    setVUploadError('');
  };

  const startEditVision = (v: PlannerItem) => {
    setEditingVisionId(v.id);
    setVTitle(v.title);
    setVCategory(v.category || 'Health');
    setVImageUrl(v.data?.imageUrl || '');
    setVStartDate(v.data?.startDate || getTodayStr());
    setVTargetDate(v.data?.targetDate || addDaysStr(90));
    setVCurrentMetric(v.data?.currentMetric || '');
    setVTargetMetric(v.data?.targetMetric || '');
    setVNotes(v.data?.notes || '');
    setVUploadError('');
    setVisionFormOpen(true);
  };

  const uploadImageToPlanner = async (
    file: File,
    folder: 'planner-visions' | 'planner-milestones'
  ): Promise<{ url?: string; error?: string }> => {
    try {
      const optimized = await compressPlannerImage(file, {
        maxDimension: 1280,
        targetBytes: 240 * 1024,
      });
      const form = new FormData();
      form.append('file', optimized);
      form.append('folder', folder);
      const res = await fetch('/api/planner/upload', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: 'include',
        body: form,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.url) {
        return { error: json?.error || `Could not upload image (HTTP ${res.status}).` };
      }
      return { url: json.url };
    } catch {
      return { error: 'Network error while uploading image.' };
    }
  };

  const handleUploadVisionImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVUploadError('');
    setVUploading(true);
    try {
      const result = await uploadImageToPlanner(file, 'planner-visions');
      if (result.error) {
        setVUploadError(result.error);
        return;
      }
      if (result.url) setVImageUrl(result.url);
    } finally {
      setVUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveVision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vTitle.trim()) return;
    setVSaving(true);
    try {
      await onSaveItem({
        id: editingVisionId || undefined,
        itemType: 'vision',
        title: vTitle.trim(),
        category: vCategory.trim() || 'Health',
        data: {
          imageUrl: vImageUrl.trim(),
          startDate: vStartDate,
          targetDate: vTargetDate,
          currentMetric: vCurrentMetric.trim(),
          targetMetric: vTargetMetric.trim(),
          notes: vNotes.trim(),
        },
      });
      resetVisionForm();
      setVisionFormOpen(false);
    } finally {
      setVSaving(false);
    }
  };

  // ── ACTION PLAN FORM & HUB SECTION STATE ──
  const [actionPlanSection, setActionPlanSection] = useState<'hub' | 'plans' | 'milestones'>('hub');
  const [filterVisionId, setFilterVisionId] = useState<string>('all');
  const [planFormOpen, setPlanFormOpen] = useState<boolean>(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [pVisionId, setPVisionId] = useState<string>('');
  const [pTitle, setPTitle] = useState('');
  const [pStartDate, setPStartDate] = useState(getTodayStr());
  const [pEndDate, setPEndDate] = useState(addDaysStr(90));
  const [pTime, setPTime] = useState('06:30');
  const [pNotes, setPNotes] = useState('');
  const [pSaving, setPSaving] = useState(false);

  const openNewPlanForVision = (visionId?: string) => {
    setSubView('action_plan');
    setActionPlanSection('plans');
    setEditingPlanId(null);
    setPVisionId(visionId || visions[0]?.id || '');
    const vis = visionId ? visionMap.get(visionId) : undefined;
    setPTitle('');
    setPStartDate(vis?.data?.startDate || getTodayStr());
    setPEndDate(vis?.data?.targetDate || addDaysStr(90));
    setPTime('06:30');
    setPNotes('');
    setPlanFormOpen(true);
    if (visionId) setFilterVisionId(visionId);
  };

  const startEditPlan = (plan: PlannerItem) => {
    setEditingPlanId(plan.id);
    setPVisionId(plan.data?.visionId || '');
    setPTitle(plan.title);
    setPStartDate(plan.data?.startDate || getTodayStr());
    setPEndDate(plan.data?.endDate || addDaysStr(90));
    setPTime(plan.data?.preferredTime || '06:30');
    setPNotes(plan.data?.notes || '');
    setPlanFormOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTitle.trim()) return;
    setPSaving(true);
    try {
      const existing = editingPlanId ? actionPlans.find((p) => p.id === editingPlanId) : undefined;
      const linkedVision = pVisionId ? visionMap.get(pVisionId) : undefined;
      await onSaveItem({
        id: editingPlanId || undefined,
        itemType: 'action_plan',
        title: pTitle.trim(),
        category: linkedVision?.category || existing?.category || 'Action Plan',
        data: {
          ...(existing?.data || {}),
          visionId: pVisionId || '',
          startDate: pStartDate,
          endDate: pEndDate,
          preferredTime: pTime,
          notes: pNotes.trim(),
          milestones: Array.isArray(existing?.data?.milestones) ? existing.data.milestones : [],
        },
      });
      setEditingPlanId(null);
      setPTitle('');
      setPNotes('');
      setPlanFormOpen(false);
      setActionPlanSection('plans');
    } finally {
      setPSaving(false);
    }
  };

  // ── MILESTONE CRUD STATE INSIDE AN ACTION PLAN ──
  const [expandedPlanIds, setExpandedPlanIds] = useState<Record<string, boolean>>({});
  const [expandedMilestoneIds, setExpandedMilestoneIds] = useState<Record<string, boolean>>({});
  const [expandedGoalKeys, setExpandedGoalKeys] = useState<Record<string, boolean>>({});
  const [addingMilestonePlanId, setAddingMilestonePlanId] = useState<string | null>(null);
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [msTitle, setMsTitle] = useState('');
  const [msStartDate, setMsStartDate] = useState(getTodayStr());
  const [msEndDate, setMsEndDate] = useState(addDaysStr(30));
  const [msTime, setMsTime] = useState('07:00');
  const [msNotes, setMsNotes] = useState('');
  const [msImageUrl, setMsImageUrl] = useState('');
  const [msUploading, setMsUploading] = useState(false);
  const [msUploadError, setMsUploadError] = useState('');
  const msFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadMilestoneImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsUploadError('');
    setMsUploading(true);
    try {
      const result = await uploadImageToPlanner(file, 'planner-milestones');
      if (result.error) {
        setMsUploadError(result.error);
        return;
      }
      if (result.url) setMsImageUrl(result.url);
    } finally {
      setMsUploading(false);
      if (msFileInputRef.current) msFileInputRef.current.value = '';
    }
  };

  // Milestone Sub-Item Composer (Goal / Task / Reminder)
  const [activeSubComposerKey, setActiveSubComposerKey] = useState<string | null>(null); // `${planId}:${msId}`
  const [editingSubItemId, setEditingSubItemId] = useState<string | null>(null);
  const [subKind, setSubKind] = useState<'goal' | 'task' | 'reminder'>('goal');
  const [subTitle, setSubTitle] = useState('');
  const [subStartDate, setSubStartDate] = useState(getTodayStr());
  const [subEndDate, setSubEndDate] = useState(addDaysStr(30));
  const [subTime, setSubTime] = useState('07:00');
  const [subRepeat, setSubRepeat] = useState<PlannerRepeatType>('daily');
  const [subAlertMode, setSubAlertMode] = useState<PlannerAlertMode>('both');
  const [subWhatsapp, setSubWhatsapp] = useState(true);
  const [subSaving, setSubSaving] = useState(false);

  const persistMilestones = async (plan: PlannerItem, nextMilestones: PlannerActionMilestone[]) => {
    await onSaveItem({
      id: plan.id,
      itemType: 'action_plan',
      title: plan.title,
      category: plan.category,
      data: {
        ...(plan.data || {}),
        milestones: nextMilestones,
      },
    });
  };

  const openEditMilestone = (planId: string, ms: PlannerActionMilestone) => {
    setAddingMilestonePlanId(planId);
    setEditingMilestoneId(ms.id);
    setMsTitle(ms.title || '');
    setMsStartDate(ms.startDate || getTodayStr());
    setMsEndDate(ms.endDate || addDaysStr(30));
    setMsTime(ms.time || '07:00');
    setMsNotes(ms.notes || '');
    setMsImageUrl(ms.imageUrl || '');
    setMsUploadError('');
    setExpandedPlanIds((prev) => ({ ...prev, [planId]: true }));
  };

  const handleAddMilestone = async (e: React.FormEvent, plan: PlannerItem) => {
    e.preventDefault();
    if (!msTitle.trim()) return;
    const current: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
      ? plan.data.milestones
      : [];
    if (editingMilestoneId) {
      const next = current.map((m) =>
        m.id === editingMilestoneId
          ? {
              ...m,
              title: msTitle.trim(),
              startDate: msStartDate,
              endDate: msEndDate,
              time: msTime || '07:00',
              notes: msNotes.trim(),
              imageUrl: msImageUrl.trim(),
            }
          : m
      );
      await persistMilestones(plan, next);
    } else {
      const newMs: PlannerActionMilestone = {
        id: newLocalId('ms'),
        title: msTitle.trim(),
        startDate: msStartDate,
        endDate: msEndDate,
        time: msTime || '07:00',
        notes: msNotes.trim(),
        imageUrl: msImageUrl.trim(),
        done: false,
        items: [],
      };
      await persistMilestones(plan, [...current, newMs]);
    }
    setMsTitle('');
    setMsNotes('');
    setMsImageUrl('');
    setMsUploadError('');
    setEditingMilestoneId(null);
    setAddingMilestonePlanId(null);
    setExpandedPlanIds((prev) => ({ ...prev, [plan.id]: true }));
  };

  const handleToggleMilestone = async (plan: PlannerItem, milestoneId: string) => {
    const current: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
      ? plan.data.milestones
      : [];
    const next = current.map((m) =>
      m.id === milestoneId ? { ...m, done: !m.done } : m
    );
    await persistMilestones(plan, next);
  };

  const handleDeleteMilestone = async (plan: PlannerItem, milestoneId: string) => {
    const current: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
      ? plan.data.milestones
      : [];
    const target = current.find((m) => m.id === milestoneId);
    if (target) {
      for (const s of target.items || []) {
        if (s.linkedTaskId) {
          await onDeleteTask(s.linkedTaskId).catch(() => {});
        }
        if (s.linkedGoalId) {
          await onDeleteItem(s.linkedGoalId).catch(() => {});
        }
      }
    }
    await persistMilestones(
      plan,
      current.filter((m) => m.id !== milestoneId)
    );
  };

  const resolveCategoryIdForPlan = (plan: PlannerItem): string => {
    const vis = plan.data?.visionId ? visionMap.get(plan.data.visionId) : undefined;
    const areaName = (vis?.category || plan.category || '').toLowerCase();
    const matched = categories.find(
      (c) =>
        c.name.toLowerCase() === areaName ||
        (areaName && c.name.toLowerCase().includes(areaName)) ||
        (areaName && areaName.includes(c.name.toLowerCase()))
    );
    return matched?.id || categories[0]?.id || '';
  };

  const openSubComposer = (planId: string, ms: PlannerActionMilestone, kind: 'goal' | 'task' | 'reminder') => {
    setActiveSubComposerKey(`${planId}:${ms.id}`);
    setEditingSubItemId(null);
    setSubKind(kind);
    setSubTitle('');
    setSubStartDate(ms.startDate || getTodayStr());
    setSubEndDate(ms.endDate || addDaysStr(30));
    setSubTime(ms.time || '07:00');
    setSubRepeat(kind === 'task' ? 'daily' : 'once');
    setSubAlertMode('both');
    setSubWhatsapp(true);
  };

  const openEditSubItem = (
    planId: string,
    ms: PlannerActionMilestone,
    sub: PlannerMilestoneSubItem
  ) => {
    setActiveSubComposerKey(`${planId}:${ms.id}`);
    setEditingSubItemId(sub.id);
    setSubKind(sub.kind);
    setSubTitle(sub.title || '');
    setSubStartDate(sub.startDate || ms.startDate || getTodayStr());
    setSubEndDate(sub.endDate || ms.endDate || addDaysStr(30));
    setSubTime(sub.time || ms.time || '07:00');
    setSubRepeat(sub.repeatType || (sub.kind === 'goal' ? 'once' : 'daily'));
    setSubAlertMode(sub.alertMode || 'both');
    setSubWhatsapp(Boolean(sub.whatsappReminder));
  };

  const handleAddSubItem = async (
    e: React.FormEvent,
    plan: PlannerItem,
    ms: PlannerActionMilestone
  ) => {
    e.preventDefault();
    if (!subTitle.trim()) return;
    setSubSaving(true);
    try {
      const current: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
        ? plan.data.milestones
        : [];
      const vis = plan.data?.visionId ? visionMap.get(plan.data.visionId) : undefined;

      if (editingSubItemId) {
        const existingSub = (ms.items || []).find((it) => it.id === editingSubItemId);
        if (existingSub?.linkedTaskId && (subKind === 'task' || subKind === 'reminder')) {
          await onSaveTask({
            id: existingSub.linkedTaskId,
            categoryId: resolveCategoryIdForPlan(plan),
            title:
              subKind === 'reminder'
                ? `⏰ ${subTitle.trim()} (${ms.title})`
                : subTitle.trim(),
            dueDate: subStartDate || getTodayStr(),
            dueTime: subTime || '07:00',
            repeatType: subRepeat,
            repeatEndDate: subEndDate || '',
            alertMode: subAlertMode,
            whatsappReminder: subWhatsapp,
          }).catch(() => null);
        }
        let updatedLinkedGoalId = existingSub?.linkedGoalId;
        if (subKind === 'goal' && existingSub?.linkedGoalId) {
          await onSaveItem({
            id: existingSub.linkedGoalId,
            itemType: 'goal',
            title: subTitle.trim(),
            category: vis?.category || plan.category || 'Milestone Goal',
            data: {
              startDate: subStartDate,
              targetDate: subEndDate || subStartDate,
              time: subTime || '07:00',
              notes: [vis ? `Vision: ${vis.title}` : '', `${plan.title} • ${ms.title}`]
                .filter(Boolean)
                .join(' • '),
              done: Boolean(existingSub.done),
              planId: plan.id,
              milestoneId: ms.id,
              milestoneSubId: existingSub.id,
            },
          }).catch(() => null);
        } else if (subKind === 'goal' && !existingSub?.linkedGoalId && existingSub) {
          const createdGoal = await onSaveItem({
            itemType: 'goal',
            title: subTitle.trim(),
            category: vis?.category || plan.category || 'Milestone Goal',
            data: {
              startDate: subStartDate,
              targetDate: subEndDate || subStartDate,
              time: subTime || '07:00',
              notes: [vis ? `Vision: ${vis.title}` : '', `${plan.title} • ${ms.title}`]
                .filter(Boolean)
                .join(' • '),
              done: Boolean(existingSub.done),
              planId: plan.id,
              milestoneId: ms.id,
              milestoneSubId: existingSub.id,
            },
          }).catch(() => null);
          if (createdGoal?.id) updatedLinkedGoalId = createdGoal.id;
        }
        const next = current.map((m) =>
          m.id === ms.id
            ? {
                ...m,
                items: (m.items || []).map((it) =>
                  it.id === editingSubItemId
                    ? {
                        ...it,
                        kind: subKind,
                        title: subTitle.trim(),
                        startDate: subStartDate,
                        endDate: subEndDate,
                        time: subTime || '07:00',
                        repeatType: subKind === 'goal' ? 'once' : subRepeat,
                        alertMode: subKind === 'goal' ? undefined : subAlertMode,
                        whatsappReminder: subKind === 'goal' ? false : subWhatsapp,
                        linkedGoalId: subKind === 'goal' ? updatedLinkedGoalId : undefined,
                      }
                    : it
                ),
              }
            : m
        );
        await persistMilestones(plan, next);
        setSubTitle('');
        setEditingSubItemId(null);
        setActiveSubComposerKey(null);
        return;
      }

      const newSubId = newLocalId('sub');
      let linkedTaskId: string | undefined;
      let linkedGoalId: string | undefined;

      // Sync Milestone Goals directly into Quick Goals & Calendar Goals
      if (subKind === 'goal') {
        const createdGoal = await onSaveItem({
          itemType: 'goal',
          title: subTitle.trim(),
          category: vis?.category || plan.category || 'Milestone Goal',
          data: {
            startDate: subStartDate,
            targetDate: subEndDate || subStartDate,
            time: subTime || '07:00',
            notes: [vis ? `Vision: ${vis.title}` : '', `${plan.title} • ${ms.title}`]
              .filter(Boolean)
              .join(' • '),
            done: false,
            planId: plan.id,
            milestoneId: ms.id,
            milestoneSubId: newSubId,
          },
        }).catch(() => null);
        if (createdGoal?.id) {
          linkedGoalId = createdGoal.id;
        }
      }

      // Goals, Tasks, and Reminders inside a Milestone can sync Tasks & Reminders with Today's Alarm + WhatsApp scheduler!
      if (subKind === 'task' || subKind === 'reminder') {
        const createdTask = await onSaveTask({
          categoryId: resolveCategoryIdForPlan(plan),
          title:
            subKind === 'reminder'
              ? `⏰ ${subTitle.trim()} (${ms.title})`
              : subTitle.trim(),
          notes: [
            vis ? `Vision: ${vis.title}` : '',
            `Action Plan: ${plan.title}`,
            `Milestone: ${ms.title} (${subStartDate} to ${subEndDate})`,
          ]
            .filter(Boolean)
            .join(' • '),
          priority: subKind === 'reminder' ? 'high' : 'medium',
          dueDate: subStartDate || getTodayStr(),
          dueTime: subTime || '07:00',
          repeatType: subRepeat,
          repeatEndDate: subEndDate || '',
          alertMode: subAlertMode,
          ringtone: subKind === 'reminder' ? 'loud_alarm' : 'classic_bell',
          preReminderMins: subKind === 'reminder' ? 0 : 10,
          whatsappReminder: subWhatsapp,
        });
        if (createdTask?.id) {
          linkedTaskId = createdTask.id;
        }
      }

      const newSub: PlannerMilestoneSubItem = {
        id: newSubId,
        kind: subKind,
        title: subTitle.trim(),
        startDate: subStartDate,
        endDate: subEndDate,
        time: subTime || '07:00',
        repeatType: subKind === 'goal' ? 'once' : subRepeat,
        alertMode: subKind === 'goal' ? undefined : subAlertMode,
        whatsappReminder: subKind === 'goal' ? false : subWhatsapp,
        done: false,
        linkedTaskId,
        linkedGoalId,
      };

      const next = current.map((m) =>
        m.id === ms.id ? { ...m, items: [...(m.items || []), newSub] } : m
      );
      await persistMilestones(plan, next);
      setSubTitle('');
      setEditingSubItemId(null);
      setActiveSubComposerKey(null);
    } finally {
      setSubSaving(false);
    }
  };

  const handleToggleSubItem = async (
    plan: PlannerItem,
    msId: string,
    sub: PlannerMilestoneSubItem
  ) => {
    const nextDone = !isSubItemDone(sub);
    if (sub.linkedTaskId) {
      const liveTask = taskMap.get(sub.linkedTaskId);
      if (liveTask) {
        await onTaskAction(liveTask, nextDone ? 'complete' : 'reopen');
      }
    }
    if (sub.linkedGoalId) {
      const linkedGoal = standaloneGoals.find((g) => g.id === sub.linkedGoalId);
      if (linkedGoal) {
        await onSaveItem({
          id: linkedGoal.id,
          itemType: 'goal',
          title: linkedGoal.title,
          category: linkedGoal.category,
          data: { ...(linkedGoal.data || {}), done: nextDone },
        }).catch(() => {});
      }
    }
    const current: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
      ? plan.data.milestones
      : [];
    const next = current.map((m) =>
      m.id === msId
        ? {
            ...m,
            items: (m.items || []).map((item) =>
              item.id === sub.id ? { ...item, done: nextDone } : item
            ),
          }
        : m
    );
    await persistMilestones(plan, next);
  };

  const handleDeleteSubItem = async (
    plan: PlannerItem,
    msId: string,
    sub: PlannerMilestoneSubItem
  ) => {
    if (sub.linkedTaskId) {
      await onDeleteTask(sub.linkedTaskId).catch(() => {});
    }
    if (sub.linkedGoalId) {
      await onDeleteItem(sub.linkedGoalId).catch(() => {});
    }
    const current: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
      ? plan.data.milestones
      : [];
    const next = current.map((m) =>
      m.id === msId
        ? { ...m, items: (m.items || []).filter((item) => item.id !== sub.id) }
        : m
    );
    await persistMilestones(plan, next);
  };

  // ── STANDALONE + SYNCED GOALS QUICK FORM & DASHBOARD FILTER ──
  const [goalFormOpen, setGoalFormOpen] = useState<boolean>(false);
  const [goalFilter, setGoalFilter] = useState<'all' | 'active' | 'completed' | 'milestone' | 'quick' | null>(null);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editingGoalEntry, setEditingGoalEntry] = useState<UnifiedGoalEntry | null>(null);
  const [gTitle, setGTitle] = useState('');
  const [gCategory, setGCategory] = useState('Health');
  const [gDeadline, setGDeadline] = useState(addDaysStr(30));
  const [gNotes, setGNotes] = useState('');
  const [gSaving, setGSaving] = useState(false);

  const openEditGoalEntry = (entry: UnifiedGoalEntry) => {
    setEditingGoalId(entry.key);
    setEditingGoalEntry(entry);
    setGTitle(entry.title || '');
    setGCategory(entry.category || 'Health');
    setGDeadline(entry.targetDate || addDaysStr(30));
    setGNotes(entry.notes || '');
    setGoalFormOpen(true);
  };

  const handleToggleGoalEntry = async (entry: UnifiedGoalEntry) => {
    if (entry.sourcePlan && entry.sourceMilestone && entry.sourceSub) {
      await handleToggleSubItem(
        entry.sourcePlan,
        entry.sourceMilestone.id,
        entry.sourceSub
      );
      return;
    }
    if (entry.standaloneItem) {
      await onSaveItem({
        id: entry.standaloneItem.id,
        itemType: 'goal',
        title: entry.standaloneItem.title,
        category: entry.standaloneItem.category,
        data: {
          ...(entry.standaloneItem.data || {}),
          done: !entry.standaloneItem.data?.done,
        },
      });
    }
  };

  const handleDeleteGoalEntry = async (entry: UnifiedGoalEntry) => {
    if (entry.sourcePlan && entry.sourceMilestone && entry.sourceSub) {
      await handleDeleteSubItem(
        entry.sourcePlan,
        entry.sourceMilestone.id,
        entry.sourceSub
      );
      return;
    }
    if (entry.standaloneItem) {
      await onDeleteItem(entry.standaloneItem.id);
    }
  };

  const handleAddStandaloneGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gTitle.trim()) return;
    setGSaving(true);
    try {
      if (editingGoalEntry?.sourcePlan && editingGoalEntry.sourceMilestone && editingGoalEntry.sourceSub) {
        const plan = editingGoalEntry.sourcePlan;
        const ms = editingGoalEntry.sourceMilestone;
        const sub = editingGoalEntry.sourceSub;
        const current: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
          ? plan.data.milestones
          : [];
        const next = current.map((m) =>
          m.id === ms.id
            ? {
                ...m,
                items: (m.items || []).map((it) =>
                  it.id === sub.id
                    ? { ...it, title: gTitle.trim(), endDate: gDeadline || it.endDate }
                    : it
                ),
              }
            : m
        );
        await persistMilestones(plan, next);
        if (editingGoalEntry.standaloneItem) {
          await onSaveItem({
            id: editingGoalEntry.standaloneItem.id,
            itemType: 'goal',
            title: gTitle.trim(),
            category: gCategory.trim() || editingGoalEntry.standaloneItem.category,
            data: {
              ...(editingGoalEntry.standaloneItem.data || {}),
              targetDate: gDeadline,
              notes: gNotes.trim(),
            },
          });
        }
      } else {
        const existingGoal = editingGoalEntry?.standaloneItem;
        await onSaveItem({
          id: existingGoal?.id || undefined,
          itemType: 'goal',
          title: gTitle.trim(),
          category: gCategory.trim() || 'Personal Goals',
          data: {
            ...(existingGoal?.data || {}),
            targetDate: gDeadline,
            notes: gNotes.trim(),
          },
        });
      }
      setEditingGoalId(null);
      setEditingGoalEntry(null);
      setGTitle('');
      setGNotes('');
      setGoalFormOpen(false);
      setGoalFilter((prev) => prev || 'quick');
    } finally {
      setGSaving(false);
    }
  };

  // ── A4 VISION BLUEPRINT PREVIEW MODAL STATE ──
  const [previewTarget, setPreviewTarget] = useState<{ visionId?: string; planId?: string } | null>(
    null
  );

  const previewData = useMemo(() => {
    if (!previewTarget) return null;
    if (previewTarget.visionId) {
      const v = visionMap.get(previewTarget.visionId);
      const linkedPlans = actionPlans.filter((p) => p.data?.visionId === previewTarget.visionId);
      return { vision: v, actionPlans: linkedPlans };
    }
    if (previewTarget.planId) {
      const plan = actionPlans.find((p) => p.id === previewTarget.planId);
      const v = plan?.data?.visionId ? visionMap.get(plan.data.visionId) : undefined;
      return { vision: v, actionPlans: plan ? [plan] : [] };
    }
    return null;
  }, [previewTarget, visionMap, actionPlans]);

  const visiblePlans = useMemo(() => {
    if (filterVisionId === 'all') return actionPlans;
    return actionPlans.filter((p) => p.data?.visionId === filterVisionId);
  }, [actionPlans, filterVisionId]);

  return (
    <div className="space-y-4">
      {/* Unified Single-Row View Switcher (Mobile + Desktop) Inside Vision */}
      <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(
          [
            { id: 'vision', label: 'My Vision Board', shortLabel: 'Vision', icon: Target, count: visions.length, activeCls: 'bg-purple-700 text-white border-purple-700 shadow-sm' },
            { id: 'action_plan', label: 'Action Plans', shortLabel: 'Action Plan', icon: Flag, count: actionPlans.length, activeCls: 'bg-blue-700 text-white border-blue-700 shadow-sm' },
            { id: 'goal', label: 'Quick Goals', shortLabel: 'Goals', icon: Trophy, count: allGoalsList.length, activeCls: 'bg-amber-600 text-white border-amber-600 shadow-sm' },
          ] as Array<{ id: SubView; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }>; count: number; activeCls: string }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold border transition cursor-pointer shrink-0 whitespace-nowrap ${
                active
                  ? tab.activeCls
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Action Bar removed — each tab has its own Add button inside */}

      {/* ═════════════════════════════════════════════ */}
      {/* TAB 1: VISION BOARD (CATEGORIES HUB -> FILTERED VISIONS) */}
      {/* ═════════════════════════════════════════════ */}
      {subView === 'vision' && (() => {
        const usedCatNames = new Set<string>(categorySuggestions);
        for (const v of visions) {
          usedCatNames.add((v.category || 'General').trim() || 'General');
        }
        const allVisionCats = Array.from(usedCatNames);
        const catPalettes = [
          { cardCls: 'bg-[#EEF2FF] hover:bg-[#E0E7FF]/80 border-[#C7D2FE]', iconCls: 'text-indigo-700', badgeCls: 'bg-indigo-100 text-indigo-900 border-indigo-200' },
          { cardCls: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0]', iconCls: 'text-emerald-700', badgeCls: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
          { cardCls: 'bg-[#FEF3C7]/75 hover:bg-[#FDE68A]/70 border-[#FDE68A]', iconCls: 'text-amber-600', badgeCls: 'bg-amber-100 text-amber-900 border-amber-200' },
          { cardCls: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]/80 border-[#FECDD3]', iconCls: 'text-rose-600', badgeCls: 'bg-rose-100 text-rose-900 border-rose-200' },
          { cardCls: 'bg-[#F0F9FF] hover:bg-[#E0F2FE]/80 border-[#BAE6FD]', iconCls: 'text-sky-700', badgeCls: 'bg-sky-100 text-sky-900 border-sky-200' },
          { cardCls: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 border-[#E9D5FF]', iconCls: 'text-purple-700', badgeCls: 'bg-purple-100 text-purple-900 border-purple-200' },
        ];
        const filteredVisions =
          !selectedVisionCat || selectedVisionCat === '__ALL__'
            ? visions
            : visions.filter((v) => ((v.category || 'General').trim() || 'General') === selectedVisionCat);

        return (
        <div className="space-y-4">
          {/* Header with Button-Triggered Form & Preview */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {selectedVisionCat && (
                <button
                  type="button"
                  onClick={() => setSelectedVisionCat(null)}
                  className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                  title="Back to Vision Categories"
                  aria-label="Back to Vision Categories"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {selectedVisionCat && selectedVisionCat !== '__ALL__'
                    ? selectedVisionCat
                    : selectedVisionCat === '__ALL__'
                    ? 'All Visions'
                    : 'My Vision'}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                  {selectedVisionCat
                    ? `${filteredVisions.length} vision${filteredVisions.length === 1 ? '' : 's'} in this view`
                    : 'Choose a category card or tap + Add Vision'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {visions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPreviewTarget({ visionId: filteredVisions[0]?.id || visions[0].id })}
                  className="p-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-teal-800 cursor-pointer"
                  title="Preview A4 Vision Blueprint"
                  aria-label="Preview A4 Vision Blueprint"
                >
                  <Eye className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  resetVisionForm();
                  if (selectedVisionCat && selectedVisionCat !== '__ALL__') {
                    setVCategory(selectedVisionCat);
                  }
                  setVisionFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{t('vis.addVision')}</span>
              </button>
            </div>
          </div>

          {/* 1. Categories Pastel Dashboard Hub (when no category is opened yet) */}
          {!selectedVisionCat && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setSelectedVisionCat('__ALL__')}
                className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 bg-[#F0FDFA] hover:bg-[#CCFBF1]/70 border-[#99F6E4]"
              >
                <div className="flex items-start justify-between gap-2">
                  <Target className="w-6 h-6 text-teal-700 shrink-0" />
                  <span className="px-2 py-0.5 rounded-full border text-[10px] font-extrabold bg-teal-100 text-teal-900 border-teal-200">
                    {visions.length}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-slate-900 truncate">All Visions</h3>
                  <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">
                    View complete board
                  </p>
                </div>
              </button>

              {allVisionCats.map((catName, idx) => {
                const pal = catPalettes[idx % catPalettes.length];
                const cnt = visions.filter((v) => ((v.category || 'General').trim() || 'General') === catName).length;
                return (
                  <button
                    key={catName}
                    type="button"
                    onClick={() => setSelectedVisionCat(catName)}
                    className={`rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 ${pal.cardCls}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Sparkles className={`w-6 h-6 shrink-0 ${pal.iconCls}`} />
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0 ${pal.badgeCls}`}>
                        {cnt}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-slate-900 truncate">{catName}</h3>
                      <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">
                        {cnt === 0 ? 'Tap to add vision' : `${cnt} vision${cnt === 1 ? '' : 's'}`}
                      </p>
                    </div>
                  </button>
                );
              })}

              {onOpenCategoryManager && (
                <button
                  type="button"
                  onClick={() => onOpenCategoryManager('vision')}
                  className="rounded-3xl border-2 border-dashed border-teal-300 bg-teal-50/40 hover:bg-teal-50 p-4 text-center transition active:scale-[0.98] cursor-pointer flex flex-col items-center justify-center gap-1.5 min-h-[112px]"
                >
                  <Tag className="w-5 h-5 text-teal-700" />
                  <span className="text-xs font-extrabold text-teal-900">+ Manage Categories</span>
                  <span className="text-[10px] font-medium text-teal-700">Add, Edit &amp; Delete</span>
                </button>
              )}
            </div>
          )}

          {/* Create / Edit Vision Popup Modal (Opens Only via Button!) */}
          {visionFormOpen && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
              <form
                onSubmit={handleSaveVision}
                className="bg-white w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-teal-200 p-4 sm:p-6 shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-teal-600" />
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      {editingVisionId ? 'Edit Vision' : 'Create New Vision'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetVisionForm();
                      setVisionFormOpen(false);
                    }}
                    className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                    aria-label="Close Vision Form"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Vision Statement *
                    </label>
                    <input
                      type="text"
                      required
                      value={vTitle}
                      onChange={(e) => setVTitle(e.target.value)}
                      placeholder="e.g., My weight is 70 kg"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-xs font-bold text-slate-700">Category *</label>
                      {onOpenCategoryManager && (
                        <button
                          type="button"
                          onClick={() => onOpenCategoryManager('vision')}
                          className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                        >
                          + Manage
                        </button>
                      )}
                    </div>
                    <select
                      value={vCategory}
                      onChange={(e) => setVCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      {categorySuggestions.length === 0 && <option value="General">General</option>}
                      {vCategory && !categorySuggestions.includes(vCategory) && (
                        <option value={vCategory}>{vCategory}</option>
                      )}
                      {categorySuggestions.map((catName) => (
                        <option key={catName} value={catName}>
                          {catName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">{t('common.startDate')}</label>
                  <input
                    type="date"
                    value={vStartDate}
                    onChange={(e) => setVStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Target End Date</label>
                  <input
                    type="date"
                    value={vTargetDate}
                    onChange={(e) => setVTargetDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Current Status (Optional)
                  </label>
                  <input
                    type="text"
                    value={vCurrentMetric}
                    onChange={(e) => setVCurrentMetric(e.target.value)}
                    placeholder="e.g., 78 kg"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Target Goal (Optional)
                  </label>
                  <input
                    type="text"
                    value={vTargetMetric}
                    onChange={(e) => setVTargetMetric(e.target.value)}
                    placeholder="e.g., 70 kg"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {/* Vision Cover Image Upload */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                {vImageUrl ? (
                  <div className="relative aspect-video w-full sm:w-48 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-slate-900">
                    <img
                      src={vImageUrl}
                      alt="Vision preview"
                      className="w-full h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setVImageUrl('')}
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/75 text-white hover:bg-rose-600 cursor-pointer"
                      title="Remove image"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
                    <ImagePlus className="w-7 h-7" />
                  </div>
                )}

                <div className="flex-1 space-y-1.5 min-w-0">
                  <div className="text-xs font-bold text-slate-800">
                    Vision Photo (Optional)
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Upload an inspiring picture for your Vision Board (JPG, PNG, WebP up to 5 MB).
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:border-teal-600 text-xs font-bold text-slate-800 ${
                        vUploading ? 'opacity-50 cursor-wait' : 'cursor-pointer'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        disabled={vUploading}
                        onChange={handleUploadVisionImage}
                        className="sr-only"
                      />
                      {vUploading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5 text-teal-700" />
                      )}
                      <span>{vUploading ? 'Uploading...' : vImageUrl ? 'Change Vision Photo' : 'Upload Vision Photo'}</span>
                    </label>
                  </div>
                  {vUploadError && (
                    <p className="text-[11px] font-semibold text-rose-600">{vUploadError}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Why This Vision Matters / Affirmation Notes
                </label>
                <textarea
                  rows={2}
                  value={vNotes}
                  onChange={(e) => setVNotes(e.target.value)}
                  placeholder="e.g., Feel light, energetic and peaceful every morning..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    resetVisionForm();
                    setVisionFormOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={vSaving || vUploading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {vSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingVisionId ? 'Update Vision' : 'Save Vision'}</span>
                </button>
              </div>
            </form>
            </div>
          )}

          {/* Vision Cards Grid (Shown when inside a Category / All Visions view) */}
          {selectedVisionCat && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredVisions.map((v) => {
              const prog = getVisionProgress(v.id);
              const rollup = visionRollups.get(v.id);
              return (
                <div
                  key={v.id}
                  className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between hover:border-teal-300 transition"
                >
                  <div>
                    {v.data?.imageUrl ? (
                      <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
                        <img
                          src={v.data.imageUrl}
                          alt={v.title}
                          className="w-full h-full object-contain"
                        />
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                          <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold shadow-sm">
                            {v.category || 'Vision'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-gradient-to-r from-[#0f766e] to-[#065f46] px-5 py-4 text-white">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-amber-200 text-[11px] font-bold">
                            {v.category || 'Vision'}
                          </span>
                          <Target className="w-4 h-4 text-teal-200" />
                        </div>
                        <h3 className="text-base sm:text-lg font-extrabold leading-snug !text-white">
                          {v.title}
                        </h3>
                      </div>
                    )}

                    <div className="p-4 sm:p-5 space-y-3">
                      {v.data?.imageUrl && (
                        <h3 className="text-base sm:text-lg font-extrabold leading-snug text-slate-900">
                          {v.title}
                        </h3>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                        {(v.data?.startDate || v.data?.targetDate) && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                            <Calendar className="w-3.5 h-3.5 text-teal-700" />
                            {v.data?.startDate || 'Start'} → {v.data?.targetDate || 'Target'}
                          </span>
                        )}
                        {(v.data?.currentMetric || v.data?.targetMetric) && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200">
                            {v.data?.currentMetric ? `${v.data.currentMetric} → ` : 'Target: '}
                            {v.data?.targetMetric || ''}
                          </span>
                        )}
                      </div>

                      {v.data?.notes && (
                        <p className="text-xs text-slate-600 leading-relaxed">{v.data.notes}</p>
                      )}

                      {/* Vision Progress across linked Action Plans, Milestones, Goals, Habits & Tasks */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                          <span>
                            {prog.planCount} Action Plan{prog.planCount === 1 ? '' : 's'} • {prog.milestones} Milestone{prog.milestones === 1 ? '' : 's'}
                          </span>
                          <span className="text-teal-700">
                            {prog.total > 0 ? `${prog.completed}/${prog.total} (${prog.pct}%)` : 'Add milestones'}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 transition-all"
                            style={{ width: `${prog.pct}%` }}
                          />
                        </div>
                        {rollup && (rollup.goalTotal > 0 || rollup.linkedTaskTotal > 0) && (
                          <div className="text-[10px] font-bold text-purple-800 bg-purple-50/80 border border-purple-100 rounded-xl px-2.5 py-1 flex items-center justify-between gap-2">
                            <span>
                              Auto-linked: {rollup.goalDone}/{rollup.goalTotal} Goals •{' '}
                              {rollup.linkedTaskDone}/{rollup.linkedTaskTotal} Habits &amp; Tasks
                            </span>
                            <span>{rollup.overallPct}%</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openNewPlanForVision(v.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Action Plan &amp; Milestones</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPreviewTarget({ visionId: v.id })}
                        className="p-2 rounded-xl text-teal-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
                        title="Preview A4 Vision Blueprint"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditVision(v)}
                        className="p-2 rounded-xl text-slate-500 hover:text-teal-700 hover:bg-white cursor-pointer"
                        title="Edit Vision"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(v.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Vision"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredVisions.length === 0 && (
              <div className="md:col-span-2 bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center space-y-2">
                <Target className="w-8 h-8 text-teal-600 mx-auto" />
                <p className="text-sm font-bold text-slate-800">
                  No Visions in {selectedVisionCat === '__ALL__' ? 'your board' : selectedVisionCat} yet
                </p>
                <p className="text-xs text-slate-500">
                  Tap <strong>+ Add Vision</strong> above to create your next clear Vision.
                </p>
              </div>
            )}
          </div>
          )}
        </div>
        );
      })()}

      {/* ════════════════════════════════════════════════════════ */}
      {/* TAB 2: ACTION PLAN (ONLY 3 CARDS WITH PROGRESS GROWTH LINE) */}
      {/* ════════════════════════════════════════════════════════ */}
      {subView === 'action_plan' && (() => {
        const allMilestonesFlat: Array<{ plan: PlannerItem; ms: PlannerActionMilestone; idx: number }> = [];
        let planSubTotal = 0;
        let planSubDone = 0;
        let completedPlansCount = 0;
        for (const p of actionPlans) {
          const prog = getPlanProgress(p);
          planSubTotal += prog.total;
          planSubDone += prog.completed;
          if (prog.total > 0 && prog.completed === prog.total) completedPlansCount += 1;
          const mss: PlannerActionMilestone[] = Array.isArray(p.data?.milestones) ? p.data.milestones : [];
          mss.forEach((ms, idx) => {
            allMilestonesFlat.push({ plan: p, ms, idx });
          });
        }

        const totalMilestonesCount = allMilestonesFlat.length;
        const doneMilestonesCount = allMilestonesFlat.filter(({ ms }) => Boolean(ms.done)).length;
        const plansPct =
          planSubTotal > 0
            ? Math.round((planSubDone / planSubTotal) * 100)
            : actionPlans.length > 0
            ? Math.round((completedPlansCount / actionPlans.length) * 100)
            : 0;
        const milestoneOverallPct =
          totalMilestonesCount > 0 ? Math.round((doneMilestonesCount / totalMilestonesCount) * 100) : 0;

        const totalGoalsCount = allGoalsList.length;
        const doneGoalsCount = allGoalsList.filter((g) => g.done).length;
        const goalsOverallPct =
          totalGoalsCount > 0 ? Math.round((doneGoalsCount / totalGoalsCount) * 100) : 0;

        return (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {actionPlanSection !== 'hub' && (
                <button
                  type="button"
                  onClick={() => setActionPlanSection('hub')}
                  className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                  title="Back to Action Plan Dashboard"
                  aria-label="Back to Action Plan Dashboard"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {actionPlanSection === 'hub'
                    ? 'Action Plan Dashboard'
                    : actionPlanSection === 'milestones'
                    ? `All Milestones (${totalMilestonesCount})`
                    : `All Action Plans (${actionPlans.length})`}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                  {actionPlanSection === 'hub'
                    ? 'All Action Plans, All Milestones & All Goals'
                    : actionPlanSection === 'milestones'
                    ? `${doneMilestonesCount} of ${totalMilestonesCount} completed (${milestoneOverallPct}%)`
                    : `${plansPct}% overall execution progress`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openNewPlanForVision(filterVisionId !== 'all' ? filterVisionId : undefined)}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Plan</span>
            </button>
          </div>

          {/* ACTION PLAN HUB: ONLY 3 CARDS WITH PROGRESS GROWTH LINE */}
          {actionPlanSection === 'hub' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {/* 1. All Action Plans Card */}
              <button
                type="button"
                onClick={() => setActionPlanSection('plans')}
                className="rounded-3xl border p-4 sm:p-5 text-left transition hover:shadow-md active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-4 bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 border-[#BFDBFE]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-white/85 border border-white flex items-center justify-center shadow-2xs shrink-0">
                    <Flag className="w-5 h-5 text-blue-600" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold bg-blue-100 text-blue-900 border-blue-200">
                    {actionPlans.length} Plan{actionPlans.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="space-y-2.5">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">{t('home.actionTitle')}</h3>
                    <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                      {planSubTotal > 0 ? `${planSubDone} of ${planSubTotal} steps done` : 'Tap to manage plans'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-blue-800">
                      <span>Growth</span>
                      <span>{plansPct}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-white/90 border border-blue-200/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all duration-500"
                        style={{ width: `${plansPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>

              {/* 2. All Milestones Card */}
              <button
                type="button"
                onClick={() => setActionPlanSection('milestones')}
                className="rounded-3xl border p-4 sm:p-5 text-left transition hover:shadow-md active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-4 bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-white/85 border border-white flex items-center justify-center shadow-2xs shrink-0">
                    <CheckSquare className="w-5 h-5 text-emerald-700" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold bg-emerald-100 text-emerald-900 border-emerald-200">
                    {doneMilestonesCount}/{totalMilestonesCount}
                  </span>
                </div>
                <div className="space-y-2.5">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">All Milestones</h3>
                    <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                      {doneMilestonesCount} completed of {totalMilestonesCount}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-emerald-800">
                      <span>Growth</span>
                      <span>{milestoneOverallPct}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-white/90 border border-emerald-200/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 transition-all duration-500"
                        style={{ width: `${milestoneOverallPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>

              {/* 3. All Goals Card */}
              <button
                type="button"
                onClick={() => setSubView('goal')}
                className="rounded-3xl border p-4 sm:p-5 text-left transition hover:shadow-md active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-4 bg-[#FFFBEB] hover:bg-[#FEF3C7]/80 border-[#FDE68A]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-white/85 border border-white flex items-center justify-center shadow-2xs shrink-0">
                    <Trophy className="w-5 h-5 text-amber-600" />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold bg-amber-100 text-amber-900 border-amber-200">
                    {doneGoalsCount}/{totalGoalsCount}
                  </span>
                </div>
                <div className="space-y-2.5">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">All Goals</h3>
                    <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                      {doneGoalsCount} achieved of {totalGoalsCount}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-800">
                      <span>Growth</span>
                      <span>{goalsOverallPct}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-white/90 border border-amber-200/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-500"
                        style={{ width: `${goalsOverallPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* ALL MILESTONES DRILL-DOWN LIST */}
          {actionPlanSection === 'milestones' && (
            <div className="space-y-2.5">
              {allMilestonesFlat.map(({ plan, ms, idx }) => {
                const subItems = ms.items || [];
                const doneSub = subItems.filter(isSubItemDone).length;
                const msPct =
                  subItems.length > 0
                    ? Math.round((doneSub / subItems.length) * 100)
                    : ms.done
                    ? 100
                    : 0;
                const msDone = Boolean(ms.done);
                const msTheme = MILESTONE_PASTEL_THEMES[idx % MILESTONE_PASTEL_THEMES.length];
                const msKey = `flat:${plan.id}:${ms.id}`;
                const isMsExpanded = Boolean(expandedMilestoneIds[msKey]);
                const toggleFlatMs = () =>
                  setExpandedMilestoneIds((prev) => ({ ...prev, [msKey]: !prev[msKey] }));

                return (
                  <div
                    key={`${plan.id}:${ms.id}`}
                    className={`rounded-2xl border shadow-2xs transition ${
                      msDone ? 'border-emerald-300 bg-emerald-50/70' : msTheme.card
                    }`}
                  >
                    {/* Clean Main Line: Green Checkbox | Milestone Headline | Date + Green Eye Button */}
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => handleToggleMilestone(plan, ms.id)}
                          className={`!p-0 w-5 h-5 rounded-md !border-2 !border-solid flex items-center justify-center shrink-0 transition cursor-pointer ${
                            msDone
                              ? '!bg-emerald-600 !border-emerald-600 text-white'
                              : '!bg-white !border-emerald-600 hover:!bg-emerald-50 text-emerald-600/35 hover:text-emerald-700'
                          }`}
                          title={msDone ? 'Mark milestone pending' : 'Mark milestone completed'}
                          aria-label={msDone ? 'Mark milestone pending' : 'Mark milestone completed'}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </button>

                        <button
                          type="button"
                          onClick={toggleFlatMs}
                          className="!p-0 !bg-transparent !border-0 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <span
                            className={`flex items-center gap-2 text-xs sm:text-sm font-extrabold break-words ${
                              msDone ? 'line-through text-slate-400' : 'text-slate-900'
                            }`}
                          >
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-black shrink-0 ${msTheme.chip}`}>
                              M{idx + 1}
                            </span>
                            <span className="truncate">{ms.title}</span>
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {(ms.startDate || ms.endDate) && (
                          <button
                            type="button"
                            onClick={toggleFlatMs}
                            className="inline-flex items-center gap-1 !px-2 sm:!px-2.5 !py-1 !rounded-lg !bg-white/95 hover:!bg-white !border !border-solid !border-slate-200/80 shadow-2xs text-slate-700 text-[10px] sm:text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            <Calendar className="w-3 h-3 text-teal-700 shrink-0" />
                            <span className="sm:hidden">
                              {formatShortRangeLabel(ms.startDate, ms.endDate)}
                            </span>
                            <span className="hidden sm:inline">
                              {ms.startDate || '...'} → {ms.endDate || '...'}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={toggleFlatMs}
                          title={isMsExpanded ? 'Minimise milestone' : 'Open milestone details'}
                          aria-label={isMsExpanded ? 'Minimise milestone' : 'Open milestone details'}
                          className={`!p-1.5 !rounded-lg !border !border-solid flex items-center justify-center shrink-0 transition cursor-pointer shadow-2xs ${
                            isMsExpanded
                              ? '!bg-emerald-700 !border-emerald-700 text-white'
                              : '!bg-emerald-600 !border-emerald-600 text-white hover:!bg-emerald-700'
                          }`}
                        >
                          {isMsExpanded ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Milestone Details (Opens & Minimises on Eye Click) */}
                    {isMsExpanded && (
                      <div className="px-3.5 sm:px-4 pb-4 pt-2.5 border-t border-slate-100 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-bold">
                              Plan: {plan.title}
                            </span>
                            {ms.time && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                <Clock className="w-3 h-3 text-teal-700" />
                                {ms.time}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setActionPlanSection('plans');
                              setExpandedPlanIds((prev) => ({ ...prev, [plan.id]: true }));
                              setExpandedMilestoneIds((prev) => ({
                                ...prev,
                                [`${plan.id}:${ms.id}`]: true,
                              }));
                            }}
                            className="!px-2.5 !py-1 !rounded-xl !bg-slate-100 hover:!bg-teal-50 text-teal-800 text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            Open in Plan →
                          </button>
                        </div>

                        {ms.notes && <p className="text-xs text-slate-600">{ms.notes}</p>}

                        {ms.imageUrl && (
                          <div className="aspect-video w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
                            <img src={ms.imageUrl} alt={ms.title} className="w-full h-full object-cover" />
                          </div>
                        )}

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                            <span>
                              {subItems.length > 0 ? `${doneSub}/${subItems.length} steps` : msDone ? 'Completed' : 'In progress'}
                            </span>
                            <span className="text-emerald-700">{msPct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-teal-500 transition-all"
                              style={{ width: `${msPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {allMilestonesFlat.length === 0 && (
                <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center text-xs font-semibold text-slate-500">
                  No milestones created yet. Open an Action Plan or tap <strong>+ New Plan</strong> to add milestones!
                </div>
              )}
            </div>
          )}

          {/* Filter by Vision Dropdown (Shown when inside All Action Plans list) */}
          {actionPlanSection === 'plans' && visions.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-extrabold text-slate-600 shrink-0 flex items-center gap-1">
                <Target className="w-3.5 h-3.5 text-teal-700" />
                <span>Vision:</span>
              </label>
              <select
                value={filterVisionId}
                onChange={(e) => setFilterVisionId(e.target.value)}
                className="flex-1 sm:flex-none sm:min-w-[260px] max-w-full px-3.5 py-2 rounded-2xl border border-teal-200 bg-white text-xs sm:text-sm font-bold text-slate-800 shadow-2xs focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                <option value="all">🎯 All Visions ({actionPlans.length})</option>
                {visions.map((v) => {
                  const cnt = actionPlans.filter((p) => p.data?.visionId === v.id).length;
                  return (
                    <option key={v.id} value={v.id}>
                      🎯 {v.title} ({cnt})
                    </option>
                  );
                })}
              </select>
            </div>
          )}

          {/* Create / Edit Action Plan Modal (Opens Only via Button!) */}
          {planFormOpen && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
              <form
                onSubmit={handleSavePlan}
                className="bg-white w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-teal-200 p-4 sm:p-6 shadow-2xl space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Flag className="w-4 h-4 text-teal-600" />
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      {editingPlanId ? 'Edit Action Plan' : 'New Action Plan Linked to Your Vision'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPlanFormOpen(false)}
                    className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                    aria-label="Close Plan Form"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Select Vision
                    </label>
                    <select
                      value={pVisionId}
                      onChange={(e) => setPVisionId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    >
                      <option value="">-- General / No Specific Vision --</option>
                      {visions.map((v) => (
                        <option key={v.id} value={v.id}>
                          [{v.category || 'Vision'}] {v.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Action Plan Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={pTitle}
                      onChange={(e) => setPTitle(e.target.value)}
                      placeholder="e.g., 90-Day Healthy Weight Reset Plan"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={pStartDate}
                      onChange={(e) => setPStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">End Date</label>
                    <input
                      type="date"
                      value={pEndDate}
                      onChange={(e) => setPEndDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-xs font-bold text-slate-700 mb-1">Preferred Time</label>
                    <input
                      type="time"
                      value={pTime}
                      onChange={(e) => setPTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Execution Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={pNotes}
                    onChange={(e) => setPNotes(e.target.value)}
                    placeholder="Key habits, diet guidelines, daily focus..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPlanFormOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={pSaving}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                  >
                    {pSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{editingPlanId ? 'Update Action Plan' : 'Save Action Plan'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Action Plan Cards with Nested Milestones */}
          {actionPlanSection === 'plans' && (
          <div className="space-y-5">
            {visiblePlans.map((plan) => {
              const linkedVision = plan.data?.visionId ? visionMap.get(plan.data.visionId) : undefined;
              const milestones: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
                ? plan.data.milestones
                : [];
              const prog = getPlanProgress(plan);
              const isExpanded = expandedPlanIds[plan.id] !== false; // default expanded for ease of use

              return (
                <div
                  key={plan.id}
                  className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden"
                >
                  {/* Compact Hero Action Plan Header (Vision Name Prominent & Space-Saving) */}
                  <div className="p-3 sm:p-4 bg-gradient-to-r from-[#ECFDF5] via-[#F0FDFA] to-[#F0F9FF] border-b border-teal-200/80 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {linkedVision?.data?.imageUrl && (
                          <img
                            src={linkedVision.data.imageUrl}
                            alt={linkedVision.title}
                            className="w-11 h-11 rounded-2xl object-cover border-2 border-white shadow-xs shrink-0"
                          />
                        )}
                        <div className="min-w-0 space-y-0.5 flex-1">
                          {linkedVision ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {linkedVision.category && (
                                <span className="px-2 py-0.5 rounded-full bg-teal-700 text-white text-[10px] font-extrabold uppercase tracking-wide shrink-0 shadow-2xs">
                                  {linkedVision.category}
                                </span>
                              )}
                              <h3 className="text-sm sm:text-lg font-black text-teal-950 tracking-tight leading-snug break-words">
                                🎯 {linkedVision.title}
                              </h3>
                            </div>
                          ) : (
                            <h3 className="text-sm sm:text-lg font-black text-teal-950 tracking-tight leading-snug break-words">
                              📋 {plan.title}
                            </h3>
                          )}

                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-bold text-slate-600">
                            {linkedVision && (
                              <span className="text-slate-800 font-extrabold truncate">
                                📋 {plan.title}
                              </span>
                            )}
                            {(plan.data?.startDate || plan.data?.endDate) && (
                              <span className="inline-flex items-center gap-1 text-teal-800">
                                <Calendar className="w-3 h-3 shrink-0" />
                                <span className="sm:hidden">
                                  {formatShortRangeLabel(plan.data?.startDate, plan.data?.endDate)}
                                </span>
                                <span className="hidden sm:inline">
                                  {plan.data?.startDate || '...'} → {plan.data?.endDate || '...'}
                                </span>
                              </span>
                            )}
                            {plan.data?.preferredTime && (
                              <span className="inline-flex items-center gap-1 text-slate-600">
                                <Clock className="w-3 h-3 text-teal-700 shrink-0" />
                                {plan.data.preferredTime}
                              </span>
                            )}
                          </div>
                          {plan.data?.notes && (
                            <p className="text-[11px] text-slate-600 truncate">{plan.data.notes}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewTarget({ planId: plan.id })}
                          className="!p-1.5 !rounded-xl !bg-emerald-600 hover:!bg-emerald-700 text-white !border !border-solid !border-emerald-600 cursor-pointer shadow-2xs"
                          title="Preview A4 Blueprint"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const closing = addingMilestonePlanId === plan.id && !editingMilestoneId;
                            setEditingMilestoneId(null);
                            setAddingMilestonePlanId(closing ? null : plan.id);
                            setMsTitle('');
                            setMsNotes('');
                            setMsImageUrl('');
                            setMsUploadError('');
                            setMsStartDate(plan.data?.startDate || getTodayStr());
                            setMsEndDate(plan.data?.endDate || addDaysStr(30));
                            setMsTime(plan.data?.preferredTime || '07:00');
                          }}
                          className="inline-flex items-center gap-1 !px-2.5 !py-1.5 !rounded-xl !bg-teal-700 hover:!bg-teal-800 text-white text-xs font-extrabold cursor-pointer shadow-2xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Milestone</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditPlan(plan)}
                          className="!p-1.5 !rounded-xl text-slate-500 hover:text-teal-700 hover:!bg-white cursor-pointer"
                          title="Edit Plan"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(plan.id)}
                          className="!p-1.5 !rounded-xl text-slate-400 hover:text-rose-600 hover:!bg-rose-50 cursor-pointer"
                          title="Delete Plan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPlanIds((prev) => ({ ...prev, [plan.id]: !isExpanded }))
                          }
                          className="!p-1.5 !rounded-xl text-slate-500 hover:!bg-white cursor-pointer"
                          title={isExpanded ? 'Collapse' : 'Expand'}
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Compact Overall Plan Progress */}
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] font-extrabold text-slate-700 shrink-0">
                        {milestones.length} Milestone{milestones.length === 1 ? '' : 's'}
                      </span>
                      <div className="flex-1 h-1.5 rounded-full bg-white border border-teal-200/80 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 transition-all"
                          style={{ width: `${prog.pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-extrabold text-teal-800 shrink-0">
                        {prog.total > 0 ? `${prog.completed}/${prog.total} (${prog.pct}%)` : '0%'}
                      </span>
                    </div>
                  </div>

                  {/* Body: Milestones Timeline */}
                  {isExpanded && (
                    <div className="p-4 sm:p-5 space-y-4">
                      {milestones.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-2">
                          <p className="text-xs font-semibold text-slate-600">
                            No milestones added yet in this Action Plan.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMilestoneId(null);
                              setAddingMilestonePlanId(plan.id);
                              setMsTitle('');
                              setMsNotes('');
                              setMsImageUrl('');
                              setMsUploadError('');
                              setMsStartDate(plan.data?.startDate || getTodayStr());
                              setMsEndDate(plan.data?.endDate || addDaysStr(30));
                              setMsTime(plan.data?.preferredTime || '07:00');
                            }}
                            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add Milestone 1
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {milestones.map((ms, idx) => {
                            const subItems = ms.items || [];
                            const msDoneCount = subItems.filter(isSubItemDone).length;
                            const composerKey = `${plan.id}:${ms.id}`;
                            const isComposing = activeSubComposerKey === composerKey;
                            const isMsExpanded = Boolean(expandedMilestoneIds[composerKey]) || isComposing;
                            const toggleMsExpand = () =>
                              setExpandedMilestoneIds((prev) => ({
                                ...prev,
                                [composerKey]: !isMsExpanded,
                              }));

                            const msDone = Boolean(ms.done);
                            const msTheme = MILESTONE_PASTEL_THEMES[idx % MILESTONE_PASTEL_THEMES.length];
                            return (
                              <div
                                key={ms.id}
                                className={`rounded-2xl border shadow-2xs transition ${
                                  msDone ? 'border-emerald-300 bg-emerald-50/70' : msTheme.card
                                }`}
                              >
                                {/* Clean Main Line: Green Checkbox | Milestone Headline | Date + Green Eye Button */}
                                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                                  <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleMilestone(plan, ms.id)}
                                      title={msDone ? 'Mark milestone pending' : 'Mark milestone completed'}
                                      aria-label={msDone ? 'Mark milestone pending' : 'Mark milestone completed'}
                                      className={`!p-0 w-5 h-5 rounded-md !border-2 !border-solid flex items-center justify-center shrink-0 transition cursor-pointer ${
                                        msDone
                                          ? '!bg-emerald-600 !border-emerald-600 text-white'
                                          : '!bg-white !border-emerald-600 hover:!bg-emerald-50 text-emerald-600/35 hover:text-emerald-700'
                                      }`}
                                    >
                                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={toggleMsExpand}
                                      className="!p-0 !bg-transparent !border-0 min-w-0 flex-1 text-left cursor-pointer"
                                    >
                                      <span
                                        className={`flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-extrabold break-words ${
                                          msDone ? 'line-through text-slate-400' : 'text-slate-900'
                                        }`}
                                      >
                                        <span className={`px-1.5 sm:px-2 py-0.5 rounded-full border text-[10px] font-black shrink-0 ${msTheme.chip}`}>
                                          <span className="sm:hidden">M{idx + 1}</span>
                                          <span className="hidden sm:inline">Milestone {idx + 1}</span>
                                        </span>
                                        <span className="break-words">{ms.title}</span>
                                      </span>
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                                    {(ms.startDate || ms.endDate) && (
                                      <button
                                        type="button"
                                        onClick={toggleMsExpand}
                                        className="inline-flex items-center gap-1 !px-2 sm:!px-2.5 !py-1 !rounded-lg !bg-white/95 hover:!bg-white !border !border-solid !border-slate-200/80 shadow-2xs text-slate-700 text-[10px] sm:text-[11px] font-bold shrink-0 cursor-pointer"
                                      >
                                        <Calendar className="w-3 h-3 text-teal-700 shrink-0" />
                                        <span className="sm:hidden">
                                          {formatShortRangeLabel(ms.startDate, ms.endDate)}
                                        </span>
                                        <span className="hidden sm:inline">
                                          {ms.startDate || '...'} → {ms.endDate || '...'}
                                        </span>
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={toggleMsExpand}
                                      title={isMsExpanded ? 'Minimise milestone' : 'Open milestone details'}
                                      aria-label={isMsExpanded ? 'Minimise milestone' : 'Open milestone details'}
                                      className={`!p-1.5 !rounded-lg !border !border-solid flex items-center justify-center shrink-0 transition cursor-pointer shadow-2xs ${
                                        isMsExpanded
                                          ? '!bg-emerald-700 !border-emerald-700 text-white'
                                          : '!bg-emerald-600 !border-emerald-600 text-white hover:!bg-emerald-700'
                                      }`}
                                    >
                                      {isMsExpanded ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                  </div>
                                </div>

                                {/* Expanded Milestone Inside Panel (Goals, Tasks, Reminders, Notes, Edit, Delete) */}
                                {isMsExpanded && (
                                  <div className="px-3.5 sm:px-4 pb-3.5 pt-2.5 border-t border-slate-100 bg-slate-50/40 space-y-3 rounded-b-2xl">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                      <div className="space-y-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold uppercase">
                                            Milestone {idx + 1}
                                          </span>
                                          {ms.time && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-600">
                                              <Clock className="w-3 h-3 text-teal-700" />
                                              {ms.time}
                                            </span>
                                          )}
                                          <span className="text-[11px] font-bold text-teal-700">
                                            ({msDoneCount}/{subItems.length} done)
                                          </span>
                                        </div>
                                        {ms.notes && (
                                          <p className="text-xs text-slate-600">{ms.notes}</p>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => openSubComposer(plan.id, ms, 'goal')}
                                          className="!px-2.5 !py-1.5 !rounded-xl !bg-amber-50 hover:!bg-amber-100 !border !border-solid !border-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer"
                                        >
                                          + Goal
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openSubComposer(plan.id, ms, 'task')}
                                          className="!px-2.5 !py-1.5 !rounded-xl !bg-teal-50 hover:!bg-teal-100 !border !border-solid !border-teal-200 text-teal-900 text-[11px] font-bold cursor-pointer"
                                        >
                                          + Task
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openSubComposer(plan.id, ms, 'reminder')}
                                          className="!px-2.5 !py-1.5 !rounded-xl !bg-rose-50 hover:!bg-rose-100 !border !border-solid !border-rose-200 text-rose-900 text-[11px] font-bold cursor-pointer"
                                        >
                                          + Reminder
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openEditMilestone(plan.id, ms)}
                                          className="!p-1.5 !rounded-xl text-slate-500 hover:text-teal-700 hover:!bg-white cursor-pointer"
                                          title="Edit Milestone"
                                        >
                                          <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteMilestone(plan, ms.id)}
                                          className="!p-1.5 !rounded-xl text-slate-400 hover:text-rose-600 hover:!bg-white cursor-pointer"
                                          title="Delete Milestone"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    {ms.imageUrl && (
                                      <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-900 flex items-center justify-center">
                                        <img
                                          src={ms.imageUrl}
                                          alt={ms.title}
                                          className="w-full h-full object-contain"
                                        />
                                      </div>
                                    )}

                                {/* Inline Sub-Item Composer (Goal / Task / Reminder) */}
                                {isComposing && (
                                  <form
                                    onSubmit={(e) => handleAddSubItem(e, plan, ms)}
                                    className="p-3.5 rounded-2xl bg-white border border-teal-200 space-y-3 shadow-xs"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex gap-1.5">
                                        {(
                                          [
                                            { k: 'goal', l: '🎯 Goal' },
                                            { k: 'task', l: '✅ Task (Syncs to Alarms)' },
                                            { k: 'reminder', l: '⏰ Reminder (Auto-Ring + WA)' },
                                          ] as Array<{ k: 'goal' | 'task' | 'reminder'; l: string }>
                                        ).map((opt) => (
                                          <button
                                            key={opt.k}
                                            type="button"
                                            onClick={() => {
                                              setSubKind(opt.k);
                                              if (opt.k === 'task') setSubRepeat('daily');
                                              if (opt.k === 'reminder') setSubRepeat('daily');
                                            }}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                              subKind === opt.k
                                                ? 'bg-teal-700 text-white border-teal-700'
                                                : 'bg-slate-50 text-slate-700 border-slate-200'
                                            }`}
                                          >
                                            {opt.l}
                                          </button>
                                        ))}
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingSubItemId(null);
                                          setActiveSubComposerKey(null);
                                        }}
                                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                                      >
                                        <X className="w-4 h-4" />
                                      </button>
                                    </div>

                                    <input
                                      type="text"
                                      required
                                      value={subTitle}
                                      onChange={(e) => setSubTitle(e.target.value)}
                                      placeholder={
                                        subKind === 'goal'
                                          ? 'e.g., Lose 3 kg safely'
                                          : subKind === 'task'
                                          ? 'e.g., 40-min morning brisk walk'
                                          : 'e.g., Drink warm jeera water & weigh-in'
                                      }
                                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                                    />

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{t('common.startDate')}</label>
                                        <input
                                          type="date"
                                          value={subStartDate}
                                          onChange={(e) => setSubStartDate(e.target.value)}
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{t('common.endDate')}</label>
                                        <input
                                          type="date"
                                          value={subEndDate}
                                          onChange={(e) => setSubEndDate(e.target.value)}
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{t('common.time')}</label>
                                        <input
                                          type="time"
                                          value={subTime}
                                          onChange={(e) => setSubTime(e.target.value)}
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                                        />
                                      </div>
                                    </div>

                                    {(subKind === 'task' || subKind === 'reminder') && (
                                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                                        <div>
                                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Repeat</label>
                                          <select
                                            value={subRepeat}
                                            onChange={(e) => setSubRepeat(e.target.value as PlannerRepeatType)}
                                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                                          >
                                            <option value="once">Once</option>
                                            <option value="daily">Daily</option>
                                            <option value="weekly">Weekly</option>
                                            <option value="monthly">Monthly</option>
                                          </select>
                                        </div>

                                        <div>
                                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Alert Type</label>
                                          <select
                                            value={subAlertMode}
                                            onChange={(e) => setSubAlertMode(e.target.value as PlannerAlertMode)}
                                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                                          >
                                            <option value="both">Auto-Ring + Notification</option>
                                            <option value="alarm">Auto-Ringing Alarm</option>
                                            <option value="notification">Notification Only</option>
                                          </select>
                                        </div>

                                        <label className="flex items-center gap-2 pt-3 sm:pt-4 text-xs font-bold text-emerald-900 cursor-pointer">
                                          <input
                                            type="checkbox"
                                            checked={subWhatsapp}
                                            onChange={(e) => setSubWhatsapp(e.target.checked)}
                                            className="w-4 h-4 accent-emerald-600"
                                          />
                                          <span>Send WhatsApp Reminder</span>
                                        </label>
                                      </div>
                                    )}

                                    <div className="flex justify-end">
                                      <button
                                        type="submit"
                                        disabled={subSaving}
                                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                                      >
                                        {subSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                        <span>{editingSubItemId ? 'Update Item' : 'Save to Milestone'}</span>
                                      </button>
                                    </div>
                                  </form>
                                )}

                                {/* Sub-Items List inside Milestone */}
                                {subItems.length > 0 && (
                                  <div className="space-y-2">
                                    {subItems.map((sub) => {
                                      const done = isSubItemDone(sub);
                                      const badgeStyle =
                                        sub.kind === 'goal'
                                          ? 'bg-amber-100 text-amber-900'
                                          : sub.kind === 'task'
                                          ? 'bg-teal-100 text-teal-900'
                                          : 'bg-rose-100 text-rose-900';
                                      const badgeLabel =
                                        sub.kind === 'goal'
                                          ? '🎯 Goal'
                                          : sub.kind === 'task'
                                          ? '✅ Task'
                                          : '⏰ Reminder';
                                      return (
                                        <div
                                          key={sub.id}
                                          className={`flex items-start justify-between gap-2.5 p-2.5 rounded-xl bg-white border ${
                                            done ? 'border-emerald-200 bg-emerald-50/25' : 'border-slate-200'
                                          }`}
                                        >
                                          <div className="flex items-start gap-2.5 min-w-0">
                                            <button
                                              type="button"
                                              onClick={() => handleToggleSubItem(plan, ms.id, sub)}
                                              title={done ? 'Mark pending' : 'Mark completed'}
                                              style={{
                                                width: '22px',
                                                height: '22px',
                                                minWidth: '22px',
                                                minHeight: '22px',
                                                padding: 0,
                                                borderRadius: '6px',
                                                border: done ? '2px solid #16a34a' : '2px solid #4ade80',
                                                backgroundColor: done ? '#bbf7d0' : '#f0fdf4',
                                                color: done ? '#15803d' : 'rgba(22, 163, 74, 0.42)',
                                              }}
                                              className="mt-0.5 flex items-center justify-center shrink-0 cursor-pointer transition shadow-xs"
                                            >
                                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                                            </button>
                                            <div className="space-y-1 min-w-0">
                                              <div className="flex flex-wrap items-center gap-1.5">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeStyle}`}>
                                                  {badgeLabel}
                                                </span>
                                                <span
                                                  className={`text-xs sm:text-sm font-bold ${
                                                    done ? 'line-through text-slate-400' : 'text-slate-900'
                                                  }`}
                                                >
                                                  {sub.title}
                                                </span>
                                              </div>
                                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                                <span>📅 {sub.startDate} → {sub.endDate}</span>
                                                <span>⏰ {sub.time}</span>
                                                {sub.repeatType && sub.repeatType !== 'once' && (
                                                  <span className="text-teal-700 font-semibold">🔁 {sub.repeatType}</span>
                                                )}
                                                {sub.whatsappReminder && (
                                                  <span className="inline-flex items-center gap-0.5 text-emerald-700 font-semibold">
                                                    <MessageCircle className="w-3 h-3" /> WhatsApp
                                                  </span>
                                                )}
                                                {sub.alertMode && (
                                                  <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                                                    {sub.alertMode === 'notification' ? (
                                                      <Bell className="w-3 h-3" />
                                                    ) : (
                                                      <AlarmClock className="w-3 h-3" />
                                                    )}
                                                    {sub.alertMode === 'both' ? 'Alarm+Alert' : sub.alertMode}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          </div>

                                          <div className="flex items-center gap-1 shrink-0">
                                            <button
                                              type="button"
                                              onClick={() => openEditSubItem(plan.id, ms, sub)}
                                              className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-slate-50 cursor-pointer"
                                              title="Edit"
                                            >
                                              <Edit3 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteSubItem(plan, ms.id, sub)}
                                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                                              title="Delete"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {visiblePlans.length === 0 && (
              <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center space-y-2">
                <Flag className="w-8 h-8 text-teal-600 mx-auto" />
                <p className="text-sm font-bold text-slate-800">No Action Plans yet</p>
                <p className="text-xs text-slate-500">
                  Create an Action Plan, link it to a Vision (like &ldquo;My weight is 70 kg&rdquo;), and break it into Milestones with Goals, Tasks &amp; Reminders.
                </p>
              </div>
            )}
          </div>
          )}

          {/* Add / Edit Milestone Modal (Opens Only via + Add Milestone or Edit Button!) */}
          {addingMilestonePlanId && (() => {
            const targetPlan = actionPlans.find((p) => p.id === addingMilestonePlanId);
            if (!targetPlan) return null;
            return (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-start sm:items-center justify-center pt-16 sm:pt-4 px-3 sm:px-4">
                <form
                  onSubmit={(e) => handleAddMilestone(e, targetPlan)}
                  className="bg-white w-full sm:max-w-xl max-h-[84vh] sm:max-h-[90vh] overflow-y-auto rounded-3xl border border-teal-200 p-4 sm:p-6 shadow-2xl space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-extrabold text-teal-900 truncate">
                      {editingMilestoneId ? 'Edit Milestone' : `New Milestone for “${targetPlan.title}”`}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMilestoneId(null);
                        setAddingMilestonePlanId(null);
                        setMsTitle('');
                        setMsNotes('');
                        setMsImageUrl('');
                        setMsUploadError('');
                      }}
                      className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                      aria-label="Close Milestone Form"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={msTitle}
                      onChange={(e) => setMsTitle(e.target.value)}
                      placeholder="Milestone title (e.g., Phase 1: Reach 75 kg)"
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                    />
                    <input
                      type="text"
                      value={msNotes}
                      onChange={(e) => setMsNotes(e.target.value)}
                      placeholder="Notes / focus (Optional)"
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('common.startDate')}</label>
                      <input
                        type="date"
                        value={msStartDate}
                        onChange={(e) => setMsStartDate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('common.endDate')}</label>
                      <input
                        type="date"
                        value={msEndDate}
                        onChange={(e) => setMsEndDate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">{t('common.time')}</label>
                      <input
                        type="time"
                        value={msTime}
                        onChange={(e) => setMsTime(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </div>
                  </div>

                  {/* Milestone Photo (16:9) Upload */}
                  <div className="p-3 rounded-2xl bg-slate-50 border border-dashed border-teal-300 flex flex-col sm:flex-row items-start sm:items-center gap-3.5">
                    {msImageUrl ? (
                      <div className="relative aspect-video w-full sm:w-48 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-slate-900">
                        <img
                          src={msImageUrl}
                          alt="Milestone preview"
                          className="w-full h-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => setMsImageUrl('')}
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-900/75 text-white hover:bg-rose-600 cursor-pointer"
                          title="Remove milestone image"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="aspect-video w-28 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 shrink-0">
                        <ImagePlus className="w-6 h-6" />
                      </div>
                    )}

                    <div className="flex-1 space-y-1 min-w-0">
                      <div className="text-xs font-bold text-slate-800">
                        Milestone Photo — 16:9 Full View (Optional)
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Add an inspiring 16:9 image for this milestone.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <label
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:border-teal-600 text-xs font-bold text-slate-800 ${
                            msUploading ? 'opacity-50 cursor-wait' : 'cursor-pointer'
                          }`}
                        >
                          <input
                            ref={msFileInputRef}
                            type="file"
                            accept="image/*"
                            disabled={msUploading}
                            onChange={handleUploadMilestoneImage}
                            className="sr-only"
                          />
                          {msUploading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                          ) : (
                            <ImagePlus className="w-3.5 h-3.5 text-teal-700" />
                          )}
                          <span>
                            {msUploading
                              ? 'Uploading...'
                              : msImageUrl
                              ? 'Change Milestone Photo'
                              : 'Upload 16:9 Photo'}
                          </span>
                        </label>
                      </div>
                      {msUploadError && (
                        <p className="text-[11px] font-semibold text-rose-600">{msUploadError}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMilestoneId(null);
                        setAddingMilestonePlanId(null);
                        setMsTitle('');
                        setMsNotes('');
                        setMsImageUrl('');
                        setMsUploadError('');
                      }}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={msUploading}
                      className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {editingMilestoneId ? 'Save Changes' : 'Save Milestone'}
                    </button>
                  </div>
                </form>
              </div>
            );
          })()}
        </div>
        );
      })()}

      {/* ═════════════════════════════════════════════ */}
      {/* TAB 3: GOALS DASHBOARD (CARDS ONLY -> CLICK CARD TO OPEN LIST) */}
      {/* ═════════════════════════════════════════════ */}
      {subView === 'goal' && (() => {
        const activeGoalsCount = allGoalsList.filter((g) => !g.done).length;
        const doneGoalsCount = allGoalsList.filter((g) => g.done).length;
        const milestoneGoalsCount = allGoalsList.filter((g) => Boolean(g.sourceMilestone)).length;
        const quickGoalsCount = allGoalsList.filter((g) => !g.sourceMilestone).length;
        const visibleGoals = allGoalsList.filter((g) => {
          if (goalFilter === 'active') return !g.done;
          if (goalFilter === 'completed') return g.done;
          if (goalFilter === 'milestone') return Boolean(g.sourceMilestone);
          if (goalFilter === 'quick') return !g.sourceMilestone;
          return true;
        });

        const goalHeaderTitle =
          goalFilter === 'active'
            ? 'Active Goals'
            : goalFilter === 'completed'
            ? 'Completed Goals'
            : goalFilter === 'milestone'
            ? 'From Milestones'
            : goalFilter === 'quick'
            ? 'Quick Goals'
            : 'My Goals';

        return (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {goalFilter !== null && (
                <button
                  type="button"
                  onClick={() => setGoalFilter(null)}
                  className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                  title="Back to Goals Dashboard"
                  aria-label="Back to Goals Dashboard"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                  {goalHeaderTitle}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                  {goalFilter === null
                    ? 'Tap any card to view & manage goals'
                    : `${visibleGoals.length} goal${visibleGoals.length === 1 ? '' : 's'} in this view`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingGoalId(null);
                setEditingGoalEntry(null);
                setGTitle('');
                setGNotes('');
                setGCategory('Health');
                setGDeadline(addDaysStr(30));
                setGoalFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Goal</span>
            </button>
          </div>

          {/* 4 Pastel Filter Dashboard Cards (Shown ONLY on Hub; click any card to go inside) */}
          {goalFilter === null && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                key: 'active' as const,
                label: 'Active Goals',
                sub: 'In progress targets',
                count: activeGoalsCount,
                icon: Trophy,
                cardCls: 'bg-[#FFFBEB] hover:bg-[#FEF3C7]/80 border-[#FDE68A]',
                iconCls: 'text-amber-600',
              },
              {
                key: 'completed' as const,
                label: 'Completed',
                sub: 'Achieved goals',
                count: doneGoalsCount,
                icon: Check,
                cardCls: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0]',
                iconCls: 'text-emerald-700',
              },
              {
                key: 'milestone' as const,
                label: 'From Milestones',
                sub: 'Action plan targets',
                count: milestoneGoalsCount,
                icon: Target,
                cardCls: 'bg-[#EEF2FF] hover:bg-[#E0E7FF]/80 border-[#C7D2FE]',
                iconCls: 'text-indigo-700',
              },
              {
                key: 'quick' as const,
                label: 'Quick Goals',
                sub: 'Standalone goals',
                count: quickGoalsCount,
                icon: Zap,
                cardCls: 'bg-[#F0F9FF] hover:bg-[#E0F2FE]/80 border-[#BAE6FD]',
                iconCls: 'text-sky-700',
              },
            ].map((card) => {
              const CIcon = card.icon;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setGoalFilter(card.key)}
                  className={`rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2.5 ${card.cardCls}`}
                >
                  <CIcon className={`w-5 h-5 ${card.iconCls}`} />
                  <div>
                    <div className="text-xl font-black text-slate-900 leading-tight">{card.count}</div>
                    <div className="text-xs font-extrabold text-slate-900 mt-0.5">{card.label}</div>
                    <div className="text-[11px] font-medium text-slate-600 truncate">{card.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
          )}

          {/* Add / Edit Goal Modal (Opens Only via Button!) */}
          {goalFormOpen && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
              <form
                onSubmit={handleAddStandaloneGoal}
                className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl border border-slate-200 p-4 sm:p-6 shadow-2xl space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-600" />
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      {editingGoalId ? 'Edit Goal' : 'Add Quick Goal'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGoalId(null);
                      setEditingGoalEntry(null);
                      setGoalFormOpen(false);
                    }}
                    className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                    aria-label="Close Goal Form"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Goal Title *</label>
                  <input
                    type="text"
                    required
                    value={gTitle}
                    onChange={(e) => setGTitle(e.target.value)}
                    placeholder="e.g., Complete 10,000 steps daily"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label className="text-xs font-bold text-slate-700">Category</label>
                      {onOpenCategoryManager && (
                        <button
                          type="button"
                          onClick={() => onOpenCategoryManager('vision')}
                          className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                        >
                          + Manage
                        </button>
                      )}
                    </div>
                    <select
                      value={gCategory}
                      onChange={(e) => setGCategory(e.target.value)}
                      aria-label="Goal category"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                    >
                      {categorySuggestions.length === 0 && <option value="General">General</option>}
                      {gCategory && !categorySuggestions.includes(gCategory) && (
                        <option value={gCategory}>{gCategory}</option>
                      )}
                      {categorySuggestions.map((catName) => (
                        <option key={catName} value={catName}>
                          {catName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Target Date</label>
                    <input
                      type="date"
                      value={gDeadline}
                      onChange={(e) => setGDeadline(e.target.value)}
                      className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Metric / Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={gNotes}
                    onChange={(e) => setGNotes(e.target.value)}
                    placeholder="Target milestone details..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGoalId(null);
                      setEditingGoalEntry(null);
                      setGoalFormOpen(false);
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-bold text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={gSaving}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{gSaving ? 'Saving...' : editingGoalId ? 'Save Changes' : 'Save Goal'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {goalFilter !== null && (
          <div className="space-y-2.5">
            {visibleGoals.map((entry, idx) => {
              const goalDone = entry.done;
              const gTheme = MILESTONE_PASTEL_THEMES[idx % MILESTONE_PASTEL_THEMES.length];
              const isGoalExpanded = Boolean(expandedGoalKeys[entry.key]);
              const toggleGoalExpand = () =>
                setExpandedGoalKeys((prev) => ({ ...prev, [entry.key]: !prev[entry.key] }));

              return (
              <div
                key={entry.key}
                className={`rounded-2xl border shadow-2xs transition ${
                  goalDone ? 'border-emerald-300 bg-emerald-50/70' : gTheme.card
                }`}
              >
                {/* Clean Main Line: Green Checkbox | Goal Headline | Short Date + Green Eye Button */}
                <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handleToggleGoalEntry(entry)}
                      title={goalDone ? 'Mark pending' : 'Mark completed'}
                      aria-label={goalDone ? 'Mark pending' : 'Mark completed'}
                      className={`!p-0 w-5 h-5 rounded-md !border-2 !border-solid flex items-center justify-center shrink-0 transition cursor-pointer ${
                        goalDone
                          ? '!bg-emerald-600 !border-emerald-600 text-white'
                          : '!bg-white !border-emerald-600 hover:!bg-emerald-50 text-emerald-600/35 hover:text-emerald-700'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </button>

                    <button
                      type="button"
                      onClick={toggleGoalExpand}
                      className="!p-0 !bg-transparent !border-0 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span
                        className={`block text-xs sm:text-sm font-extrabold break-words ${
                          goalDone ? 'line-through text-slate-400' : 'text-slate-900'
                        }`}
                      >
                        {entry.title}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    {entry.targetDate && (
                      <button
                        type="button"
                        onClick={toggleGoalExpand}
                        className="inline-flex items-center gap-1 !px-2 sm:!px-2.5 !py-1 !rounded-lg !bg-white/95 hover:!bg-white !border !border-solid !border-slate-200/80 shadow-2xs text-slate-700 text-[10px] sm:text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        <Calendar className="w-3 h-3 text-teal-700 shrink-0" />
                        <span className="sm:hidden">
                          {entry.startDate
                            ? formatShortRangeLabel(entry.startDate, entry.targetDate)
                            : formatShortDateLabel(entry.targetDate)}
                        </span>
                        <span className="hidden sm:inline">
                          {entry.startDate ? `${entry.startDate} → ` : ''}
                          {entry.targetDate}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={toggleGoalExpand}
                      title={isGoalExpanded ? 'Minimise goal' : 'Open goal details'}
                      aria-label={isGoalExpanded ? 'Minimise goal' : 'Open goal details'}
                      className={`!p-1.5 !rounded-lg !border !border-solid flex items-center justify-center shrink-0 transition cursor-pointer shadow-2xs ${
                        isGoalExpanded
                          ? '!bg-emerald-700 !border-emerald-700 text-white'
                          : '!bg-emerald-600 !border-emerald-600 text-white hover:!bg-emerald-700'
                      }`}
                    >
                      {isGoalExpanded ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Goal Inside Details (Opens & Minimises on Eye / Headline Click) */}
                {isGoalExpanded && (
                  <div className="px-3.5 sm:px-4 pb-3.5 pt-2.5 border-t border-slate-200/70 bg-white/75 space-y-2 rounded-b-2xl">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${gTheme.chip}`}>
                          {entry.sourceMilestone ? '🎯 Milestone Goal' : 'Goal'}
                        </span>
                        {entry.category && (
                          <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 text-[11px] font-semibold">
                            {entry.category}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditGoalEntry(entry)}
                          className="!p-1.5 !rounded-xl text-slate-500 hover:text-teal-700 hover:!bg-white transition cursor-pointer"
                          title="Edit Goal"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGoalEntry(entry)}
                          className="!p-1.5 !rounded-xl text-slate-400 hover:text-rose-600 hover:!bg-rose-50 transition cursor-pointer"
                          title="Delete Goal"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {entry.notes && (
                      <p className="text-xs text-slate-600 leading-relaxed break-words">
                        {entry.notes}
                      </p>
                    )}
                  </div>
                )}
              </div>
              );
            })}

            {visibleGoals.length === 0 && (
              <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center text-xs font-semibold text-slate-500">
                No goals in this view yet. Tap <strong>+ Add Goal</strong> above to add one!
              </div>
            )}
          </div>
          )}
        </div>
        );
      })()}
      {/* A4 Vision Blueprint Preview + PDF Download Modal */}
      {previewData && (
        <VisionA4PreviewModal
          vision={previewData.vision}
          actionPlans={previewData.actionPlans}
          tasks={tasks}
          onClose={() => setPreviewTarget(null)}
        />
      )}
    </div>
  );
}
