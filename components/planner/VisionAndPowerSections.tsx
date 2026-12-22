'use client';

import React, { useState } from 'react';
import { BookOpen, Flag, Plus, Sparkles, Target, Trash2, Trophy, Users } from 'lucide-react';
import type { PlannerCategory, PlannerItem, PlannerItemType, PlannerTask } from './types';
import VisionBoardAndActionPlan from './VisionBoardAndActionPlan';

interface Props {
  section: 'vision_plan' | 'words_diamond';
  token?: string;
  items: PlannerItem[];
  categories?: PlannerCategory[];
  tasks?: PlannerTask[];
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
  }) => Promise<PlannerItem | null>;
  onDeleteItem: (id: string) => Promise<void>;
  onSaveTask?: (
    payload: Partial<PlannerTask> & { title: string; dueDate: string; dueTime: string }
  ) => Promise<PlannerTask | null>;
  onTaskAction?: (task: PlannerTask, action: 'complete' | 'reopen') => Promise<void>;
  onDeleteTask?: (id: string) => Promise<void>;
}

const SECTION_META: Record<
  PlannerItemType,
  { label: string; subtitle: string; icon: React.ComponentType<{ className?: string }>; badge: string; placeholder: string; extraLabel: string }
> = {
  vision: {
    label: 'My Vision',
    subtitle: 'Long-term life blueprint & big dreams',
    icon: Target,
    badge: 'bg-emerald-100 text-emerald-900',
    placeholder: 'e.g., Build Healthy Peaceful Life & 10,000 Sadhaks',
    extraLabel: 'Target Year / Description',
  },
  action_plan: {
    label: 'Action Plan',
    subtitle: 'Step-by-step execution roadmap',
    icon: Flag,
    badge: 'bg-cyan-100 text-cyan-900',
    placeholder: 'e.g., Launch Morning Batch & Weekly Follow-up',
    extraLabel: 'Key Action Steps / Timeline',
  },
  goal: {
    label: 'Goals',
    subtitle: 'Measurable milestones & deadlines',
    icon: Trophy,
    badge: 'bg-amber-100 text-amber-900',
    placeholder: 'e.g., Read 12 Books in 2027 / Save ₹5 Lakhs',
    extraLabel: 'Deadline / Metric',
  },
  word: {
    label: 'Power Words & Affirmations',
    subtitle: 'Daily inspiring words, mantras & declarations',
    icon: BookOpen,
    badge: 'bg-violet-100 text-violet-900',
    placeholder: 'e.g., I act with clarity, calm breath & gratitude every day.',
    extraLabel: 'Meaning / Context (Optional)',
  },
  diamond_person: {
    label: 'Diamond People List',
    subtitle: 'Mentors, core well-wishers, guides & VIP contacts',
    icon: Users,
    badge: 'bg-rose-100 text-rose-900',
    placeholder: 'Person Name (e.g., Shri Ramesh Ji — Mentor)',
    extraLabel: 'Phone / Role / Why Important',
  },
};

export default function VisionAndPowerSections({
  section,
  token = '',
  items,
  categories = [],
  tasks = [],
  onSaveItem,
  onDeleteItem,
  onSaveTask,
  onTaskAction,
  onDeleteTask,
}: Props) {
  const activeTypes: PlannerItemType[] = ['word', 'diamond_person'];

  const [selectedType, setSelectedType] = useState<PlannerItemType>(activeTypes[0]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [extra, setExtra] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (section === 'vision_plan') {
    return (
      <VisionBoardAndActionPlan
        token={token}
        items={items}
        categories={categories}
        tasks={tasks}
        onSaveItem={onSaveItem}
        onDeleteItem={onDeleteItem}
        onSaveTask={onSaveTask || (async () => null)}
        onTaskAction={onTaskAction || (async () => {})}
        onDeleteTask={onDeleteTask || (async () => {})}
      />
    );
  }

  const meta = SECTION_META[activeTypes.includes(selectedType) ? selectedType : activeTypes[0]];
  const currentType = activeTypes.includes(selectedType) ? selectedType : activeTypes[0];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onSaveItem({
        itemType: currentType,
        title: title.trim(),
        category: category.trim(),
        data: extra.trim() ? { notes: extra.trim() } : {},
      });
      setTitle('');
      setCategory('');
      setExtra('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {activeTypes.map((t) => {
          const m = SECTION_META[t];
          const Icon = m.icon;
          const cnt = items.filter((i) => i.itemType === t).length;
          const active = currentType === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedType(t)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                active
                  ? 'bg-teal-700 text-white border-teal-700 shadow-md'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{m.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {cnt}
              </span>
            </button>
          );
        })}
      </div>

      {/* Add Card */}
      <form
        onSubmit={handleAdd}
        className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-teal-600" />
          <h3 className="text-sm sm:text-base font-bold text-slate-900">
            Add to {meta.label}
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={meta.placeholder}
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Tag / Area (Health, Career...)"
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
            placeholder={meta.extraLabel}
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{submitting ? 'Saving...' : 'Save Item'}</span>
          </button>
        </div>
      </form>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {items
          .filter((i) => i.itemType === currentType)
          .map((item) => {
            const notes =
              item.data?.notes ||
              item.data?.description ||
              item.data?.phone ||
              item.data?.targetDate ||
              item.data?.meaning ||
              '';
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${meta.badge}`}>
                      {meta.label}
                    </span>
                    {item.category && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {item.category}
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm sm:text-base font-bold text-slate-900 break-words">
                    {item.title}
                  </h4>
                  {notes && (
                    <p className="text-xs text-slate-600 leading-relaxed break-words">{String(notes)}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteItem(item.id)}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}

        {items.filter((i) => i.itemType === currentType).length === 0 && (
          <div className="md:col-span-2 bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs sm:text-sm text-slate-500">
            No {meta.label} entries yet — add your first one above!
          </div>
        )}
      </div>
    </div>
  );
}
