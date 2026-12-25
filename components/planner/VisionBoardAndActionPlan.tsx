'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  Flag,
  ImagePlus,
  Loader2,
  MessageCircle,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { compressPlannerImage } from '@/lib/plannerImageCompress';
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

  // ── VISION FORM STATE ──
  const [editingVisionId, setEditingVisionId] = useState<string | null>(null);
  const [visionFormOpen, setVisionFormOpen] = useState<boolean>(visions.length === 0);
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

  const handleUploadVisionImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVUploadError('');
    setVUploading(true);
    try {
      const optimized = await compressPlannerImage(file, {
        maxDimension: 1280,
        targetBytes: 240 * 1024,
      });
      const form = new FormData();
      form.append('file', optimized);
      form.append('folder', 'planner-visions');
      const res = await fetch('/api/planner/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.url) {
        setVUploadError(json?.error || 'Could not upload image.');
        return;
      }
      setVImageUrl(json.url);
    } catch {
      setVUploadError('Network error while uploading image.');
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

  // ── ACTION PLAN FORM STATE ──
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
    } finally {
      setPSaving(false);
    }
  };

  // ── MILESTONE CRUD STATE INSIDE AN ACTION PLAN ──
  const [expandedPlanIds, setExpandedPlanIds] = useState<Record<string, boolean>>({});
  const [addingMilestonePlanId, setAddingMilestonePlanId] = useState<string | null>(null);
  const [msTitle, setMsTitle] = useState('');
  const [msStartDate, setMsStartDate] = useState(getTodayStr());
  const [msEndDate, setMsEndDate] = useState(addDaysStr(30));
  const [msTime, setMsTime] = useState('07:00');
  const [msNotes, setMsNotes] = useState('');

  // Milestone Sub-Item Composer (Goal / Task / Reminder)
  const [activeSubComposerKey, setActiveSubComposerKey] = useState<string | null>(null); // `${planId}:${msId}`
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

  const handleAddMilestone = async (e: React.FormEvent, plan: PlannerItem) => {
    e.preventDefault();
    if (!msTitle.trim()) return;
    const current: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
      ? plan.data.milestones
      : [];
    const newMs: PlannerActionMilestone = {
      id: newLocalId('ms'),
      title: msTitle.trim(),
      startDate: msStartDate,
      endDate: msEndDate,
      time: msTime || '07:00',
      notes: msNotes.trim(),
      items: [],
    };
    await persistMilestones(plan, [...current, newMs]);
    setMsTitle('');
    setMsNotes('');
    setAddingMilestonePlanId(null);
    setExpandedPlanIds((prev) => ({ ...prev, [plan.id]: true }));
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
    setSubKind(kind);
    setSubTitle('');
    setSubStartDate(ms.startDate || getTodayStr());
    setSubEndDate(ms.endDate || addDaysStr(30));
    setSubTime(ms.time || '07:00');
    setSubRepeat(kind === 'task' ? 'daily' : 'once');
    setSubAlertMode('both');
    setSubWhatsapp(true);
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
      let linkedTaskId: string | undefined;
      const vis = plan.data?.visionId ? visionMap.get(plan.data.visionId) : undefined;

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
        id: newLocalId('sub'),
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
      };

      const current: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
        ? plan.data.milestones
        : [];
      const next = current.map((m) =>
        m.id === ms.id ? { ...m, items: [...(m.items || []), newSub] } : m
      );
      await persistMilestones(plan, next);
      setSubTitle('');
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

  // ── STANDALONE GOALS QUICK FORM ──
  const [gTitle, setGTitle] = useState('');
  const [gCategory, setGCategory] = useState('Health');
  const [gDeadline, setGDeadline] = useState(addDaysStr(30));
  const [gNotes, setGNotes] = useState('');
  const [gSaving, setGSaving] = useState(false);

  const handleAddStandaloneGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gTitle.trim()) return;
    setGSaving(true);
    try {
      await onSaveItem({
        itemType: 'goal',
        title: gTitle.trim(),
        category: gCategory.trim() || 'Personal Goals',
        data: { targetDate: gDeadline, notes: gNotes.trim() },
      });
      setGTitle('');
      setGNotes('');
    } finally {
      setGSaving(false);
    }
  };

  const visiblePlans = useMemo(() => {
    if (filterVisionId === 'all') return actionPlans;
    return actionPlans.filter((p) => p.data?.visionId === filterVisionId);
  }, [actionPlans, filterVisionId]);

  return (
    <div className="space-y-6">
      {/* Mobile Compact 1-Line Dropdown */}
      <div className="sm:hidden">
        <select
          value={subView}
          onChange={(e) => setSubView(e.target.value as SubView)}
          aria-label="Vision section"
          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-teal-900 shadow-xs"
        >
          <option value="vision">🎯 My Vision Board ({visions.length})</option>
          <option value="action_plan">🚩 Action Plans &amp; Milestones ({actionPlans.length})</option>
          <option value="goal">🏆 Quick Goals ({standaloneGoals.length})</option>
        </select>
      </div>

      {/* Desktop Sub-Tabs */}
      <div className="hidden sm:flex flex-wrap gap-2">
        {(
          [
            { id: 'vision', label: 'My Vision Board', icon: Target, count: visions.length },
            { id: 'action_plan', label: 'Action Plans & Milestones', icon: Flag, count: actionPlans.length },
            { id: 'goal', label: 'Quick Goals', icon: Trophy, count: standaloneGoals.length },
          ] as Array<{ id: SubView; label: string; icon: React.ComponentType<{ className?: string }>; count: number }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                active
                  ? 'bg-teal-700 text-white border-teal-700 shadow-md'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ═════════════════════════════════════════════ */}
      {/* TAB 1: VISION BOARD (WITH PHOTO & CATEGORY) */}
      {/* ═════════════════════════════════════════════ */}
      {subView === 'vision' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                My Vision Board
              </h2>
              <p className="text-xs text-slate-500">
                Add your clear life vision, category, target numbers, dates &amp; inspiring vision image.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (visionFormOpen) {
                  resetVisionForm();
                  setVisionFormOpen(false);
                } else {
                  resetVisionForm();
                  setVisionFormOpen(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
            >
              {visionFormOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{visionFormOpen ? 'Close Form' : 'Add Vision'}</span>
            </button>
          </div>

          {visionFormOpen && (
            <form
              onSubmit={handleSaveVision}
              className="bg-white rounded-3xl border border-teal-200 p-4 sm:p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {editingVisionId ? 'Edit Vision' : 'Create New Vision'}
                </h3>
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
                        + Add / Edit / Delete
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start Date</label>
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
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleUploadVisionImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={vUploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:border-teal-600 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      {vUploading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5 text-teal-700" />
                      )}
                      <span>{vUploading ? 'Uploading...' : vImageUrl ? 'Change Vision Photo' : 'Upload Vision Photo'}</span>
                    </button>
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

              <div className="flex justify-end gap-2">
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
          )}

          {/* Vision Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visions.map((v) => {
              const prog = getVisionProgress(v.id);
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

                      {/* Vision Progress across linked Action Plans & Milestones */}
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

            {visions.length === 0 && (
              <div className="md:col-span-2 bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center space-y-2">
                <Target className="w-8 h-8 text-teal-600 mx-auto" />
                <p className="text-sm font-bold text-slate-800">No Visions yet</p>
                <p className="text-xs text-slate-500">
                  Start by adding your first Vision — e.g., &ldquo;My weight is 70 kg&rdquo; with Category &ldquo;Health&rdquo; and an optional Vision photo.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════ */}
      {/* TAB 2: ACTION PLAN (SELECT VISION -> MILESTONES -> G/T/R) */}
      {/* ════════════════════════════════════════════════════════ */}
      {subView === 'action_plan' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                Action Plans &amp; Milestones
              </h2>
              <p className="text-xs text-slate-500">
                Select a Vision, create milestones with Start/End Date &amp; Time, and manage Goals, Tasks &amp; Reminders inside each milestone.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (planFormOpen) {
                  setPlanFormOpen(false);
                } else {
                  openNewPlanForVision(filterVisionId !== 'all' ? filterVisionId : undefined);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
            >
              {planFormOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{planFormOpen ? 'Close' : 'Create Action Plan'}</span>
            </button>
          </div>

          {/* Filter Pills by Vision */}
          {visions.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setFilterVisionId('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border shrink-0 cursor-pointer ${
                  filterVisionId === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                All Visions ({actionPlans.length})
              </button>
              {visions.map((v) => {
                const cnt = actionPlans.filter((p) => p.data?.visionId === v.id).length;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setFilterVisionId(v.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border shrink-0 cursor-pointer ${
                      filterVisionId === v.id
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span>🎯 {v.title}</span>
                    <span className="opacity-75">({cnt})</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Create / Edit Action Plan Form */}
          {planFormOpen && (
            <form
              onSubmit={handleSavePlan}
              className="bg-white rounded-3xl border border-teal-200 p-4 sm:p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  {editingPlanId ? 'Edit Action Plan' : 'New Action Plan Linked to Your Vision'}
                </h3>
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                <div>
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

              <div className="flex justify-end gap-2">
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
          )}

          {/* Action Plan Cards with Nested Milestones */}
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
                  {/* Action Plan Header */}
                  <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50 to-teal-50/40 border-b border-slate-200 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        {linkedVision?.data?.imageUrl && (
                          <img
                            src={linkedVision.data.imageUrl}
                            alt={linkedVision.title}
                            className="w-12 h-12 rounded-2xl object-cover border border-slate-200 shrink-0"
                          />
                        )}
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {linkedVision ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-bold">
                                <Target className="w-3 h-3" />
                                {linkedVision.category ? `${linkedVision.category}: ` : ''}
                                {linkedVision.title}
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full bg-cyan-100 text-cyan-900 text-[11px] font-bold">
                                Action Plan
                              </span>
                            )}
                            {(plan.data?.startDate || plan.data?.endDate) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 text-[11px] font-semibold">
                                <Calendar className="w-3 h-3 text-teal-700" />
                                {plan.data?.startDate || '...'} → {plan.data?.endDate || '...'}
                              </span>
                            )}
                            {plan.data?.preferredTime && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 text-[11px] font-semibold">
                                <Clock className="w-3 h-3 text-teal-700" />
                                {plan.data.preferredTime}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                            {plan.title}
                          </h3>
                          {plan.data?.notes && (
                            <p className="text-xs text-slate-600">{plan.data.notes}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setAddingMilestonePlanId(addingMilestonePlanId === plan.id ? null : plan.id);
                            setMsStartDate(plan.data?.startDate || getTodayStr());
                            setMsEndDate(plan.data?.endDate || addDaysStr(30));
                            setMsTime(plan.data?.preferredTime || '07:00');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Milestone</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditPlan(plan)}
                          className="p-2 rounded-xl text-slate-500 hover:text-teal-700 hover:bg-white cursor-pointer"
                          title="Edit Plan"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(plan.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete Plan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPlanIds((prev) => ({ ...prev, [plan.id]: !isExpanded }))
                          }
                          className="p-2 rounded-xl text-slate-500 hover:bg-white cursor-pointer"
                          title={isExpanded ? 'Collapse' : 'Expand'}
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Overall Plan Progress */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                        <span>
                          {milestones.length} Milestone{milestones.length === 1 ? '' : 's'}
                        </span>
                        <span className="text-teal-700">
                          {prog.total > 0 ? `${prog.completed}/${prog.total} done (${prog.pct}%)` : 'No items yet'}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white border border-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 transition-all"
                          style={{ width: `${prog.pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Body: Add Milestone Form + Milestones Timeline */}
                  {isExpanded && (
                    <div className="p-4 sm:p-5 space-y-4">
                      {addingMilestonePlanId === plan.id && (
                        <form
                          onSubmit={(e) => handleAddMilestone(e, plan)}
                          className="p-4 rounded-2xl bg-teal-50/60 border border-teal-200 space-y-3"
                        >
                          <div className="text-xs font-extrabold text-teal-900">
                            New Milestone for &ldquo;{plan.title}&rdquo;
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
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">Start Date</label>
                              <input
                                type="date"
                                value={msStartDate}
                                onChange={(e) => setMsStartDate(e.target.value)}
                                className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">End Date</label>
                              <input
                                type="date"
                                value={msEndDate}
                                onChange={(e) => setMsEndDate(e.target.value)}
                                className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-600 mb-1">Time</label>
                              <input
                                type="time"
                                value={msTime}
                                onChange={(e) => setMsTime(e.target.value)}
                                className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setAddingMilestonePlanId(null)}
                              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              className="px-4 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
                            >
                              Save Milestone
                            </button>
                          </div>
                        </form>
                      )}

                      {milestones.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-2">
                          <p className="text-xs font-semibold text-slate-600">
                            No milestones added yet in this Action Plan.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setAddingMilestonePlanId(plan.id);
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
                        <div className="space-y-4">
                          {milestones.map((ms, idx) => {
                            const subItems = ms.items || [];
                            const msDoneCount = subItems.filter(isSubItemDone).length;
                            const composerKey = `${plan.id}:${ms.id}`;
                            const isComposing = activeSubComposerKey === composerKey;

                            return (
                              <div
                                key={ms.id}
                                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3.5 sm:p-4 space-y-3"
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <div className="space-y-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-extrabold uppercase">
                                        Milestone {idx + 1}
                                      </span>
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-600">
                                        <Calendar className="w-3 h-3 text-teal-700" />
                                        {ms.startDate} → {ms.endDate}
                                      </span>
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-600">
                                        <Clock className="w-3 h-3 text-teal-700" />
                                        {ms.time}
                                      </span>
                                      <span className="text-[11px] font-bold text-teal-700">
                                        ({msDoneCount}/{subItems.length} done)
                                      </span>
                                    </div>
                                    <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                                      {ms.title}
                                    </h4>
                                    {ms.notes && (
                                      <p className="text-xs text-slate-600">{ms.notes}</p>
                                    )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => openSubComposer(plan.id, ms, 'goal')}
                                      className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer"
                                    >
                                      + Goal
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openSubComposer(plan.id, ms, 'task')}
                                      className="px-2.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-[11px] font-bold cursor-pointer"
                                    >
                                      + Task
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openSubComposer(plan.id, ms, 'reminder')}
                                      className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-900 text-[11px] font-bold cursor-pointer"
                                    >
                                      + Reminder
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMilestone(plan, ms.id)}
                                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-white cursor-pointer"
                                      title="Delete Milestone"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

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
                                        onClick={() => setActiveSubComposerKey(null)}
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
                                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Start Date</label>
                                        <input
                                          type="date"
                                          value={subStartDate}
                                          onChange={(e) => setSubStartDate(e.target.value)}
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">End Date</label>
                                        <input
                                          type="date"
                                          value={subEndDate}
                                          onChange={(e) => setSubEndDate(e.target.value)}
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Time</label>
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
                                        <span>Save to Milestone</span>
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
                                            done ? 'border-slate-200 opacity-70' : 'border-slate-200'
                                          }`}
                                        >
                                          <div className="flex items-start gap-2.5 min-w-0">
                                            <button
                                              type="button"
                                              onClick={() => handleToggleSubItem(plan, ms.id, sub)}
                                              className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                                                done
                                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                                  : 'border-slate-300 hover:border-teal-600'
                                              }`}
                                            >
                                              {done && <Check className="w-3 h-3 stroke-[3]" />}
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

                                          <button
                                            type="button"
                                            onClick={() => handleDeleteSubItem(plan, ms.id, sub)}
                                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                                            title="Delete"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      );
                                    })}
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
        </div>
      )}

      {/* ═════════════════════════════════════════════ */}
      {/* TAB 3: QUICK STANDALONE GOALS */}
      {/* ═════════════════════════════════════════════ */}
      {subView === 'goal' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddStandaloneGoal}
            className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm sm:text-base font-bold text-slate-900">Add Quick Goal</h3>
              </div>
              {onOpenCategoryManager && (
                <button
                  type="button"
                  onClick={() => onOpenCategoryManager('vision')}
                  className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                >
                  + Add / Edit / Delete Categories
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                value={gTitle}
                onChange={(e) => setGTitle(e.target.value)}
                placeholder="e.g., Complete 10,000 steps daily"
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <select
                value={gCategory}
                onChange={(e) => setGCategory(e.target.value)}
                aria-label="Goal category"
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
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
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="date"
                value={gDeadline}
                onChange={(e) => setGDeadline(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
              />
              <input
                type="text"
                value={gNotes}
                onChange={(e) => setGNotes(e.target.value)}
                placeholder="Metric / Notes (Optional)"
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
              />
              <button
                type="submit"
                disabled={gSaving}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                <span>{gSaving ? 'Saving...' : 'Save Goal'}</span>
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {standaloneGoals.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-900">
                      Goal
                    </span>
                    {item.category && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {item.category}
                      </span>
                    )}
                    {item.data?.targetDate && (
                      <span className="text-[11px] text-slate-500">📅 {item.data.targetDate}</span>
                    )}
                  </div>
                  <h4 className="text-sm sm:text-base font-bold text-slate-900 break-words">
                    {item.title}
                  </h4>
                  {item.data?.notes && (
                    <p className="text-xs text-slate-600 leading-relaxed break-words">
                      {String(item.data.notes)}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteItem(item.id)}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
