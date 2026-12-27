'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Check, Edit3, FolderPlus, Loader2, Tag, Trash2, Wallet, X } from 'lucide-react';
import { usePlannerLang } from './plannerTranslations';
import type { PlannerCategory, PlannerCategorySection, PlannerRingtone } from './types';

interface Props {
  open: boolean;
  initialSection?: PlannerCategorySection;
  categories: PlannerCategory[];
  onClose: () => void;
  onCreateCategory: (cat: {
    section: PlannerCategorySection;
    name: string;
    color: string;
    icon: string;
    defaultRingtone: PlannerRingtone;
  }) => Promise<PlannerCategory | null>;
  onUpdateCategory: (cat: {
    id: string;
    name: string;
    color: string;
    icon: string;
    defaultRingtone: PlannerRingtone;
  }) => Promise<PlannerCategory | null>;
  onDeleteCategory: (id: string) => Promise<void>;
  onOpenAccountsCategories?: () => void;
}

const SECTION_TABS: Array<{
  id: PlannerCategorySection;
  label: string;
  shortLabel: string;
  defaultIcon: string;
}> = [
  { id: 'task', label: 'Tasks & Reminders', shortLabel: 'Tasks', defaultIcon: '📌' },
  { id: 'vision', label: 'Vision, Plan & Goals', shortLabel: 'Vision/Goal', defaultIcon: '🎯' },
  { id: 'word', label: 'Power Words', shortLabel: 'Words', defaultIcon: '📖' },
  { id: 'diamond', label: 'Diamond People', shortLabel: 'Diamond', defaultIcon: '💎' },
  { id: 'event', label: 'Events & Meetings', shortLabel: 'Events', defaultIcon: '🎉' },
];

export default function CategoryManagerModal({
  open,
  initialSection = 'task',
  categories,
  onClose,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onOpenAccountsCategories,
}: Props) {
  const { t } = usePlannerLang();
  const [section, setSection] = useState<PlannerCategorySection>(initialSection);

  // New Category form state
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState('📌');
  const [newColor, setNewColor] = useState('#0f766e');
  const [newRingtone, setNewRingtone] = useState<PlannerRingtone>('classic_bell');
  const [adding, setAdding] = useState(false);

  // Inline Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('📌');
  const [editColor, setEditColor] = useState('#0f766e');
  const [editRingtone, setEditRingtone] = useState<PlannerRingtone>('classic_bell');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSection(initialSection);
      const tab = SECTION_TABS.find((t) => t.id === initialSection);
      setNewIcon(tab?.defaultIcon || '📌');
      setNewName('');
      setEditingId(null);
      setConfirmDeleteId(null);
    }
  }, [open, initialSection]);

  const sectionCategories = useMemo(
    () => categories.filter((c) => (c.section || 'task') === section),
    [categories, section]
  );

  if (!open) return null;

  const handleSelectSection = (next: PlannerCategorySection) => {
    setSection(next);
    const tab = SECTION_TABS.find((t) => t.id === next);
    setNewIcon(tab?.defaultIcon || '📌');
    setNewName('');
    setEditingId(null);
    setConfirmDeleteId(null);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || adding) return;
    setAdding(true);
    try {
      const created = await onCreateCategory({
        section,
        name: newName.trim(),
        icon: newIcon.trim() || '📌',
        color: newColor,
        defaultRingtone: newRingtone,
      });
      if (created) {
        setNewName('');
      }
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (cat: PlannerCategory) => {
    setConfirmDeleteId(null);
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditIcon(cat.icon || '📌');
    setEditColor(cat.color || '#0f766e');
    setEditRingtone(cat.defaultRingtone || 'classic_bell');
  };

  const handleSaveEdit = async (id: string) => {
    if (!editName.trim() || savingEdit) return;
    setSavingEdit(true);
    try {
      const updated = await onUpdateCategory({
        id,
        name: editName.trim(),
        icon: editIcon.trim() || '📌',
        color: editColor,
        defaultRingtone: editRingtone,
      });
      if (updated) {
        setEditingId(null);
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteCategory(id);
      setConfirmDeleteId(null);
      if (editingId === id) setEditingId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div
          className="px-5 py-4 flex items-center justify-between text-white shrink-0"
          style={{ backgroundColor: '#166235' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Tag className="w-5 h-5 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-extrabold text-white truncate">
                {t('set.categories')}
              </h3>
              <p className="text-[11px] text-emerald-100 truncate">
                {t('set.categoriesSub')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            aria-label="Close category manager"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex gap-1.5 overflow-x-auto shrink-0">
          {SECTION_TABS.map((tab) => {
            const active = section === tab.id;
            const count = categories.filter((c) => (c.section || 'task') === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectSection(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border transition cursor-pointer shrink-0 ${
                  active
                    ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.defaultIcon} {tab.shortLabel} ({count})
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Add Form */}
          <form
            onSubmit={handleAdd}
            className="p-3.5 rounded-2xl bg-teal-50/80 border border-teal-200 space-y-2.5"
          >
            <div className="text-xs font-extrabold text-teal-950 flex items-center gap-1.5">
              <FolderPlus className="w-4 h-4 text-teal-700" />
              <span>
                Add New {SECTION_TABS.find((t) => t.id === section)?.label} Category
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newIcon}
                onChange={(e) => setNewIcon(e.target.value)}
                maxLength={2}
                aria-label="Category icon"
                className="w-12 px-2 py-2 rounded-xl border border-teal-300 bg-white text-center text-base"
              />
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Type category name..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-teal-300 bg-white text-sm text-slate-900"
              />
              <input
                type="color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                aria-label="Category color"
                className="w-10 h-9 rounded-lg cursor-pointer border border-teal-300 bg-white p-0.5 shrink-0"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {section === 'task' ? (
                <select
                  value={newRingtone}
                  onChange={(e) => setNewRingtone(e.target.value as PlannerRingtone)}
                  className="px-3 py-1.5 rounded-xl border border-teal-300 bg-white text-xs font-semibold text-slate-800"
                >
                  <option value="classic_bell">🔔 Classic Bell</option>
                  <option value="morning_flute">🎵 Morning Flute</option>
                  <option value="chime">✨ Soft Chime</option>
                  <option value="loud_alarm">🚨 Loud Urgent Alarm</option>
                </select>
              ) : (
                <span className="text-[11px] font-semibold text-teal-800">
                  Saved to your account permanently
                </span>
              )}

              <button
                type="submit"
                disabled={adding || !newName.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {adding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderPlus className="w-3.5 h-3.5" />}
                <span>Add Category</span>
              </button>
            </div>
          </form>

          {/* Existing Categories List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-500">
              <span>Saved Categories ({sectionCategories.length})</span>
              <span className="text-[11px] normal-case font-semibold text-slate-400">
                Tap Edit or Delete anytime
              </span>
            </div>

            {sectionCategories.length === 0 ? (
              <div className="p-6 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
                No categories in this section yet. Add your first category above!
              </div>
            ) : (
              <div className="space-y-2">
                {sectionCategories.map((cat) => {
                  const isEditing = editingId === cat.id;
                  const isConfirmingDelete = confirmDeleteId === cat.id;

                  if (isEditing) {
                    return (
                      <div
                        key={cat.id}
                        className="p-3 rounded-2xl bg-amber-50 border border-amber-300 space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editIcon}
                            onChange={(e) => setEditIcon(e.target.value)}
                            maxLength={2}
                            className="w-11 px-1.5 py-1.5 rounded-lg border border-amber-300 bg-white text-center text-sm"
                          />
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs sm:text-sm font-semibold text-slate-900"
                          />
                          <input
                            type="color"
                            value={editColor}
                            onChange={(e) => setEditColor(e.target.value)}
                            className="w-9 h-8 rounded cursor-pointer border border-amber-300 bg-white p-0.5 shrink-0"
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {section === 'task' ? (
                            <select
                              value={editRingtone}
                              onChange={(e) => setEditRingtone(e.target.value as PlannerRingtone)}
                              className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-slate-800"
                            >
                              <option value="classic_bell">🔔 Classic Bell</option>
                              <option value="morning_flute">🎵 Morning Flute</option>
                              <option value="chime">✨ Soft Chime</option>
                              <option value="loud_alarm">🚨 Loud Urgent Alarm</option>
                            </select>
                          ) : (
                            <span className="text-[11px] font-semibold text-amber-900">
                              Items using old name auto-update too
                            </span>
                          )}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingEdit || !editName.trim()}
                              onClick={() => handleSaveEdit(cat.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              <span>Save</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={cat.id}
                      className="px-3 py-2.5 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-2 shadow-2xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color || '#0f766e' }}
                        />
                        <span className="text-base shrink-0">{cat.icon || '📌'}</span>
                        <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {cat.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {isConfirmingDelete ? (
                          <>
                            <button
                              type="button"
                              disabled={deletingId === cat.id}
                              onClick={() => handleConfirmDelete(cat.id)}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold cursor-pointer"
                            >
                              {deletingId === cat.id ? '...' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(cat)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-800 text-[11px] font-bold cursor-pointer"
                              title="Edit category"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(cat.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                              title="Delete category"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {onOpenAccountsCategories && (
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
              <span className="text-[11px] text-slate-500">
                Looking for Income, Expense, Loan or Asset categories?
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccountsCategories();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-extrabold shrink-0 cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Accounts Categories</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
