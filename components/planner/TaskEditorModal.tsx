'use client';

import React, { useState, useEffect } from 'react';
import { Bell, Calendar, Clock, Plus, Repeat, Trash2, Volume2, X } from 'lucide-react';
import { playSingleRingtoneBurst } from '@/lib/plannerSoundEngine';
import { usePlannerLang } from './plannerTranslations';
import {
  RINGTONE_LABELS,
  type PlannerAlertMode,
  type PlannerCategory,
  type PlannerCategorySection,
  type PlannerPriority,
  type PlannerRepeatType,
  type PlannerRepeatUnit,
  type PlannerRingtone,
  type PlannerSubtask,
  type PlannerTask,
} from './types';

interface Props {
  open: boolean;
  initialTask: PlannerTask | null;
  categories: PlannerCategory[];
  defaultCategoryId?: string;
  defaultDueDate?: string;
  defaultAlertMode?: PlannerAlertMode;
  onClose: () => void;
  onSave: (payload: Partial<PlannerTask> & { title: string; dueDate: string; dueTime: string }) => Promise<void>;
  onCreateCategory: (cat: {
    section?: PlannerCategorySection;
    name: string;
    color: string;
    icon: string;
    defaultRingtone: PlannerRingtone;
  }) => Promise<PlannerCategory | null>;
  onOpenCategoryManager?: () => void;
}

const WEEKDAYS = [
  { d: 0, label: 'Sun' },
  { d: 1, label: 'Mon' },
  { d: 2, label: 'Tue' },
  { d: 3, label: 'Wed' },
  { d: 4, label: 'Thu' },
  { d: 5, label: 'Fri' },
  { d: 6, label: 'Sat' },
];

export default function TaskEditorModal({
  open,
  initialTask,
  categories,
  defaultCategoryId,
  defaultDueDate,
  defaultAlertMode,
  onClose,
  onSave,
  onCreateCategory,
  onOpenCategoryManager,
}: Props) {
  const { t } = usePlannerLang();
  const taskCategories = categories.filter((c) => !c.section || c.section === 'task');
  const nowDate = new Date();
  const todayStr = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(nowDate.getDate()).padStart(2, '0')}`;

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState<PlannerPriority>('medium');
  const [dueDate, setDueDate] = useState(todayStr);
  const [dueTime, setDueTime] = useState('09:00');
  const [repeatType, setRepeatType] = useState<PlannerRepeatType>('once');
  const [repeatDays, setRepeatDays] = useState<number[]>([1, 3, 5]);
  const [repeatInterval, setRepeatInterval] = useState(2);
  const [repeatUnit, setRepeatUnit] = useState<PlannerRepeatUnit>('days');
  const [repeatEndDate, setRepeatEndDate] = useState('');
  const [alertMode, setAlertMode] = useState<PlannerAlertMode>('both');
  const [ringtone, setRingtone] = useState<PlannerRingtone>('classic_bell');
  const [preReminderMins, setPreReminderMins] = useState(0);
  const [whatsappReminder, setWhatsappReminder] = useState(true);
  const [subtasks, setSubtasks] = useState<PlannerSubtask[]>([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [saving, setSaving] = useState(false);

  // Quick inline Category creator
  const [addingCat, setAddingCat] = useState(false);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('📌');
  const [catColor, setCatColor] = useState('#0f766e');

  useEffect(() => {
    if (!open) return;
    if (initialTask) {
      setTitle(initialTask.title);
      setNotes(initialTask.notes || '');
      setCategoryId(initialTask.categoryId || categories[0]?.id || '');
      setPriority(initialTask.priority || 'medium');
      setDueDate(initialTask.dueDate || todayStr);
      setDueTime(initialTask.dueTime || '09:00');
      setRepeatType(initialTask.repeatType || 'once');
      setRepeatDays(initialTask.repeatDays?.length ? initialTask.repeatDays : [1, 3, 5]);
      setRepeatInterval(initialTask.repeatInterval || 2);
      setRepeatUnit(initialTask.repeatUnit || 'days');
      setRepeatEndDate(initialTask.repeatEndDate || '');
      setAlertMode(initialTask.alertMode || 'both');
      setRingtone(initialTask.ringtone || 'classic_bell');
      setPreReminderMins(initialTask.preReminderMins || 0);
      setWhatsappReminder(Boolean(initialTask.whatsappReminder));
      setSubtasks(initialTask.subtasks || []);
    } else {
      const cat = categories.find((c) => c.id === defaultCategoryId) || categories[0];
      setTitle('');
      setNotes('');
      setCategoryId(cat?.id || '');
      setPriority('medium');
      setDueDate(defaultDueDate || todayStr);
      setDueTime('09:00');
      setRepeatType('once');
      setRepeatDays([1, 3, 5]);
      setRepeatInterval(2);
      setRepeatUnit('days');
      setRepeatEndDate('');
      setAlertMode(defaultAlertMode || 'both');
      setRingtone(cat?.defaultRingtone || 'classic_bell');
      setPreReminderMins(0);
      setWhatsappReminder(true);
      setSubtasks([]);
    }
    setAddingCat(false);
    setNewSubtask('');
  }, [open, initialTask, categories, defaultCategoryId, defaultDueDate, defaultAlertMode, todayStr]);

  if (!open) return null;

  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId);
    const found = categories.find((c) => c.id === nextId);
    if (found && !initialTask) {
      setRingtone(found.defaultRingtone || 'classic_bell');
    }
  };

  const handleAddInlineCategory = async () => {
    if (!catName.trim()) return;
    const created = await onCreateCategory({
      name: catName.trim(),
      icon: catIcon || '📌',
      color: catColor || '#0f766e',
      defaultRingtone: ringtone,
    });
    if (created) {
      setCategoryId(created.id);
      setCatName('');
      setAddingCat(false);
    }
  };

  const handleAddSubtask = () => {
    if (!newSubtask.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      { id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, title: newSubtask.trim(), done: false },
    ]);
    setNewSubtask('');
  };

  const toggleDay = (d: number) => {
    setRepeatDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort((a, b) => a - b)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;
    setSaving(true);
    try {
      await onSave({
        ...(initialTask ? { id: initialTask.id } : {}),
        title: title.trim(),
        notes: notes.trim(),
        categoryId,
        priority,
        dueDate,
        dueTime,
        repeatType,
        repeatDays,
        repeatInterval,
        repeatUnit,
        repeatEndDate,
        alertMode,
        ringtone,
        preReminderMins,
        whatsappReminder,
        subtasks,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-h-[94vh] overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white/95 backdrop-blur-md border-b border-slate-100 rounded-t-3xl">
          <h2 className="text-lg font-extrabold text-slate-900">
            {initialTask ? t('task.editModal') : t('task.newModal')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Task Title + Notes */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('task.titleLabel')}</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Morning Sadhana, Electricity Bill, Call Client..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('common.notesOptional')}</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any extra instructions or details..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {/* Category + Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-bold text-slate-700">{t('common.category')}</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingCat((p) => !p)}
                    className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    {addingCat ? 'Cancel' : '+ Add'}
                  </button>
                  {onOpenCategoryManager && (
                    <button
                      type="button"
                      onClick={onOpenCategoryManager}
                      className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
                    >
                      Edit / Delete
                    </button>
                  )}
                </div>
              </div>
              <select
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {taskCategories.length === 0 && <option value="">No category (General)</option>}
                {taskCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{t('task.priority')}</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as PlannerPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`py-2.5 rounded-xl text-xs font-bold capitalize border transition cursor-pointer ${
                      priority === p
                        ? p === 'high'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : p === 'medium'
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {p === 'high' ? t('task.high') : p === 'medium' ? t('task.medium') : t('task.low')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {addingCat && (
            <div className="p-3 rounded-2xl bg-teal-50 border border-teal-200 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={catIcon}
                onChange={(e) => setCatIcon(e.target.value)}
                className="w-12 px-2 py-1.5 rounded-lg border border-teal-300 text-center text-sm bg-white"
                maxLength={2}
              />
              <input
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="New category name..."
                className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg border border-teal-300 text-xs sm:text-sm bg-white"
              />
              <input
                type="color"
                value={catColor}
                onChange={(e) => setCatColor(e.target.value)}
                className="w-9 h-8 rounded cursor-pointer border-0 bg-transparent"
              />
              <button
                type="button"
                onClick={handleAddInlineCategory}
                className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-bold cursor-pointer"
              >
                Save Category
              </button>
            </div>
          )}

          {/* Date (Day / Month / Year) + Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-teal-600" /> {t('task.dueDate')}
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-teal-600" /> {t('task.dueTime')}
              </label>
              <input
                type="time"
                required
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {/* Repeat Schedule */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Repeat className="w-4 h-4 text-teal-600" /> {t('task.repeat')}
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {(
                [
                  { k: 'once', l: 'Once' },
                  { k: 'daily', l: 'Daily' },
                  { k: 'weekly', l: 'Weekly' },
                  { k: 'monthly', l: 'Monthly' },
                  { k: 'yearly', l: 'Yearly' },
                  { k: 'custom', l: 'Custom' },
                ] as Array<{ k: PlannerRepeatType; l: string }>
              ).map((item) => (
                <button
                  key={item.k}
                  type="button"
                  onClick={() => setRepeatType(item.k)}
                  className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    repeatType === item.k
                      ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.l}
                </button>
              ))}
            </div>

            {repeatType === 'weekly' && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {WEEKDAYS.map((w) => (
                  <button
                    key={w.d}
                    type="button"
                    onClick={() => toggleDay(w.d)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      repeatDays.includes(w.d)
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            )}

            {repeatType === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="font-semibold text-slate-700">Repeat every</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={repeatInterval}
                  onChange={(e) => setRepeatInterval(Math.max(1, Number(e.target.value) || 1))}
                  className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                />
                <select
                  value={repeatUnit}
                  onChange={(e) => setRepeatUnit(e.target.value as PlannerRepeatUnit)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                  <option value="months">Months</option>
                </select>
              </div>
            )}

            {repeatType !== 'once' && (
              <div className="flex items-center gap-2 text-xs pt-1">
                <span className="text-slate-600 font-medium">Stop repeat after (optional):</span>
                <input
                  type="date"
                  value={repeatEndDate}
                  onChange={(e) => setRepeatEndDate(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white"
                />
              </div>
            )}
          </div>

          {/* Notification, Auto-Ringing Alarm & WhatsApp */}
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
            <label className="block text-xs font-bold text-amber-950 flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-amber-600" /> {t('task.alertSection')}
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={alertMode}
                onChange={(e) => setAlertMode(e.target.value as PlannerAlertMode)}
                className="px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-slate-900"
              >
                <option value="both">⏰ Auto-Ring + Notification</option>
                <option value="alarm">🔊 Auto-Ring Alarm Only</option>
                <option value="notification">🔔 Notification Only</option>
              </select>

              <div className="flex items-center gap-1.5">
                <select
                  value={ringtone}
                  onChange={(e) => setRingtone(e.target.value as PlannerRingtone)}
                  className="flex-1 px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-slate-900"
                >
                  {(Object.keys(RINGTONE_LABELS) as PlannerRingtone[]).map((key) => (
                    <option key={key} value={key}>
                      {RINGTONE_LABELS[key]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => playSingleRingtoneBurst(ringtone)}
                  className="p-2 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-950 cursor-pointer"
                  title="Test Ringtone"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <select
                value={preReminderMins}
                onChange={(e) => setPreReminderMins(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-slate-900"
              >
                <option value={0}>At exact time</option>
                <option value={5}>5 mins before</option>
                <option value={10}>10 mins before</option>
                <option value={15}>15 mins before</option>
                <option value={30}>30 mins before</option>
                <option value={60}>1 hour before</option>
                <option value={1440}>1 day before</option>
              </select>
            </div>

            <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
              <input
                type="checkbox"
                checked={whatsappReminder}
                onChange={(e) => setWhatsappReminder(e.target.checked)}
                className="w-4 h-4 accent-emerald-600"
              />
              <span className="text-xs font-bold text-emerald-950">
                💬 {t('task.waCheck')}
              </span>
            </label>
          </div>

          {/* Subtasks checklist */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">{t('task.subtasks')}</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder="Add step..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm"
              />
              <button
                type="button"
                onClick={handleAddSubtask}
                className="px-3 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {subtasks.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {subtasks.map((st) => (
                  <div key={st.id} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={st.done}
                        onChange={() =>
                          setSubtasks((prev) => prev.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x)))
                        }
                      />
                      <span className={st.done ? 'line-through text-slate-400' : 'text-slate-800'}>{st.title}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setSubtasks((prev) => prev.filter((x) => x.id !== st.id))}
                      className="text-rose-500 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold shadow-md disabled:opacity-50 cursor-pointer"
            >
              {saving ? t('common.saving') : initialTask ? t('task.updateBtn') : t('task.saveBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
