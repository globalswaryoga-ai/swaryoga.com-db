'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit2,
  FolderPlus,
  Loader2,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Users,
  Volume2,
  Wallet,
} from 'lucide-react';
import {
  fireBrowserNotification,
  playSingleRingtoneBurst,
  requestBrowserNotificationPermission,
  startAlarmLoop,
  stopAlarmLoop,
} from '@/lib/plannerSoundEngine';
import TaskEditorModal from '@/components/planner/TaskEditorModal';
import VisionAndPowerSections from '@/components/planner/VisionAndPowerSections';
import PlannerAccountsSection from '@/components/planner/PlannerAccountsSection';
import {
  COUNTRY_DIAL_OPTIONS,
  detectDeviceCountryDial,
  splitPhoneAndDial,
} from '@/components/planner/countryCodes';
import type {
  PlannerCategory,
  PlannerItem,
  PlannerItemType,
  PlannerRingtone,
  PlannerTask,
  PlannerUser,
} from '@/components/planner/types';

type ActiveTab = 'today' | 'tasks' | 'vision_plan' | 'words_diamond' | 'accounts' | 'settings';
type TaskViewFilter = 'all' | 'pending' | 'overdue' | 'completed' | 'repeating';

export default function StandaloneLifePlannerApp() {
  const [booting, setBooting] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<PlannerUser | null>(null);

  // OTP Login Form State
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authCountryDial, setAuthCountryDial] = useState('91');
  const [authPhone, setAuthPhone] = useState('');
  const [authOtp, setAuthOtp] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState<{ emailSent: boolean; whatsappSent: boolean; msg: string } | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // App Data
  const [categories, setCategories] = useState<PlannerCategory[]>([]);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [items, setItems] = useState<PlannerItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [taskFilter, setTaskFilter] = useState<TaskViewFilter>('pending');
  const [search, setSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>('all'); // YYYY-MM or 'all'

  // Modals
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('📌');
  const [newCatColor, setNewCatColor] = useState('#0f766e');
  const [newCatRingtone, setNewCatRingtone] = useState<PlannerRingtone>('classic_bell');

  // Notification / Alarm Engine State
  const [notifPerm, setNotifPerm] = useState<string>('default');
  const [ringingTask, setRingingTask] = useState<PlannerTask | null>(null);
  const firedAlarmKeysRef = useRef<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);

  // Settings form state
  const [profileName, setProfileName] = useState('');
  const [profileCountryDial, setProfileCountryDial] = useState('91');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileWaOptIn, setProfileWaOptIn] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const buildCombinedPhone = (dial: string, rawLocal: string): string => {
    const cleanDial = dial.replace(/\D/g, '') || '91';
    const digits = rawLocal.replace(/\D/g, '').replace(/^0+/, '');
    if (!digits) return '';
    if (digits.startsWith(cleanDial) && digits.length >= cleanDial.length + 8) {
      return digits;
    }
    return `${cleanDial}${digits}`;
  };

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }, []);

  const authHeaders = useCallback(
    (tk?: string | null) => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tk || token || ''}`,
    }),
    [token]
  );

  const loadAllData = useCallback(
    async (tk: string) => {
      setLoadingData(true);
      try {
        const [meRes, catRes, taskRes, itemRes] = await Promise.all([
          fetch('/api/planner/auth/me', { headers: { Authorization: `Bearer ${tk}` }, cache: 'no-store' }),
          fetch('/api/planner/categories', { headers: { Authorization: `Bearer ${tk}` }, cache: 'no-store' }),
          fetch('/api/planner/tasks', { headers: { Authorization: `Bearer ${tk}` }, cache: 'no-store' }),
          fetch('/api/planner/items', { headers: { Authorization: `Bearer ${tk}` }, cache: 'no-store' }),
        ]);

        if (meRes.status === 401) {
          localStorage.removeItem('lp_token');
          setToken(null);
          setUser(null);
          return;
        }

        const [meJson, catJson, taskJson, itemJson] = await Promise.all([
          meRes.json(),
          catRes.json(),
          taskRes.json(),
          itemRes.json(),
        ]);

        if (meJson?.user) {
          setUser(meJson.user);
          setProfileName(meJson.user.name || '');
          const split = splitPhoneAndDial(meJson.user.phone || '');
          setProfileCountryDial(split.dial);
          setProfilePhone(split.local);
          setProfileWaOptIn(Boolean(meJson.user.whatsappOptIn));
        }
        if (Array.isArray(catJson?.categories)) setCategories(catJson.categories);
        if (Array.isArray(taskJson?.tasks)) setTasks(taskJson.tasks);
        if (Array.isArray(itemJson?.items)) setItems(itemJson.items);
      } catch (err) {
        console.error('Failed to load planner data:', err);
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setAuthCountryDial(detectDeviceCountryDial());
    if ('Notification' in window) {
      setNotifPerm(Notification.permission);
    }
    const stored = localStorage.getItem('lp_token');
    if (stored) {
      setToken(stored);
      loadAllData(stored).finally(() => setBooting(false));
    } else {
      setBooting(false);
    }
  }, [loadAllData]);

  // Live 10-second In-App Auto-Ringing & Browser Notification Engine
  useEffect(() => {
    if (!user || tasks.length === 0) return;

    const checkAlarms = () => {
      const nowMs = Date.now();
      for (const task of tasks) {
        if (task.status !== 'pending' || !task.nextTriggerAt) continue;
        const triggerMs = new Date(task.nextTriggerAt).getTime();
        if (Number.isNaN(triggerMs)) continue;

        const alertAtMs = triggerMs - (task.preReminderMins || 0) * 60 * 1000;
        const key = `${task.id}|${task.dueDate}|${task.dueTime}|${task.preReminderMins}`;

        if (nowMs >= alertAtMs && nowMs <= alertAtMs + 2 * 60 * 1000 && !firedAlarmKeysRef.current.has(key)) {
          firedAlarmKeysRef.current.add(key);

          if (task.alertMode === 'notification' || task.alertMode === 'both') {
            fireBrowserNotification(
              `Life Planner: ${task.title}`,
              `${task.dueDate} at ${task.dueTime}${task.preReminderMins > 0 ? ` (in ${task.preReminderMins}m)` : ''}`
            );
          }

          if (task.alertMode === 'alarm' || task.alertMode === 'both') {
            setRingingTask(task);
            startAlarmLoop(task.ringtone || 'classic_bell');
          } else {
            playSingleRingtoneBurst(task.ringtone || 'classic_bell');
          }
          break;
        }
      }
    };

    checkAlarms();
    const timer = setInterval(checkAlarms, 10_000);
    return () => clearInterval(timer);
  }, [user, tasks]);

  // Auth handlers
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await fetch('/api/planner/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: authName.trim(),
          email: authEmail.trim(),
          phone: buildCombinedPhone(authCountryDial, authPhone),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setAuthError(json?.error || 'Could not send OTP.');
        return;
      }
      setOtpSentInfo({
        emailSent: Boolean(json.emailSent),
        whatsappSent: Boolean(json.whatsappSent),
        msg: json.message || '6-digit OTP sent!',
      });
    } catch {
      setAuthError('Network error while sending OTP.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await fetch('/api/planner/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: authName.trim(),
          email: authEmail.trim(),
          phone: buildCombinedPhone(authCountryDial, authPhone),
          otp: authOtp.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.token) {
        setAuthError(json?.error || 'Invalid OTP.');
        return;
      }
      localStorage.setItem('lp_token', json.token);
      setToken(json.token);
      setUser(json.user);
      await loadAllData(json.token);
      const perm = await requestBrowserNotificationPermission();
      setNotifPerm(perm);
    } catch {
      setAuthError('Verification failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    stopAlarmLoop();
    await fetch('/api/planner/auth/me', { method: 'DELETE' }).catch(() => {});
    localStorage.removeItem('lp_token');
    setToken(null);
    setUser(null);
    setTasks([]);
    setCategories([]);
    setItems([]);
  };

  // Task & Category CRUD
  const handleCreateCategory = async (cat: {
    name: string;
    color: string;
    icon: string;
    defaultRingtone: PlannerRingtone;
  }): Promise<PlannerCategory | null> => {
    const res = await fetch('/api/planner/categories', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(cat),
    });
    const json = await res.json();
    if (res.ok && json.category) {
      setCategories((prev) => [...prev, json.category]);
      showToast(`Category "${json.category.name}" added`);
      return json.category;
    }
    return null;
  };

  const handleDeleteCategory = async (id: string) => {
    await fetch(`/api/planner/categories?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    setCategories((prev) => prev.filter((c) => c.id !== id));
    if (selectedCategoryId === id) setSelectedCategoryId('all');
    showToast('Category removed');
  };

  const handleSaveTask = async (
    payload: Partial<PlannerTask> & { title: string; dueDate: string; dueTime: string }
  ): Promise<PlannerTask | null> => {
    const isEdit = Boolean(payload.id);
    const res = await fetch('/api/planner/tasks', {
      method: isEdit ? 'PUT' : 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (res.ok && json.task) {
      setTasks((prev) =>
        isEdit ? prev.map((t) => (t.id === json.task.id ? json.task : t)) : [json.task, ...prev]
      );
      showToast(isEdit ? 'Task & alarm updated' : 'Task & alarm saved');
      return json.task as PlannerTask;
    }
    return null;
  };

  const handleTaskAction = async (
    task: PlannerTask,
    action: 'complete' | 'reopen' | 'snooze',
    snoozeMins = 5
  ) => {
    if (ringingTask?.id === task.id) {
      stopAlarmLoop();
      setRingingTask(null);
    }
    const res = await fetch('/api/planner/tasks', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ id: task.id, action, snoozeMins }),
    });
    const json = await res.json();
    if (res.ok && json.task) {
      setTasks((prev) => prev.map((t) => (t.id === json.task.id ? json.task : t)));
      if (action === 'complete') {
        showToast(
          task.repeatType !== 'once'
            ? `Done! Next repeat scheduled for ${json.task.dueDate} at ${json.task.dueTime}`
            : 'Task marked completed'
        );
      } else if (action === 'snooze') {
        showToast(`Snoozed for ${snoozeMins} minutes`);
      }
    }
  };

  const handleDeleteTask = async (id: string) => {
    await fetch(`/api/planner/tasks?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    setTasks((prev) => prev.filter((t) => t.id !== id));
    showToast('Task deleted');
  };

  const handleSavePlannerItem = async (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
  }): Promise<PlannerItem | null> => {
    const res = await fetch('/api/planner/items', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (res.ok && json.item) {
      setItems((prev) =>
        prev.some((i) => i.id === json.item.id)
          ? prev.map((i) => (i.id === json.item.id ? json.item : i))
          : [json.item, ...prev]
      );
      showToast(payload.id ? 'Updated in Life Planner' : 'Saved to Life Planner');
      return json.item as PlannerItem;
    }
    return null;
  };

  const handleDeletePlannerItem = async (id: string) => {
    await fetch(`/api/planner/items?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    setItems((prev) => prev.filter((i) => i.id !== id));
    showToast('Removed');
  };

  const handleImportLegacy = async () => {
    const res = await fetch('/api/planner/items', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ action: 'import_swaryoga' }),
    });
    const json = await res.json();
    if (res.ok && Array.isArray(json.items)) {
      setItems(json.items);
      showToast(`Imported ${json.imported || 0} items from your Swar Yoga planner`);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/planner/auth/me', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          name: profileName.trim(),
          phone: buildCombinedPhone(profileCountryDial, profilePhone),
          whatsappOptIn: profileWaOptIn,
        }),
      });
      const json = await res.json();
      if (res.ok && json.user) {
        setUser(json.user);
        showToast('Settings saved');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  // Filtered Views
  const todayStr = new Date().toISOString().slice(0, 10);

  const categoryMap = useMemo(() => {
    const m = new Map<string, PlannerCategory>();
    categories.forEach((c) => m.set(c.id, c));
    return m;
  }, [categories]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => {
      if (t.dueDate?.length >= 7) set.add(t.dueDate.slice(0, 7));
    });
    return Array.from(set).sort();
  }, [tasks]);

  const todayAndOverdueTasks = useMemo(() => {
    return tasks.filter(
      (t) =>
        t.status === 'pending' &&
        t.dueDate <= todayStr &&
        (selectedCategoryId === 'all' || t.categoryId === selectedCategoryId)
    );
  }, [tasks, todayStr, selectedCategoryId]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (selectedCategoryId !== 'all' && t.categoryId !== selectedCategoryId) return false;
      if (selectedMonth !== 'all' && !t.dueDate.startsWith(selectedMonth)) return false;

      if (taskFilter === 'pending' && t.status !== 'pending') return false;
      if (taskFilter === 'overdue' && (t.status !== 'pending' || t.dueDate >= todayStr)) return false;
      if (taskFilter === 'completed' && t.status !== 'completed') return false;
      if (taskFilter === 'repeating' && t.repeatType === 'once') return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return t.title.toLowerCase().includes(q) || t.notes.toLowerCase().includes(q);
      }
      return true;
    });
  }, [tasks, selectedCategoryId, selectedMonth, taskFilter, todayStr, search]);

  const dailyWord = useMemo(() => {
    const words = items.filter((i) => i.itemType === 'word');
    return words[0] || null;
  }, [items]);

  if (booting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3 text-teal-800">
        <Loader2 className="w-8 h-8 animate-spin" />
        <p className="text-sm font-semibold">Loading Life Planner...</p>
      </div>
    );
  }

  // ── AUTH SCREEN (Free for All • Same 6-Digit OTP on Email & WhatsApp) ──
  if (!user || !token) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#0f5156] to-[#065f46] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-white/20 overflow-hidden">
          <div className="bg-gradient-to-r from-[#0f766e] to-[#065f46] px-6 py-6 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-bold text-amber-200 mb-3">
              <AlarmClock className="w-3.5 h-3.5" />
              <span>Free For All • Mobile, Tab &amp; Laptop</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight !text-white">
              Life Planner
            </h1>
            <p className="text-xs sm:text-sm !text-teal-50/90 mt-1">
              Tasks, Custom Categories, Auto-Ringing Alarms, WhatsApp Reminders, Vision, Action Plan, Goals, Words &amp; Diamond People.
            </p>
          </div>

          <div className="p-6 space-y-5">
            {authError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                {authError}
              </div>
            )}

            {!otpSentInfo ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Your Name (Optional)</label>
                  <input
                    type="text"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="e.g., Mohan Kalburgi"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email ID *</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp Mobile Number *</label>
                  <div className="flex items-stretch gap-2 w-full">
                    <select
                      value={authCountryDial}
                      onChange={(e) => setAuthCountryDial(e.target.value)}
                      className="w-24 sm:w-28 shrink-0 px-2 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      aria-label="Country Code"
                    >
                      {COUNTRY_DIAL_OPTIONS.map((c) => (
                        <option key={c.iso} value={c.dial}>
                          {c.flag} +{c.dial}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1 min-w-0">
                      <MessageCircle className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={authPhone}
                        onChange={(e) => setAuthPhone(e.target.value)}
                        placeholder="9876543210"
                        className="w-full min-w-0 pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Country code (+{authCountryDial}) auto-detected by device timezone. Same 6-digit OTP is sent to Email &amp; WhatsApp.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 rounded-xl bg-[#0f766e] hover:bg-[#065f46] text-white text-sm font-extrabold shadow-lg transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Send 6-Digit OTP (Email &amp; WhatsApp)</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 text-xs text-teal-950 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-teal-700" />
                    <span>{otpSentInfo.msg}</span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] pt-1">
                    <span className={otpSentInfo.emailSent ? 'text-emerald-700 font-bold' : 'text-slate-500'}>
                      {otpSentInfo.emailSent ? '✓ Email Sent' : '• Email unavailable'}
                    </span>
                    <span className={otpSentInfo.whatsappSent ? 'text-emerald-700 font-bold' : 'text-slate-500'}>
                      {otpSentInfo.whatsappSent ? '✓ WhatsApp Sent' : '• WhatsApp queued/offline'}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Enter 6-Digit OTP *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={authOtp}
                    onChange={(e) => setAuthOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-digit OTP"
                    className="w-full px-4 py-3 rounded-xl border-2 border-teal-500 text-center text-2xl font-extrabold tracking-[0.4em] text-slate-900 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authBusy || authOtp.length !== 6}
                  className="w-full py-3 rounded-xl bg-[#0f766e] hover:bg-[#065f46] text-white text-sm font-extrabold shadow-lg transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Verify OTP &amp; Open Life Planner</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOtpSentInfo(null);
                    setAuthOtp('');
                    setAuthError('');
                  }}
                  className="w-full py-2 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ← Change Email / Mobile Number
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── MAIN STANDALONE LIFE PLANNER WORKSPACE ──
  const renderTaskCard = (t: PlannerTask) => {
    const cat = categoryMap.get(t.categoryId);
    const isOverdue = t.status === 'pending' && t.dueDate < todayStr;
    return (
      <div
        key={t.id}
        className={`bg-white rounded-2xl border p-4 shadow-xs transition flex items-start justify-between gap-3 ${
          t.status === 'completed'
            ? 'border-slate-200 opacity-75'
            : isOverdue
            ? 'border-rose-300 bg-rose-50/30'
            : 'border-slate-200 hover:border-teal-300'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => handleTaskAction(t, t.status === 'completed' ? 'reopen' : 'complete')}
            className={`mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer transition ${
              t.status === 'completed'
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'border-slate-300 hover:border-teal-600'
            }`}
            title={t.status === 'completed' ? 'Reopen' : 'Mark Done'}
          >
            {t.status === 'completed' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          </button>

          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {cat && (
                <span
                  className="px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: cat.color || '#0f766e' }}
                >
                  {cat.icon} {cat.name}
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  t.priority === 'high'
                    ? 'bg-rose-100 text-rose-800'
                    : t.priority === 'medium'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {t.priority}
              </span>
              {t.repeatType !== 'once' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-semibold">
                  <Repeat className="w-3 h-3" />
                  {t.repeatType === 'custom' ? `Every ${t.repeatInterval} ${t.repeatUnit}` : t.repeatType}
                </span>
              )}
              {t.whatsappReminder && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                  💬 WA
                </span>
              )}
            </div>

            <h4
              className={`text-sm sm:text-base font-bold break-words ${
                t.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-900'
              }`}
            >
              {t.title}
            </h4>

            {t.notes && <p className="text-xs text-slate-600 leading-relaxed break-words">{t.notes}</p>}

            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold pt-0.5">
              <span className={`inline-flex items-center gap-1 ${isOverdue ? 'text-rose-700' : 'text-slate-700'}`}>
                <CalendarDays className="w-3.5 h-3.5 text-teal-600" />
                {t.dueDate} {isOverdue ? '(Overdue)' : ''}
              </span>
              <span className="inline-flex items-center gap-1 text-slate-700">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                {t.dueTime}
              </span>
              {t.alertMode !== 'notification' && (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <AlarmClock className="w-3.5 h-3.5" /> Auto-Ring
                </span>
              )}
            </div>

            {t.subtasks && t.subtasks.length > 0 && (
              <div className="pt-1.5 space-y-1">
                {t.subtasks.map((st) => (
                  <label key={st.id} className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={st.done}
                      onChange={() => {
                        const updated = t.subtasks.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x));
                        handleSaveTask({ ...t, subtasks: updated });
                      }}
                    />
                    <span className={st.done ? 'line-through text-slate-400' : ''}>{st.title}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditingTask(t);
              setTaskModalOpen(true);
            }}
            className="p-2 rounded-xl text-slate-500 hover:text-teal-700 hover:bg-teal-50 cursor-pointer"
            title="Edit"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleDeleteTask(t.id)}
            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f4f7f9] text-slate-900">
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0f172a] text-white border-r border-slate-800">
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-teal-500 flex items-center justify-center text-slate-950 font-black">
                LP
              </div>
              <span className="text-lg font-extrabold tracking-tight">Life Planner</span>
            </div>
            <p className="text-[11px] !text-slate-400 mt-1 truncate">{user.email}</p>
          </div>
        </div>

        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          {(
            [
              { id: 'today', label: 'Today & Due', icon: AlarmClock },
              { id: 'tasks', label: 'All Tasks & Calendar', icon: CalendarDays },
              { id: 'vision_plan', label: 'Vision, Plan & Goals', icon: Target },
              { id: 'words_diamond', label: 'Words & Diamond People', icon: Users },
              { id: 'accounts', label: 'Accounts & Balance Sheet', icon: Wallet },
              { id: 'settings', label: 'Settings & Alerts', icon: Settings },
            ] as Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((nav) => {
            const Icon = nav.icon;
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active ? 'bg-teal-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{nav.label}</span>
              </button>
            );
          })}

          <div className="pt-5 px-2 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
              <span>Categories</span>
              <button
                type="button"
                onClick={() => setCatModalOpen(true)}
                className="text-teal-400 hover:text-teal-300 flex items-center gap-1 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('all');
                if (activeTab === 'vision_plan' || activeTab === 'words_diamond' || activeTab === 'accounts' || activeTab === 'settings') {
                  setActiveTab('tasks');
                }
              }}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer ${
                selectedCategoryId === 'all' ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              <span>📋 All Categories</span>
              <span className="text-[11px] opacity-75">{tasks.length}</span>
            </button>

            {categories.map((cat) => (
              <div key={cat.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId(cat.id);
                    if (activeTab === 'vision_plan' || activeTab === 'words_diamond' || activeTab === 'accounts' || activeTab === 'settings') {
                      setActiveTab('tasks');
                    }
                  }}
                  className={`flex-1 text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer ${
                    selectedCategoryId === cat.id ? 'bg-white/15 text-white' : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <span className="truncate">
                    {cat.icon} {cat.name}
                  </span>
                  <span className="text-[11px] opacity-75">
                    {tasks.filter((t) => t.categoryId === cat.id && t.status === 'pending').length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                  title="Delete category"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </nav>

        <div className="p-3 border-t border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-72 pb-24 lg:pb-10">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="lg:hidden w-8 h-8 rounded-xl bg-teal-600 flex items-center justify-center text-white font-black text-xs">
              LP
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-extrabold text-slate-900 leading-tight">
                {activeTab === 'today'
                  ? 'Today & Upcoming Alarms'
                  : activeTab === 'tasks'
                  ? 'Tasks, Categories & Calendar'
                  : activeTab === 'vision_plan'
                  ? 'Vision, Action Plan & Goals'
                  : activeTab === 'words_diamond'
                  ? 'Words & Diamond People'
                  : activeTab === 'accounts'
                  ? 'Accounts, P&L & Balance Sheet'
                  : 'Settings & Notifications'}
              </h1>
              <p className="text-[11px] !text-slate-500 hidden sm:block">
                Signed in as {user.name || user.email} • WhatsApp: +{user.phone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {notifPerm !== 'granted' && (
              <button
                type="button"
                onClick={async () => {
                  const p = await requestBrowserNotificationPermission();
                  setNotifPerm(p);
                  showToast(p === 'granted' ? 'Notifications enabled!' : `Notification status: ${p}`);
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" /> Enable Alerts
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f766e] hover:bg-[#065f46] text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>Add Task</span>
            </button>
          </div>
        </header>

        <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
          {loadingData && (
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700">
              <Loader2 className="w-4 h-4 animate-spin" /> Syncing with Bunny DB...
            </div>
          )}

          {/* Mobile Categories Scroll Strip */}
          {(activeTab === 'today' || activeTab === 'tasks') && (
            <div className="lg:hidden flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCatModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                + Category
              </button>
              <button
                type="button"
                onClick={() => setSelectedCategoryId('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border cursor-pointer ${
                  selectedCategoryId === 'all' ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                All ({tasks.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border cursor-pointer ${
                    selectedCategoryId === cat.id ? 'bg-teal-700 text-white border-teal-700' : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {cat.icon} {cat.name}
                </button>
              ))}
            </div>
          )}

          {/* TODAY VIEW */}
          {activeTab === 'today' && (
            <div className="space-y-5">
              {dailyWord && (
                <div className="rounded-2xl bg-gradient-to-r from-[#0f766e] to-[#065f46] text-white p-4 shadow-sm flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Today&apos;s Power Word
                    </span>
                    <p className="text-sm sm:text-base font-bold !text-white mt-0.5">{dailyWord.title}</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
                  <span className="text-xs font-semibold text-slate-500">Due Today &amp; Overdue</span>
                  <div className="text-2xl font-extrabold text-teal-700 mt-0.5">{todayAndOverdueTasks.length}</div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
                  <span className="text-xs font-semibold text-slate-500">All Pending</span>
                  <div className="text-2xl font-extrabold text-slate-900 mt-0.5">
                    {tasks.filter((t) => t.status === 'pending').length}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
                  <span className="text-xs font-semibold text-slate-500">Repeating</span>
                  <div className="text-2xl font-extrabold text-amber-600 mt-0.5">
                    {tasks.filter((t) => t.repeatType !== 'once').length}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
                  <span className="text-xs font-semibold text-slate-500">Completed</span>
                  <div className="text-2xl font-extrabold text-emerald-600 mt-0.5">
                    {tasks.filter((t) => t.status === 'completed').length}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">
                  Due Today &amp; Overdue ({todayAndOverdueTasks.length})
                </h2>
                {todayAndOverdueTasks.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                    <p className="text-sm font-bold text-slate-700">No tasks due today yet!</p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(null);
                        setTaskModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
                    >
                      + Add Your First Task &amp; Alarm
                    </button>
                  </div>
                ) : (
                  todayAndOverdueTasks.map(renderTaskCard)
                )}
              </div>
            </div>
          )}

          {/* ALL TASKS VIEW */}
          {activeTab === 'tasks' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { k: 'pending', l: 'Pending' },
                      { k: 'overdue', l: 'Overdue' },
                      { k: 'repeating', l: 'Repeating' },
                      { k: 'completed', l: 'Completed' },
                      { k: 'all', l: 'All' },
                    ] as Array<{ k: TaskViewFilter; l: string }>
                  ).map((f) => (
                    <button
                      key={f.k}
                      type="button"
                      onClick={() => setTaskFilter(f.k)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                        taskFilter === f.k ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {f.l}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold"
                  >
                    <option value="all">All Months</option>
                    {monthOptions.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>

                  <div className="relative flex-1 sm:w-52">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search tasks..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {filteredTasks.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center text-xs sm:text-sm text-slate-500">
                    No tasks match these filters.
                  </div>
                ) : (
                  filteredTasks.map(renderTaskCard)
                )}
              </div>
            </div>
          )}

          {/* VISION, ACTION PLAN & GOALS */}
          {activeTab === 'vision_plan' && (
            <VisionAndPowerSections
              section="vision_plan"
              token={token}
              items={items}
              categories={categories}
              tasks={tasks}
              onSaveItem={handleSavePlannerItem}
              onDeleteItem={handleDeletePlannerItem}
              onSaveTask={handleSaveTask}
              onTaskAction={(task, action) => handleTaskAction(task, action)}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {/* WORDS & DIAMOND PEOPLE */}
          {activeTab === 'words_diamond' && (
            <VisionAndPowerSections
              section="words_diamond"
              token={token}
              items={items}
              categories={categories}
              tasks={tasks}
              onSaveItem={handleSavePlannerItem}
              onDeleteItem={handleDeletePlannerItem}
              onSaveTask={handleSaveTask}
              onTaskAction={(task, action) => handleTaskAction(task, action)}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {/* ACCOUNTS, INCOME/EXPENSE, P&L & BALANCE SHEET */}
          {activeTab === 'accounts' && (
            <PlannerAccountsSection
              token={token}
              onShowToast={showToast}
              onCreateEmiReminder={async ({ title, dueDate }) => {
                const financeCat =
                  categories.find((c) => c.name.toLowerCase().includes('finance')) || categories[0];
                await handleSaveTask({
                  categoryId: financeCat?.id || '',
                  title,
                  notes: 'Auto-created from Life Planner Accounts Loan EMI tracker',
                  priority: 'high',
                  dueDate,
                  dueTime: '09:00',
                  repeatType: 'monthly',
                  alertMode: 'both',
                  ringtone: 'loud_alarm',
                  preReminderMins: 0,
                  whatsappReminder: true,
                });
              }}
            />
          )}

          {/* SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-5 max-w-2xl">
              <form
                onSubmit={handleSaveSettings}
                className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 shadow-xs"
              >
                <h2 className="text-base font-extrabold text-slate-900">Account &amp; Alert Preferences</h2>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp Mobile Number</label>
                  <div className="flex items-stretch gap-2">
                    <select
                      value={profileCountryDial}
                      onChange={(e) => setProfileCountryDial(e.target.value)}
                      className="w-24 sm:w-28 shrink-0 px-2 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm font-bold text-slate-900"
                    >
                      {COUNTRY_DIAL_OPTIONS.map((c) => (
                        <option key={c.iso} value={c.dial}>
                          {c.flag} +{c.dial}
                        </option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileWaOptIn}
                    onChange={(e) => setProfileWaOptIn(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span className="text-xs font-bold text-emerald-950">
                    Allow WhatsApp task reminder messages on my number (max 20/day anti-spam protection)
                  </span>
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    {savingSettings ? 'Saving...' : 'Save Preferences'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playSingleRingtoneBurst('classic_bell');
                      showToast('Testing Classic Bell ringtone!');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" /> Test Alarm Sound
                  </button>
                </div>
              </form>

              <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 shadow-xs">
                <h3 className="text-sm font-extrabold text-slate-900">Swar Yoga Data Sync</h3>
                <p className="text-xs text-slate-600">
                  Already saved Visions, Action Plans, Goals, Words, or Diamond People on swaryoga.com with this email? Import them anytime:
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleImportLegacy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Import Swar Yoga Planner Items
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="lg:hidden inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-100 text-rose-800 text-xs font-bold cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile & Tablet Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-6 py-1.5 px-1 shadow-lg">
        {(
          [
            { id: 'today', label: 'Today', icon: AlarmClock },
            { id: 'tasks', label: 'Tasks', icon: CalendarDays },
            { id: 'vision_plan', label: 'Vision', icon: Target },
            { id: 'words_diamond', label: 'Words', icon: Users },
            { id: 'accounts', label: 'Accounts', icon: Wallet },
            { id: 'settings', label: 'Settings', icon: Settings },
          ] as Array<{ id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((nav) => {
          const Icon = nav.icon;
          const active = activeTab === nav.id;
          return (
            <button
              key={nav.id}
              type="button"
              onClick={() => setActiveTab(nav.id)}
              className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                active ? 'text-teal-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{nav.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Add / Edit Task Modal */}
      <TaskEditorModal
        open={taskModalOpen}
        initialTask={editingTask}
        categories={categories}
        defaultCategoryId={selectedCategoryId === 'all' ? undefined : selectedCategoryId}
        onClose={() => setTaskModalOpen(false)}
        onSave={async (payload) => {
          await handleSaveTask(payload);
        }}
        onCreateCategory={handleCreateCategory}
      />

      {/* New Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-900">Add Custom Category</h3>
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCatIcon}
                  onChange={(e) => setNewCatIcon(e.target.value)}
                  maxLength={2}
                  className="w-14 px-2 py-2 rounded-xl border border-slate-300 text-center text-lg"
                />
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Category name..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <label className="text-xs font-bold text-slate-700">Color:</label>
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="w-12 h-8 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Default Ringtone:</label>
                <select
                  value={newCatRingtone}
                  onChange={(e) => setNewCatRingtone(e.target.value as PlannerRingtone)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  <option value="classic_bell">🔔 Classic Bell</option>
                  <option value="morning_flute">🎵 Morning Flute</option>
                  <option value="chime">✨ Soft Chime</option>
                  <option value="loud_alarm">🚨 Loud Urgent Alarm</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!newCatName.trim()) return;
                  await handleCreateCategory({
                    name: newCatName.trim(),
                    icon: newCatIcon || '📌',
                    color: newCatColor,
                    defaultRingtone: newCatRingtone,
                  });
                  setNewCatName('');
                  setCatModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
              >
                Save Category
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Auto-Ringing Alarm Overlay */}
      {ringingTask && (
        <div className="fixed inset-0 z-[60] bg-gradient-to-br from-[#0f172a] via-[#0f766e] to-[#065f46] text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="w-20 h-20 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center animate-bounce shadow-2xl mb-6">
            <AlarmClock className="w-10 h-10" />
          </div>
          <span className="px-3 py-1 rounded-full bg-white/15 text-amber-200 text-xs font-bold uppercase tracking-wider mb-2">
            Life Planner Alarm Ringing
          </span>
          <h2 className="text-2xl sm:text-4xl font-extrabold !text-white max-w-lg mb-2">{ringingTask.title}</h2>
          <p className="text-sm !text-teal-100 mb-8">
            Scheduled: {ringingTask.dueDate} at {ringingTask.dueTime}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 w-full max-w-md">
            <button
              type="button"
              onClick={() => handleTaskAction(ringingTask, 'complete')}
              className="flex-1 min-w-[140px] py-3.5 px-5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm shadow-xl cursor-pointer"
            >
              ✅ Mark Done
            </button>
            <button
              type="button"
              onClick={() => handleTaskAction(ringingTask, 'snooze', 5)}
              className="py-3.5 px-5 rounded-2xl bg-white/20 hover:bg-white/30 text-white font-bold text-sm cursor-pointer"
            >
              😴 Snooze 5m
            </button>
            <button
              type="button"
              onClick={() => handleTaskAction(ringingTask, 'snooze', 15)}
              className="py-3.5 px-5 rounded-2xl bg-white/20 hover:bg-white/30 text-white font-bold text-sm cursor-pointer"
            >
              Snooze 15m
            </button>
            <button
              type="button"
              onClick={() => {
                stopAlarmLoop();
                setRingingTask(null);
              }}
              className="w-full py-2.5 text-xs font-bold text-teal-100 hover:text-white cursor-pointer"
            >
              Silence Alarm Only
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
