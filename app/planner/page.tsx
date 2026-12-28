'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit2,
  Eye,
  EyeOff,
  Flag,
  FolderPlus,
  Gem,
  Globe,
  Home,
  Loader2,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  NotebookPen,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Tag,
  Target,
  Timer,
  Trash2,
  TrendingUp,
  Trophy,
  User,
  Users,
  Volume2,
  Wallet,
  X,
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
import PlannerMonthCalendar from '@/components/planner/PlannerMonthCalendar';
import PlannerEventsSection from '@/components/planner/PlannerEventsSection';
import PlannerDayPlanSection from '@/components/planner/PlannerDayPlanSection';
import PlannerClockSection from '@/components/planner/PlannerClockSection';
import PlannerJournalSection from '@/components/planner/PlannerJournalSection';
import CategoryManagerModal from '@/components/planner/CategoryManagerModal';
import PlannerDailyRhythmModal, {
  type RhythmPopupKind,
} from '@/components/planner/PlannerDailyRhythmModal';
import PlannerPhase2Hub from '@/components/planner/PlannerPhase2Hub';
import PlannerMyGrowthSection from '@/components/planner/PlannerMyGrowthSection';
import { computeMyGrowthSnapshot } from '@/lib/plannerGrowthEngine';
import { formatShortDateLabel } from '@/lib/plannerHorizonSync';
import type {
  PlannerAccBank,
  PlannerAccCategory,
  PlannerAccHolding,
  PlannerAccTransaction,
} from '@/lib/bunnyPlannerAccountingRepo';
import {
  COUNTRY_DIAL_OPTIONS,
  detectDeviceCountryDial,
  splitPhoneAndDial,
} from '@/components/planner/countryCodes';
import {
  getClientDeviceMetaAsync,
  getPlannerDeviceCreds,
  savePlannerDeviceCreds,
} from '@/lib/plannerDeviceAuth';
import {
  PlannerLanguageProvider,
  PLANNER_LANGUAGES,
  usePlannerLang,
} from '@/components/planner/plannerTranslations';
import type {
  PlannerAlertMode,
  PlannerCategory,
  PlannerCategorySection,
  PlannerItem,
  PlannerItemType,
  PlannerRingtone,
  PlannerTask,
  PlannerUser,
} from '@/components/planner/types';

type ActiveTab =
  | 'today'
  | 'day_plan'
  | 'journal'
  | 'clock'
  | 'tasks'
  | 'growth'
  | 'calendar'
  | 'events'
  | 'vision_plan'
  | 'words_diamond'
  | 'accounts'
  | 'settings';
type TaskViewFilter = 'all' | 'due_today' | 'next_week' | 'pending' | 'overdue' | 'completed' | 'repeating';

function StandaloneLifePlannerApp() {
  const { lang, setLang, t, currentLanguage } = usePlannerLang();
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
  const [savedDeviceUser, setSavedDeviceUser] = useState<{ name: string; email: string } | null>(null);

  // App Data
  const [categories, setCategories] = useState<PlannerCategory[]>([]);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [items, setItems] = useState<PlannerItem[]>([]);
  const [accBanks, setAccBanks] = useState<PlannerAccBank[]>([]);
  const [accCategories, setAccCategories] = useState<PlannerAccCategory[]>([]);
  const [accTransactions, setAccTransactions] = useState<PlannerAccTransaction[]>([]);
  const [accHoldings, setAccHoldings] = useState<PlannerAccHolding[]>([]);
  const [activeRhythmPopup, setActiveRhythmPopup] = useState<RhythmPopupKind | null>(null);
  const [minimizedRhythmPopup, setMinimizedRhythmPopup] = useState<RhythmPopupKind | null>(null);
  const autoShownWindowRef = useRef<Set<string>>(new Set());
  const [loadingData, setLoadingData] = useState(false);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [tabHistory, setTabHistory] = useState<ActiveTab[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [visionSubView, setVisionSubView] = useState<'vision' | 'action_plan' | 'goal'>('vision');
  const [wordsSubView, setWordsSubView] = useState<'word' | 'diamond_person'>('word');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [taskFilter, setTaskFilter] = useState<TaskViewFilter>('pending');
  const [taskHubOpen, setTaskHubOpen] = useState<boolean>(false);
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [myTodaySubView, setMyTodaySubView] = useState<
    'cards' | 'task_list' | 'day_plan_24h' | 'week' | 'month' | 'year'
  >('cards');
  const [search, setSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>('all'); // YYYY-MM or 'all'

  // Modals
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null);
  const [taskDefaultDate, setTaskDefaultDate] = useState<string | undefined>(undefined);
  const [taskDefaultMode, setTaskDefaultMode] = useState<PlannerAlertMode | undefined>(undefined);
  const [eventPrefillDate, setEventPrefillDate] = useState<string | undefined>(undefined);
  const [eventAutoOpenKey, setEventAutoOpenKey] = useState(0);
  const [accMastersOpenKey, setAccMastersOpenKey] = useState(0);
  const [accExpenseOpenKey, setAccExpenseOpenKey] = useState(0);
  const [accExpenseDate, setAccExpenseDate] = useState<string | undefined>(undefined);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [alarmModalOpen, setAlarmModalOpen] = useState(false);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);

  const navigateTo = useCallback(
    (
      nextTab: ActiveTab,
      opts?: {
        visionSub?: 'vision' | 'action_plan' | 'goal';
        wordsSub?: 'word' | 'diamond_person';
        myTodaySub?: 'cards' | 'task_list' | 'day_plan_24h' | 'week' | 'month' | 'year';
      }
    ) => {
      if (opts?.visionSub) setVisionSubView(opts.visionSub);
      if (opts?.wordsSub) setWordsSubView(opts.wordsSub);
      if (nextTab === 'day_plan') {
        setMyTodaySubView('day_plan_24h');
        if (activeTab !== 'tasks') {
          setTabHistory((prev) => [...prev.slice(-10), activeTab]);
          setActiveTab('tasks');
        }
        setMobileMenuOpen(false);
        return;
      }
      if (nextTab === 'tasks') {
        setMyTodaySubView(opts?.myTodaySub || 'cards');
      }
      if (nextTab !== activeTab) {
        setTabHistory((prev) => [...prev.slice(-10), activeTab]);
        setActiveTab(nextTab);
      }
      setMobileMenuOpen(false);
    },
    [activeTab]
  );

  const goBack = useCallback(() => {
    setMobileMenuOpen(false);
    setTabHistory((prev) => {
      if (prev.length === 0) {
        setActiveTab('today');
        return [];
      }
      const next = prev[prev.length - 1];
      setActiveTab(next);
      return prev.slice(0, -1);
    });
  }, []);

  const openNewTaskModal = useCallback((dateOverride?: string, modeOverride?: PlannerAlertMode) => {
    setEditingTask(null);
    setTaskDefaultDate(dateOverride);
    setTaskDefaultMode(modeOverride);
    setTaskModalOpen(true);
    setMobileMenuOpen(false);
  }, []);
  const [catManagerOpen, setCatManagerOpen] = useState(false);
  const [catManagerSection, setCatManagerSection] = useState<PlannerCategorySection>('task');
  const openCategoryManager = useCallback((section: PlannerCategorySection = 'task') => {
    setCatManagerSection(section);
    setCatManagerOpen(true);
    setMobileMenuOpen(false);
  }, []);

  // Notification / Alarm Engine State
  const [notifPerm, setNotifPerm] = useState<string>('default');
  const [androidExactReady, setAndroidExactReady] = useState<boolean | null>(null);
  const [ringingTask, setRingingTask] = useState<PlannerTask | null>(null);

  useEffect(() => {
    const syncAlarmStatus = () => {
      try {
        if (typeof Notification !== 'undefined') {
          setNotifPerm(Notification.permission);
        }
        const bridge = typeof window !== 'undefined' ? (window as any).LifePlannerAlarm : undefined;
        if (bridge) {
          setAndroidExactReady(Boolean(bridge?.canScheduleExactAlarms?.()));
        } else {
          setAndroidExactReady(null);
        }
      } catch {}
    };
    syncAlarmStatus();
    window.addEventListener('focus', syncAlarmStatus);
    return () => window.removeEventListener('focus', syncAlarmStatus);
  }, []);
  const firedAlarmKeysRef = useRef<Set<string>>(new Set());
  const serverBuildIdRef = useRef<string>('');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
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

  const reloadAccountingSnapshot = useCallback(
    async (tk?: string | null) => {
      const activeToken = tk ?? token;
      if (!activeToken) return;
      try {
        const res = await fetch('/api/planner/accounting', {
          headers: { Authorization: `Bearer ${activeToken}` },
          cache: 'no-store',
        });
        if (!res.ok) return;
        const accJson = await res.json();
        if (Array.isArray(accJson?.banks)) setAccBanks(accJson.banks);
        if (Array.isArray(accJson?.categories)) setAccCategories(accJson.categories);
        if (Array.isArray(accJson?.transactions)) setAccTransactions(accJson.transactions);
        if (Array.isArray(accJson?.holdings)) setAccHoldings(accJson.holdings);
      } catch (err) {
        console.error('Failed to reload planner accounting:', err);
      }
    },
    [token]
  );

  const loadAllData = useCallback(
    async (tk: string) => {
      setLoadingData(true);
      try {
        const [meRes, catRes, taskRes, itemRes, accRes] = await Promise.all([
          fetch('/api/planner/auth/me', { headers: { Authorization: `Bearer ${tk}` }, cache: 'no-store' }),
          fetch('/api/planner/categories', { headers: { Authorization: `Bearer ${tk}` }, cache: 'no-store' }),
          fetch('/api/planner/tasks', { headers: { Authorization: `Bearer ${tk}` }, cache: 'no-store' }),
          fetch('/api/planner/items', { headers: { Authorization: `Bearer ${tk}` }, cache: 'no-store' }),
          fetch('/api/planner/accounting', { headers: { Authorization: `Bearer ${tk}` }, cache: 'no-store' }),
        ]);

        if (meRes.status === 401) {
          localStorage.removeItem('lp_token');
          setToken(null);
          setUser(null);
          return;
        }

        const [meJson, catJson, taskJson, itemJson, accJson] = await Promise.all([
          meRes.json(),
          catRes.json(),
          taskRes.json(),
          itemRes.json(),
          accRes.ok ? accRes.json() : Promise.resolve(null),
        ]);

        if (meJson?.user) {
          setUser(meJson.user);
          setSavedDeviceUser({ name: meJson.user.name || '', email: meJson.user.email || '' });
          setProfileName(meJson.user.name || '');
          const split = splitPhoneAndDial(meJson.user.phone || '');
          setProfileCountryDial(split.dial);
          setProfilePhone(split.local);
          setProfileWaOptIn(Boolean(meJson.user.whatsappOptIn));
        }
        if (Array.isArray(catJson?.categories)) setCategories(catJson.categories);
        if (Array.isArray(taskJson?.tasks)) setTasks(taskJson.tasks);
        if (Array.isArray(itemJson?.items)) setItems(itemJson.items);
        if (accJson) {
          if (Array.isArray(accJson.banks)) setAccBanks(accJson.banks);
          if (Array.isArray(accJson.categories)) setAccCategories(accJson.categories);
          if (Array.isArray(accJson.transactions)) setAccTransactions(accJson.transactions);
          if (Array.isArray(accJson.holdings)) setAccHoldings(accJson.holdings);
        }
      } catch (err) {
        console.error('Failed to load planner data:', err);
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  const tryAutoLogin = useCallback(
    async (explicitToken?: string | null): Promise<boolean> => {
      try {
        const creds = await getPlannerDeviceCreds();
        const meta = await getClientDeviceMetaAsync();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (explicitToken) headers.Authorization = `Bearer ${explicitToken}`;

        const res = await fetch('/api/planner/auth/auto-login', {
          method: 'POST',
          headers,
          body: JSON.stringify({ ...creds, ...meta }),
          cache: 'no-store',
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success && json?.token && json?.user) {
          if (json.deviceId && json.deviceSecret) {
            await savePlannerDeviceCreds({
              deviceId: json.deviceId,
              deviceSecret: json.deviceSecret,
            });
          }
          localStorage.setItem('lp_token', json.token);
          setToken(json.token);
          setUser(json.user);
          setSavedDeviceUser({ name: json.user.name || '', email: json.user.email || '' });
          await loadAllData(json.token);
          return true;
        }
      } catch {
        // Ignore auto-login network issues and allow normal OTP login
      }
      return false;
    },
    [loadAllData]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setAuthCountryDial(detectDeviceCountryDial());
    if ('Notification' in window) {
      setNotifPerm(Notification.permission);
    }
    const bootAuth = async () => {
      const stored = localStorage.getItem('lp_token');
      if (stored) {
        setToken(stored);
        await loadAllData(stored);
        const afterToken = localStorage.getItem('lp_token');
        if (afterToken) {
          // Always sync live device details, phone model, OS, browser, screen, IP & Country/State/City on every open
          const creds = await getPlannerDeviceCreds();
          const meta = await getClientDeviceMetaAsync();
          fetch('/api/planner/auth/auto-login', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${afterToken}`,
            },
            body: JSON.stringify({ ...creds, ...meta }),
            cache: 'no-store',
          })
            .then((r) => r.json())
            .then((j) => {
              if (j?.deviceId && j?.deviceSecret) {
                savePlannerDeviceCreds({ deviceId: j.deviceId, deviceSecret: j.deviceSecret });
              }
            })
            .catch(() => {});
          return;
        }
      }
      // Returning device without valid token (reinstalled, cleared, or signed out) -> auto-login without OTP!
      await tryAutoLogin();
    };
    bootAuth().finally(() => setBooting(false));
  }, [loadAllData, tryAutoLogin]);

  // Auto-Update Watcher: refreshes app seamlessly whenever a new release deploys
  const checkAppUpdate = useCallback(
    async (manual = false) => {
      if (typeof window === 'undefined') return;
      if (manual) setCheckingUpdate(true);
      try {
        const res = await fetch(`/api/planner/version?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const json = await res.json();
        const nextBuildId = typeof json?.buildId === 'string' ? json.buildId.trim() : '';
        if (!nextBuildId) return;

        if (!serverBuildIdRef.current) {
          serverBuildIdRef.current = nextBuildId;
          if (!manual) return;
        }

        if (manual || nextBuildId !== serverBuildIdRef.current) {
          showToast('Updating to latest Life Planner...');
          if ('caches' in window) {
            const keys = await window.caches.keys().catch(() => []);
            await Promise.all(keys.map((k) => window.caches.delete(k).catch(() => false)));
          }
          setTimeout(() => {
            window.location.reload();
          }, 350);
        }
      } catch {
        if (manual) showToast('Could not check updates right now.');
      } finally {
        if (manual) setCheckingUpdate(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    checkAppUpdate(false);
    const id = window.setInterval(() => checkAppUpdate(false), 60_000);
    const onFocus = () => checkAppUpdate(false);
    const onVis = () => {
      if (document.visibilityState === 'visible') checkAppUpdate(false);
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [checkAppUpdate]);

  // Sync upcoming pending alarms to native Android APK AlarmManager so alarms ring even when app is closed/locked
  useEffect(() => {
    if (typeof window === 'undefined' || !user) return;
    try {
      const alarmBridge = (window as any).LifePlannerAlarm;
      if (!alarmBridge || typeof alarmBridge.syncAlarms !== 'function') return;

      const nowMs = Date.now();
      const maxHorizonMs = nowMs + 30 * 24 * 60 * 60 * 1000;
      const upcoming = tasks
        .filter((t) => t.status === 'pending' && t.nextTriggerAt)
        .map((t) => {
          const triggerMs = new Date(t.nextTriggerAt).getTime();
          if (Number.isNaN(triggerMs)) return null;
          const fireAtMs = triggerMs - (t.preReminderMins || 0) * 60 * 1000;
          if (fireAtMs <= nowMs - 5000 || fireAtMs > maxHorizonMs) return null;
          return {
            id: `${t.id}_${t.dueDate}_${t.dueTime}`,
            title: `Life Planner: ${t.title}`,
            body: `${t.dueDate} at ${t.dueTime}${t.preReminderMins > 0 ? ` (${t.preReminderMins}m reminder)` : ''}`,
            triggerAtMs: fireAtMs,
            ringtone: t.ringtone || 'classic_bell',
            isAlarm: t.alertMode === 'alarm' || t.alertMode === 'both',
          };
        })
        .filter(Boolean);

      alarmBridge.syncAlarms(JSON.stringify(upcoming));
    } catch {
      // Ignore native bridge error when running in standard browser
    }
  }, [user, tasks]);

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
      const creds = await getPlannerDeviceCreds();
      const meta = await getClientDeviceMetaAsync();
      const res = await fetch('/api/planner/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: authName.trim(),
          email: authEmail.trim(),
          phone: buildCombinedPhone(authCountryDial, authPhone),
          otp: authOtp.trim(),
          deviceId: creds.deviceId,
          deviceSecret: creds.deviceSecret,
          ...meta,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.token) {
        setAuthError(json?.error || 'Invalid OTP.');
        return;
      }
      if (json.deviceId && json.deviceSecret) {
        await savePlannerDeviceCreds({
          deviceId: json.deviceId,
          deviceSecret: json.deviceSecret,
        });
      }
      localStorage.setItem('lp_token', json.token);
      setToken(json.token);
      setUser(json.user);
      setSavedDeviceUser({ name: json.user?.name || '', email: json.user?.email || '' });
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
    if (user) {
      setSavedDeviceUser({ name: user.name || '', email: user.email || '' });
    }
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
    section?: PlannerCategorySection;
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

  const handleUpdateCategory = async (cat: {
    id: string;
    name: string;
    color: string;
    icon: string;
    defaultRingtone: PlannerRingtone;
  }): Promise<PlannerCategory | null> => {
    const res = await fetch('/api/planner/categories', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(cat),
    });
    const json = await res.json();
    if (res.ok && json.category) {
      const updated: PlannerCategory = json.category;
      setCategories((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      if (json.renamedFrom && json.renamedFrom !== updated.name) {
        const sec = updated.section || 'task';
        const matchTypes = new Set(
          sec === 'vision'
            ? ['vision', 'action_plan', 'goal']
            : sec === 'word'
            ? ['word']
            : sec === 'diamond'
            ? ['diamond_person']
            : sec === 'event'
            ? ['event']
            : []
        );
        if (matchTypes.size > 0) {
          setItems((prev) =>
            prev.map((it) =>
              matchTypes.has(it.itemType) && it.category === json.renamedFrom
                ? { ...it, category: updated.name }
                : it
            )
          );
        }
      }
      showToast(`Category "${updated.name}" updated`);
      return updated;
    }
    return null;
  };

  const handleDeleteCategory = async (id: string) => {
    await fetch(`/api/planner/categories?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    setCategories((prev) => prev.filter((c) => c.id !== id));
    setTasks((prev) => prev.map((t) => (t.categoryId === id ? { ...t, categoryId: '' } : t)));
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
      try {
        (window as any).LifePlannerAlarm?.stopAllAlarms?.();
      } catch {}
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
    silent?: boolean;
  }): Promise<PlannerItem | null> => {
    const { silent, ...apiBody } = payload;
    const res = await fetch('/api/planner/items', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(apiBody),
    });
    const json = await res.json();
    if (res.ok && json.item) {
      setItems((prev) =>
        prev.some((i) => i.id === json.item.id)
          ? prev.map((i) => (i.id === json.item.id ? json.item : i))
          : [json.item, ...prev]
      );
      if (!silent) {
        showToast(payload.id ? 'Updated in Life Planner' : 'Saved to Life Planner');
      }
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
        setProfileModalOpen(false);
        showToast('Settings saved');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  // Filtered Views (local device date so late-night IST stays accurate)
  const { todayStr, nextWeekEndStr } = useMemo(() => {
    const now = new Date();
    const tStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const nw = new Date(now);
    nw.setDate(nw.getDate() + 7);
    const nwStr = `${nw.getFullYear()}-${String(nw.getMonth() + 1).padStart(2, '0')}-${String(
      nw.getDate()
    ).padStart(2, '0')}`;
    return { todayStr: tStr, nextWeekEndStr: nwStr };
  }, []);

  // Scheduled Auto-Popups: Morning Highlights (7:00 AM - 11:00 AM) & Night Review (7:00 PM - 11:30 PM)
  useEffect(() => {
    if (typeof window === 'undefined' || !user || !token) return;

    const evaluateTimeWindow = () => {
      const now = new Date();
      const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}`;
      const mins = now.getHours() * 60 + now.getMinutes();

      let windowKind: RhythmPopupKind | null = null;
      if (mins >= 7 * 60 && mins < 11 * 60) {
        windowKind = 'morning';
      } else if (mins >= 19 * 60 && mins <= 23 * 60 + 30) {
        windowKind = 'evening';
      }

      if (!windowKind) return;

      const sessionKey = `${windowKind}_${dateStr}`;
      if (autoShownWindowRef.current.has(sessionKey)) return;

      const closedKey = `lp_rhythm_closed_${windowKind}_${dateStr}`;
      const minimizedKey = `lp_rhythm_min_${windowKind}_${dateStr}`;
      if (localStorage.getItem(closedKey) === '1') {
        autoShownWindowRef.current.add(sessionKey);
        return;
      }

      autoShownWindowRef.current.add(sessionKey);
      if (localStorage.getItem(minimizedKey) === '1') {
        setMinimizedRhythmPopup(windowKind);
      } else {
        setActiveRhythmPopup(windowKind);
      }
    };

    evaluateTimeWindow();
    const timer = window.setInterval(evaluateTimeWindow, 30_000);
    return () => window.clearInterval(timer);
  }, [user, token]);

  const handleMinimizeRhythm = useCallback(
    (kind: RhythmPopupKind) => {
      setActiveRhythmPopup(null);
      setMinimizedRhythmPopup(kind);
      try {
        localStorage.setItem(`lp_rhythm_min_${kind}_${todayStr}`, '1');
      } catch {}
    },
    [todayStr]
  );

  const handleRestoreRhythm = useCallback(
    (kind: RhythmPopupKind) => {
      setMinimizedRhythmPopup(null);
      setActiveRhythmPopup(kind);
      try {
        localStorage.removeItem(`lp_rhythm_min_${kind}_${todayStr}`);
        localStorage.removeItem(`lp_rhythm_closed_${kind}_${todayStr}`);
      } catch {}
    },
    [todayStr]
  );

  const handleCloseRhythmForToday = useCallback(
    (kind: RhythmPopupKind) => {
      setActiveRhythmPopup(null);
      setMinimizedRhythmPopup((prev) => (prev === kind ? null : prev));
      try {
        localStorage.setItem(`lp_rhythm_closed_${kind}_${todayStr}`, '1');
        localStorage.removeItem(`lp_rhythm_min_${kind}_${todayStr}`);
      } catch {}
    },
    [todayStr]
  );

  const taskCategories = useMemo(
    () => categories.filter((c) => !c.section || c.section === 'task'),
    [categories]
  );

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

  const sortByDateTime = useCallback((a: PlannerTask, b: PlannerTask) => {
    const dCmp = (a.dueDate || '').localeCompare(b.dueDate || '');
    if (dCmp !== 0) return dCmp;
    return (a.dueTime || '').localeCompare(b.dueTime || '');
  }, []);

  const todayTasks = useMemo(() => {
    return tasks
      .filter(
        (t) =>
          t.status === 'pending' &&
          t.dueDate === todayStr &&
          (selectedCategoryId === 'all' || t.categoryId === selectedCategoryId)
      )
      .sort(sortByDateTime);
  }, [tasks, todayStr, selectedCategoryId, sortByDateTime]);

  const overduePendingTasks = useMemo(() => {
    return tasks
      .filter(
        (t) =>
          t.status === 'pending' &&
          t.dueDate < todayStr &&
          (selectedCategoryId === 'all' || t.categoryId === selectedCategoryId)
      )
      .sort(sortByDateTime);
  }, [tasks, todayStr, selectedCategoryId, sortByDateTime]);

  const nextWeekTasks = useMemo(() => {
    return tasks
      .filter(
        (t) =>
          t.status === 'pending' &&
          t.dueDate > todayStr &&
          t.dueDate <= nextWeekEndStr &&
          (selectedCategoryId === 'all' || t.categoryId === selectedCategoryId)
      )
      .sort(sortByDateTime);
  }, [tasks, todayStr, nextWeekEndStr, selectedCategoryId, sortByDateTime]);

  const todayAndOverdueTasks = useMemo(
    () => [...todayTasks, ...overduePendingTasks],
    [todayTasks, overduePendingTasks]
  );

  const filteredTasks = useMemo(() => {
    const matched = tasks.filter((t) => {
      if (selectedCategoryId !== 'all' && t.categoryId !== selectedCategoryId) return false;
      if (selectedMonth !== 'all' && !t.dueDate.startsWith(selectedMonth)) return false;

      if (taskFilter === 'due_today' && (t.status !== 'pending' || t.dueDate > todayStr)) return false;
      if (taskFilter === 'next_week' && (t.status !== 'pending' || t.dueDate <= todayStr || t.dueDate > nextWeekEndStr)) return false;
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

    // Always prioritize: 1) Today's tasks, 2) Pending/Overdue, 3) Next Week / Upcoming at bottom
    const bucket = (d: string) => (d === todayStr ? 0 : d < todayStr ? 1 : 2);
    return [...matched].sort((a, b) => {
      const bCmp = bucket(a.dueDate) - bucket(b.dueDate);
      if (bCmp !== 0) return bCmp;
      return sortByDateTime(a, b);
    });
  }, [tasks, selectedCategoryId, selectedMonth, taskFilter, todayStr, nextWeekEndStr, search, sortByDateTime]);

  const dashboardCounts = useMemo(() => {
    let dayPlan = 0;
    let journal = 0;
    let vision = 0;
    let goal = 0;
    let event = 0;
    let words = 0;
    let diamondPeople = 0;
    let clockPresets = 0;
    for (const it of items) {
      if (it.itemType === 'day_plan') dayPlan += 1;
      else if (it.itemType === 'journal') journal += 1;
      else if (it.itemType === 'vision') vision += 1;
      else if (it.itemType === 'goal') goal += 1;
      else if (it.itemType === 'event') event += 1;
      else if (it.itemType === 'word') words += 1;
      else if (it.itemType === 'diamond_person') diamondPeople += 1;
      else if (it.itemType === 'clock_preset') clockPresets += 1;
    }
    return { dayPlan, journal, vision, goal, event, words, diamondPeople, clockPresets };
  }, [items]);

  const dailyWord = useMemo(() => {
    const words = items.filter((i) => i.itemType === 'word');
    return words[0] || null;
  }, [items]);

  if (booting) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3 text-teal-800">
        <img
          src="/icon.png"
          alt="Swar Yoga Life Planner"
          className="w-16 h-16 rounded-full bg-white p-1 object-contain shadow-md"
        />
        <Loader2 className="w-6 h-6 animate-spin" />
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
            <div className="flex items-center gap-3">
              <img
                src="/icon.png"
                alt="Swar Yoga Life Planner"
                className="w-12 h-12 rounded-full bg-white p-0.5 object-contain shrink-0 shadow-md"
              />
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight !text-white leading-tight">
                  Life Planner
                </h1>
                <p className="text-[11px] font-semibold text-amber-200">
                  Swar Yoga • From Breath To Soul
                </p>
              </div>
            </div>
            <p className="text-xs sm:text-sm !text-teal-50/90 mt-2">
              Tasks, Custom Categories, Auto-Ringing Alarms, WhatsApp Reminders, Vision, Action Plan, Goals, Words &amp; Diamond People.
            </p>
          </div>

          <div className="p-6 space-y-5">
            {savedDeviceUser && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                <div className="text-xs font-extrabold text-emerald-950">
                  Saved Account Found on This Device
                </div>
                <div className="text-xs text-emerald-800">
                  Signed in before as <strong>{savedDeviceUser.name || savedDeviceUser.email}</strong> ({savedDeviceUser.email})
                </div>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={async () => {
                    setAuthError('');
                    setAuthBusy(true);
                    try {
                      const ok = await tryAutoLogin();
                      if (!ok) {
                        setAuthError('Could not restore saved session. Please sign in with OTP below.');
                      }
                    } finally {
                      setAuthBusy(false);
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {authBusy ? 'Restoring Saved Data...' : 'Open Saved Account (No OTP Needed)'}
                </button>
              </div>
            )}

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
                    placeholder="000000"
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

  const TASK_PASTEL_THEMES = [
    'bg-[#F0FDFA] hover:bg-[#CCFBF1]/45 border-[#99F6E4]',
    'bg-[#F0F9FF] hover:bg-[#E0F2FE]/60 border-[#BAE6FD]',
    'bg-[#FFFBEB] hover:bg-[#FEF3C7]/60 border-[#FDE68A]',
    'bg-[#FAF5FF] hover:bg-[#F3E8FF]/60 border-[#E9D5FF]',
    'bg-[#FFF1F2] hover:bg-[#FFE4E6]/50 border-[#FECDD3]',
    'bg-[#EEF2FF] hover:bg-[#E0E7FF]/55 border-[#C7D2FE]',
  ];

  // ── MAIN STANDALONE LIFE PLANNER WORKSPACE ──
  const renderTaskCard = (t: PlannerTask, idx = 0) => {
    const cat = categoryMap.get(t.categoryId);
    const isDone = t.status === 'completed';
    const isOverdue = t.status === 'pending' && t.dueDate < todayStr;
    const isExpanded = Boolean(expandedTaskIds[t.id]);
    const pastelCls = TASK_PASTEL_THEMES[idx % TASK_PASTEL_THEMES.length];
    const toggleExpand = () =>
      setExpandedTaskIds((prev) => ({ ...prev, [t.id]: !prev[t.id] }));

    return (
      <div
        key={t.id}
        className={`rounded-2xl border shadow-2xs transition ${
          isDone
            ? 'border-emerald-300 bg-emerald-50/70 opacity-85'
            : isOverdue
            ? 'border-rose-300 bg-[#FFF1F2]/90 hover:bg-[#FFE4E6]/60'
            : pastelCls
        }`}
      >
        {/* Clean Main Line: Green Checkbox | Task Headline | Short Due Date + Green Eye Button */}
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => handleTaskAction(t, isDone ? 'reopen' : 'complete')}
              className={`!p-0 w-5 h-5 rounded-md !border-2 !border-solid flex items-center justify-center shrink-0 transition cursor-pointer ${
                isDone
                  ? '!bg-emerald-600 !border-emerald-600 text-white'
                  : '!bg-white !border-emerald-600 hover:!bg-emerald-50 text-emerald-600/35 hover:text-emerald-700'
              }`}
              aria-label={isDone ? 'Mark task incomplete' : 'Mark task complete'}
              title={isDone ? 'Reopen' : 'Mark Done'}
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </button>

            <button
              type="button"
              onClick={toggleExpand}
              className="!p-0 !bg-transparent !border-0 min-w-0 flex-1 text-left cursor-pointer"
            >
              <span
                className={`block text-xs sm:text-sm font-extrabold break-words ${
                  isDone ? 'line-through text-slate-400' : 'text-slate-900'
                }`}
              >
                {t.title}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {t.dueDate && (
              <button
                type="button"
                onClick={toggleExpand}
                className={`inline-flex items-center gap-1 !px-2 sm:!px-2.5 !py-1 !rounded-lg !border !border-solid shadow-2xs text-[10px] sm:text-[11px] font-bold shrink-0 cursor-pointer ${
                  isOverdue
                    ? '!bg-rose-100 !border-rose-200 text-rose-800'
                    : '!bg-white/95 hover:!bg-white !border-slate-200/80 text-slate-700'
                }`}
              >
                <CalendarDays className={`w-3 h-3 shrink-0 ${isOverdue ? 'text-rose-700' : 'text-teal-700'}`} />
                <span className="sm:hidden">{formatShortDateLabel(t.dueDate)}</span>
                <span className="hidden sm:inline">{t.dueDate}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleExpand}
              title={isExpanded ? 'Minimise details' : 'Open full details'}
              aria-label={isExpanded ? 'Minimise details' : 'Open full details'}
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

        {/* Expanded Full Details (Opens & Minimises on Eye / Headline Click) */}
        {isExpanded && (
          <div className="px-3.5 sm:px-4 pb-3.5 pt-2.5 border-t border-slate-100 space-y-2">
            <div className="flex items-start justify-between gap-2">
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

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTask(t);
                    setTaskModalOpen(true);
                  }}
                  className="!p-1.5 !rounded-xl text-slate-500 hover:text-teal-700 hover:!bg-teal-50 cursor-pointer"
                  title="Edit"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTask(t.id)}
                  className="!p-1.5 !rounded-xl text-slate-400 hover:text-rose-600 hover:!bg-rose-50 cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {t.notes && (
              <p className="text-xs text-slate-600 leading-relaxed break-words">
                {t.notes.replace(/\[Event:[^\]]+\]\s*/g, '')}
              </p>
            )}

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
                      className="accent-emerald-600"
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
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f4f7f9] text-slate-900">
      {/* Desktop / Tablet Sidebar */}
      <aside
        style={{ backgroundColor: '#0f172a', color: '#ffffff' }}
        className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0f172a] text-white border-r border-slate-800"
      >
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src="/icon.png"
                alt="Swar Yoga Life Planner"
                className="w-9 h-9 rounded-full bg-white p-0.5 object-contain shrink-0 shadow-xs"
              />
              <span className="text-lg font-extrabold tracking-tight text-white">Life Planner</span>
            </div>
            <p className="text-[11px] !text-slate-400 mt-1 truncate">{user.email}</p>
          </div>
        </div>

        <div
          role="navigation"
          style={{ backgroundColor: '#0f172a' }}
          className="p-3 space-y-1 flex-1 overflow-y-auto bg-[#0f172a]"
        >
          {(
            [
              { key: 'today', id: 'today' as ActiveTab, label: t('nav.home'), icon: Home },
              { key: 'tasks', id: 'tasks' as ActiveTab, label: 'My Today', icon: Sunrise },
              { key: 'growth', id: 'growth' as ActiveTab, label: 'My Growth', icon: TrendingUp },
              { key: 'journal', id: 'journal' as ActiveTab, label: t('nav.journal'), icon: NotebookPen },
              { key: 'clock', id: 'clock' as ActiveTab, label: t('nav.clock'), icon: Timer },
              { key: 'calendar', id: 'calendar' as ActiveTab, label: t('nav.calendar'), icon: CalendarDays },
              { key: 'events', id: 'events' as ActiveTab, label: t('nav.events'), icon: Calendar },
              { key: 'vision_plan', id: 'vision_plan' as ActiveTab, label: t('nav.visionPlan'), icon: Target },
              {
                key: 'my_words',
                id: 'words_diamond' as ActiveTab,
                wordsSub: 'word' as const,
                label: t('nav.myWords'),
                icon: BookOpen,
              },
              {
                key: 'my_diamond_people',
                id: 'words_diamond' as ActiveTab,
                wordsSub: 'diamond_person' as const,
                label: t('nav.myDiamondPeople'),
                icon: Gem,
              },
              { key: 'accounts', id: 'accounts' as ActiveTab, label: t('nav.accounts'), icon: Wallet },
              { key: 'settings', id: 'settings' as ActiveTab, label: t('nav.settings'), icon: Settings },
            ]
          ).map((nav) => {
            const Icon = nav.icon;
            const active =
              nav.id === 'words_diamond'
                ? activeTab === 'words_diamond' && wordsSubView === nav.wordsSub
                : activeTab === nav.id;
            return (
              <button
                key={nav.key}
                type="button"
                onClick={() =>
                  navigateTo(nav.id, nav.wordsSub ? { wordsSub: nav.wordsSub } : undefined)
                }
                style={{ color: active ? '#ffffff' : '#e2e8f0' }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active ? 'bg-teal-600 shadow-md' : 'hover:bg-slate-800/80'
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
                onClick={() => openCategoryManager('task')}
                className="text-teal-400 hover:text-teal-300 flex items-center gap-1 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" /> Add / Edit
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedCategoryId('all');
                setTaskHubOpen(true);
                if (activeTab !== 'today' && activeTab !== 'tasks') {
                  navigateTo('tasks');
                }
              }}
              style={{ color: selectedCategoryId === 'all' ? '#ffffff' : '#e2e8f0' }}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer ${
                selectedCategoryId === 'all' ? 'bg-white/15' : 'hover:bg-white/5'
              }`}
            >
              <span>📋 All Categories</span>
              <span className="text-[11px] opacity-75">{tasks.length}</span>
            </button>

            {taskCategories.map((cat) => (
              <div key={cat.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId(cat.id);
                    setTaskHubOpen(true);
                    if (activeTab !== 'today' && activeTab !== 'tasks') {
                      navigateTo('tasks');
                    }
                  }}
                  style={{ color: selectedCategoryId === cat.id ? '#ffffff' : '#e2e8f0' }}
                  className={`flex-1 min-w-0 text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer ${
                    selectedCategoryId === cat.id ? 'bg-white/15' : 'hover:bg-white/5'
                  }`}
                >
                  <span className="truncate">
                    {cat.icon} {cat.name}
                  </span>
                  <span className="text-[11px] opacity-75 ml-1">
                    {tasks.filter((t) => t.categoryId === cat.id && t.status === 'pending').length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openCategoryManager('task')}
                  className="opacity-60 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-teal-300 cursor-pointer"
                  title="Edit category"
                >
                  <Edit2 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="opacity-60 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                  title="Delete category"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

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

      {/* Mobile Fixed 2-Row Top Header (Non-movable) */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-40 shadow-md">
        {/* Line 1: Green/Teal Strip — Menu + Home + Back (left) | Life Planner + Logo (right) */}
        <div
          className="px-3 py-2 flex items-center justify-between gap-2 text-white"
          style={{ backgroundColor: '#166235' }}
        >
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              title="Menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4 stroke-[2.5]" /> : <Menu className="w-4 h-4 stroke-[2.5]" />}
            </button>

            <button
              type="button"
              onClick={() => navigateTo('today')}
              className={`p-2 rounded-full transition cursor-pointer ${
                activeTab === 'today' ? 'bg-white text-emerald-900' : 'bg-white/20 text-white hover:bg-white/30'
              }`}
              aria-label="Home"
              title="Home"
            >
              <Home className="w-4 h-4" />
            </button>

            {activeTab !== 'today' && (
              <button
                type="button"
                onClick={goBack}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-bold cursor-pointer"
                aria-label="Back"
              >
                <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Back</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigateTo('today')}
            className="flex items-center gap-2 min-w-0 text-right cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-sm font-extrabold leading-tight truncate text-white">Life Planner</div>
              <div className="text-[9px] font-semibold leading-tight text-amber-300 truncate">
                From Breath To Soul
              </div>
            </div>
            <img
              src="/icon.png"
              alt="Swar Yoga Life Planner"
              className="w-8 h-8 rounded-full bg-white p-0.5 object-contain shrink-0 shadow-xs"
            />
          </button>
        </div>

        {/* Line 2: Compact Symbolic Quick Row — My Today | Journal | Vision | Clock | Growth | + Task */}
        <div className="bg-white border-b border-slate-200 px-1.5 py-1.5 grid grid-cols-6 gap-1 items-center">
          <button
            type="button"
            onClick={() => {
              setTaskHubOpen(false);
              navigateTo('tasks', { myTodaySub: 'cards' });
            }}
            className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl border text-[9px] font-bold transition cursor-pointer ${
              activeTab === 'tasks'
                ? 'border-teal-500 bg-teal-50 text-teal-900'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Bell className="w-3.5 h-3.5 text-teal-600 mb-0.5" />
            <span className="truncate leading-none">My Today</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('journal')}
            className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl border text-[9px] font-bold transition cursor-pointer ${
              activeTab === 'journal'
                ? 'border-violet-500 bg-violet-50 text-violet-900'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <NotebookPen className="w-3.5 h-3.5 text-violet-700 mb-0.5" />
            <span className="truncate leading-none">{t('mob.journal')}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('vision_plan', { visionSub: 'vision' })}
            className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl border text-[9px] font-bold transition cursor-pointer ${
              activeTab === 'vision_plan'
                ? 'border-purple-500 bg-purple-50 text-purple-900'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Target className="w-3.5 h-3.5 text-purple-600 mb-0.5" />
            <span className="truncate leading-none">{t('mob.vision')}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('clock')}
            className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl border text-[9px] font-bold transition cursor-pointer ${
              activeTab === 'clock'
                ? 'border-cyan-500 bg-cyan-50 text-cyan-900'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <Timer className="w-3.5 h-3.5 text-cyan-700 mb-0.5" />
            <span className="truncate leading-none">{t('mob.clock')}</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('growth')}
            className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl border text-[9px] font-bold transition cursor-pointer ${
              activeTab === 'growth'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-emerald-700 mb-0.5" />
            <span className="truncate leading-none">Growth</span>
          </button>

          <button
            type="button"
            onClick={() => openNewTaskModal()}
            className="flex flex-col items-center justify-center py-1 px-0.5 rounded-xl bg-gradient-to-r from-[#0f766e] to-[#166235] text-white shadow-md text-[9px] font-extrabold active:scale-95 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3] mb-0.5" />
            <span className="truncate leading-none">+ Task</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-72 pt-[108px] pb-20 lg:pt-0 lg:pb-10">
        {/* Desktop Header */}
        <header className="hidden lg:flex sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 py-3.5 items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 leading-tight">
              {activeTab === 'today'
                ? t('hdr.today')
                : activeTab === 'day_plan'
                ? t('hdr.dayPlan')
                : activeTab === 'journal'
                ? t('hdr.journal')
                : activeTab === 'clock'
                ? t('hdr.clock')
                : activeTab === 'tasks'
                ? 'My Today'
                : activeTab === 'growth'
                ? 'My Growth'
                : activeTab === 'calendar'
                ? t('hdr.calendar')
                : activeTab === 'events'
                ? t('hdr.events')
                : activeTab === 'vision_plan'
                ? t('hdr.visionPlan')
                : activeTab === 'words_diamond'
                ? wordsSubView === 'diamond_person'
                  ? t('hdr.myDiamondPeople')
                  : t('hdr.myWords')
                : activeTab === 'accounts'
                ? t('hdr.accounts')
                : t('hdr.settings')}
            </h1>
            <p className="text-[11px] !text-slate-500">
              Signed in as {user.name || user.email} • WhatsApp: +{user.phone}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {androidExactReady === true ? (
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold"
                title="Exact background alarms are permitted on this Android device"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{t('alarm.androidReady')}</span>
              </span>
            ) : androidExactReady === false ? (
              <button
                type="button"
                onClick={() => (window as any).LifePlannerAlarm?.openExactAlarmSettings?.()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-xs font-extrabold cursor-pointer"
              >
                <AlarmClock className="w-3.5 h-3.5" /> {t('alarm.needsPermission')}
              </button>
            ) : notifPerm === 'granted' ? (
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-[11px] font-bold"
                title="Browser notifications active. For closed-screen ringing on mobile, use the Android app."
              >
                <span className="w-2 h-2 rounded-full bg-sky-500" />
                <span>{t('alarm.browserReady')}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  const p = await requestBrowserNotificationPermission();
                  setNotifPerm(p);
                  showToast(p === 'granted' ? 'Notifications enabled!' : `Notification status: ${p}`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" /> {t('btn.enableAlerts')}
              </button>
            )}

            <button
              type="button"
              onClick={() => openNewTaskModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f766e] hover:bg-[#065f46] text-white text-sm font-extrabold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>{t('btn.addTask')}</span>
            </button>
          </div>
        </header>

        <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
          {loadingData && (
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700">
              <Loader2 className="w-4 h-4 animate-spin" /> Syncing with Bunny DB...
            </div>
          )}

          {/* Mobile Compact 1-Line Category Dropdown Bar */}
          {(activeTab === 'today' || activeTab === 'tasks') && (
            <div className="lg:hidden flex items-center gap-1.5">
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                aria-label="Filter by category"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-slate-800 shadow-xs"
              >
                <option value="all">📋 All Categories ({tasks.length})</option>
                {taskCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.icon} {cat.name} ({tasks.filter((t) => t.categoryId === cat.id && t.status === 'pending').length})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => openCategoryManager('task')}
                className="px-2.5 py-2 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-[11px] font-extrabold shrink-0 flex items-center gap-1 cursor-pointer"
                title="Add, Edit or Delete Categories"
              >
                <Tag className="w-3.5 h-3.5" />
                <span>Manage</span>
              </button>

              {activeTab === 'tasks' && (
                <select
                  value={taskFilter}
                  onChange={(e) => setTaskFilter(e.target.value as TaskViewFilter)}
                  aria-label="Task status filter"
                  className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-teal-800 shadow-xs shrink-0"
                >
                  <option value="due_today">Due Today</option>
                  <option value="pending">Pending</option>
                  <option value="overdue">Overdue</option>
                  <option value="repeating">Repeating</option>
                  <option value="completed">Completed</option>
                  <option value="all">All</option>
                </select>
              )}
            </div>
          )}

          {/* TODAY HOME DASHBOARD VIEW — Separate Mobile App Look vs Spacious Web Workspace */}
          {activeTab === 'today' && (() => {
            const powerWordBanner = dailyWord ? (() => {
              const wordDone = dailyWord.data?.status === 'done';
              return (
                <div className="rounded-3xl bg-gradient-to-r from-[#0f766e] to-[#065f46] text-white p-4 sm:p-5 shadow-sm flex items-start sm:items-center justify-between gap-3 h-full">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleSavePlannerItem({
                          id: dailyWord.id,
                          itemType: 'word',
                          title: dailyWord.title,
                          category: dailyWord.category,
                          data: {
                            ...(dailyWord.data || {}),
                            status: wordDone ? 'pending' : 'done',
                          },
                        })
                      }
                      style={{
                        width: '24px',
                        height: '24px',
                        minWidth: '24px',
                        minHeight: '24px',
                        padding: 0,
                        borderRadius: '6px',
                        border: '2px solid #ffffff',
                        backgroundColor: wordDone ? '#10b981' : 'rgba(255,255,255,0.15)',
                        color: wordDone ? '#ffffff' : 'rgba(255,255,255,0.45)',
                      }}
                      className="mt-0.5 flex items-center justify-center shrink-0 cursor-pointer transition"
                      aria-label={wordDone ? 'Reopen Power Word' : 'Complete Power Word'}
                      title={wordDone ? 'Mark Pending' : 'Mark Done'}
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> Today&apos;s Power Word
                      </span>
                      <p
                        className={`text-sm sm:text-base font-bold !text-white mt-0.5 break-words ${
                          wordDone ? 'line-through opacity-75' : ''
                        }`}
                      >
                        {dailyWord.title}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => navigateTo('words_diamond', { wordsSub: 'word' })}
                      className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                      title="Edit Power Word"
                      aria-label="Edit Power Word"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePlannerItem(dailyWord.id)}
                      className="p-2 rounded-xl bg-white/15 hover:bg-rose-500 text-white cursor-pointer"
                      title="Delete Power Word"
                      aria-label="Delete Power Word"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })() : (
              <div className="rounded-3xl bg-gradient-to-r from-[#0f766e] to-[#065f46] text-white p-5 shadow-sm flex items-center justify-between gap-3 h-full">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                    Swar Yoga Life Planner
                  </span>
                  <h2 className="text-lg font-extrabold !text-white mt-0.5">
                    Namaste, {user.name || 'Friend'}
                  </h2>
                  <p className="text-xs !text-teal-100 mt-0.5">
                    Plan your breath, tasks, vision, journal, and accounts cleanly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openNewTaskModal(todayStr)}
                  className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow-xs cursor-pointer shrink-0"
                >
                  + New Task
                </button>
              </div>
            );

            const growthPreview = computeMyGrowthSnapshot({
              period: 'this_month',
              todayStr,
              tasks,
              items,
              accBanks,
              accTransactions,
              accHoldings,
            });

            const homeCards = [
              {
                key: 'my_today',
                title: 'My Today',
                subtitle: 'Alerts, 24h Day Plan & Routine',
                webDesc: 'Manage due alarms, your 24-hour Day Plan, Week, Month & Year progress.',
                badge: `${todayAndOverdueTasks.length} due • ${dashboardCounts.dayPlan} plan`,
                icon: Sunrise,
                cardCls: 'bg-gradient-to-br from-[#ECFDF5] to-[#FEF3C7]/75 hover:from-[#D1FAE5]/70 hover:to-[#FDE68A]/70 border-[#A7F3D0]',
                iconCls: 'text-teal-700',
                badgeCls: 'bg-emerald-100 text-emerald-900 border-emerald-200',
                onClick: () => {
                  setTaskHubOpen(false);
                  navigateTo('tasks', { myTodaySub: 'cards' });
                },
              },
              {
                key: 'my_growth',
                title: 'My Growth',
                subtitle: 'Life Score, Wheel & Report',
                webDesc: 'Life Score (0–100), Wheel of Life radar, milestones, achievements & PDF.',
                badge: `${growthPreview.lifeScore.score}/100`,
                icon: TrendingUp,
                cardCls: 'bg-gradient-to-br from-[#F0FDF4] to-[#E0F2FE]/80 hover:from-[#DCFCE7] hover:to-[#BAE6FD]/70 border-[#86EFAC]',
                iconCls: 'text-emerald-700',
                badgeCls: 'bg-teal-100 text-teal-950 border-teal-200',
                onClick: () => navigateTo('growth'),
              },
              {
                key: 'clock',
                title: t('home.clockTitle'),
                subtitle: t('home.clockSub'),
                webDesc: 'Pranayama ratio pacer with 10 sounds, Meditation, Timer & Stopwatch.',
                badge:
                  dashboardCounts.clockPresets > 0
                    ? `${dashboardCounts.clockPresets} saved`
                    : t('clock.pranayama'),
                icon: Timer,
                cardCls: 'bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 border-[#BFDBFE]',
                iconCls: 'text-blue-600',
                badgeCls: 'bg-blue-100 text-blue-900 border-blue-200',
                onClick: () => navigateTo('clock'),
              },
              {
                key: 'journal',
                title: t('home.journalTitle'),
                subtitle: t('home.journalSub'),
                webDesc: 'Record personal thoughts, ideas, good & new habits, and rich notebook notes.',
                badge: `${dashboardCounts.journal} ${dashboardCounts.journal === 1 ? 'entry' : 'entries'}`,
                icon: NotebookPen,
                cardCls: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 border-[#E9D5FF]',
                iconCls: 'text-purple-700',
                badgeCls: 'bg-purple-100 text-purple-900 border-purple-200',
                onClick: () => navigateTo('journal'),
              },
              {
                key: 'calendar',
                title: t('home.calendarTitle'),
                subtitle: t('home.calendarSub'),
                webDesc: 'Tap any calendar date to view or schedule tasks, events, and expenses.',
                badge: `${nextWeekTasks.length} week`,
                icon: CalendarDays,
                cardCls: 'bg-[#ECFEFF] hover:bg-[#CFFAFE]/75 border-[#A5F3FC]',
                iconCls: 'text-cyan-700',
                badgeCls: 'bg-cyan-100 text-cyan-900 border-cyan-200',
                onClick: () => navigateTo('calendar'),
              },
              {
                key: 'events',
                title: t('home.eventsTitle'),
                subtitle: t('home.eventsSub'),
                webDesc: 'Keep meetings, birthdays, and special events with times and images.',
                badge: `${dashboardCounts.event} ${dashboardCounts.event === 1 ? 'event' : 'events'}`,
                icon: Calendar,
                cardCls: 'bg-[#F0F9FF] hover:bg-[#E0F2FE]/80 border-[#BAE6FD]',
                iconCls: 'text-sky-700',
                badgeCls: 'bg-sky-100 text-sky-900 border-sky-200',
                onClick: () => navigateTo('events'),
              },
              {
                key: 'my_words',
                title: t('home.wordsTitle'),
                subtitle: t('home.wordsSub'),
                webDesc: 'Stay aligned with your daily Power Words, promises, and personal vows.',
                badge: `${dashboardCounts.words} ${dashboardCounts.words === 1 ? 'word' : 'words'}`,
                icon: BookOpen,
                cardCls: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]/80 border-[#FECDD3]',
                iconCls: 'text-rose-600',
                badgeCls: 'bg-rose-100 text-rose-900 border-rose-200',
                onClick: () => navigateTo('words_diamond', { wordsSub: 'word' }),
              },
              {
                key: 'my_diamond_people',
                title: t('home.diamondTitle'),
                subtitle: t('home.diamondSub'),
                webDesc: 'Nurture your inner circle, mentors, family, and VIP connections.',
                badge: `${dashboardCounts.diamondPeople} VIP`,
                icon: Gem,
                cardCls: 'bg-[#FFF7ED] hover:bg-[#FFEDD5]/80 border-[#FED7AA]',
                iconCls: 'text-orange-600',
                badgeCls: 'bg-orange-100 text-orange-900 border-orange-200',
                onClick: () => navigateTo('words_diamond', { wordsSub: 'diamond_person' }),
              },
              {
                key: 'accounts',
                title: t('home.accountsTitle'),
                subtitle: t('home.accountsSub'),
                webDesc: 'Track bank balances, income, expenses, budgets, and net worth statements.',
                badge: 'Finance',
                icon: Wallet,
                cardCls: 'bg-[#DCFCE7]/85 hover:bg-[#BBF7D0]/75 border-[#86EFAC]',
                iconCls: 'text-emerald-800',
                badgeCls: 'bg-emerald-100 text-emerald-900 border-emerald-300',
                onClick: () => navigateTo('accounts'),
              },
            ] as const;

            const dailyRhythmBar = (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleRestoreRhythm('morning')}
                  className="rounded-2xl border border-amber-200 bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7]/80 hover:from-[#FEF3C7] hover:to-[#FDE68A]/70 px-3.5 py-2.5 text-left transition cursor-pointer flex items-center justify-between gap-2 shadow-2xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                      <Sun className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        Today&apos;s Highlights
                      </div>
                      <div className="text-[10px] font-semibold text-amber-800 truncate">
                        Auto 7:00–11:00 AM
                      </div>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleRestoreRhythm('evening')}
                  className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-[#EEF2FF] to-[#E0E7FF]/80 hover:from-[#E0E7FF] hover:to-[#C7D2FE]/70 px-3.5 py-2.5 text-left transition cursor-pointer flex items-center justify-between gap-2 shadow-2xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                      <Moon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        Night Review &amp; Weekly PDF
                      </div>
                      <div className="text-[10px] font-semibold text-indigo-800 truncate">
                        Auto 7:00–11:30 PM
                      </div>
                    </div>
                  </div>
                  <BarChart3 className="w-4 h-4 text-indigo-600 shrink-0 hidden sm:block" />
                </button>
              </div>
            );

            return (
              <>
                {/* 1. MOBILE LOOK (< md): Clean 2-Column Pastel Card Dashboard */}
                <div className="md:hidden space-y-4">
                  {dailyWord && powerWordBanner}
                  {dailyRhythmBar}
                  <div className="grid grid-cols-2 gap-3">
                    {homeCards.map((card) => {
                      const CardIcon = card.icon;
                      return (
                        <button
                          key={card.key}
                          type="button"
                          onClick={card.onClick}
                          className={`rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 ${card.cardCls}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <CardIcon className={`w-6 h-6 shrink-0 ${card.iconCls}`} />
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0 ${card.badgeCls}`}
                            >
                              {card.badge}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-extrabold text-slate-900 truncate">
                              {card.title}
                            </h3>
                            <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">
                              {card.subtitle}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. DESKTOP / TABLET / LAPTOP WEB LOOK (hidden md:block): Clean Hero + 8 Pastel Hub Cards */}
                <div className="hidden md:block space-y-6">
                  {/* Top Banner: Today's Power Word or Welcome Hero */}
                  {powerWordBanner}

                  {dailyRhythmBar}

                  {/* Large Spacious Pastel Hub Cards (2x4 balanced rows for all 8 cards on web) */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
                    {homeCards.map((card) => {
                      const CardIcon = card.icon;
                      return (
                        <button
                          key={card.key}
                          type="button"
                          onClick={card.onClick}
                          className={`group min-h-[164px] rounded-3xl border p-5 lg:p-6 text-left transition hover:shadow-md active:scale-[0.99] shadow-2xs cursor-pointer flex flex-col justify-between gap-4 ${card.cardCls}`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-white/85 border border-white shadow-2xs flex items-center justify-center shrink-0">
                              <CardIcon className={`w-6 h-6 ${card.iconCls}`} />
                            </div>
                            <span
                              className={`px-3 py-1 rounded-full border text-xs font-extrabold shrink-0 ${card.badgeCls}`}
                            >
                              {card.badge}
                            </span>
                          </div>
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-base lg:text-lg font-extrabold text-slate-900">
                                {card.title}
                              </h3>
                              <span className="text-xs font-bold text-slate-500 group-hover:translate-x-0.5 transition">
                                Open →
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                              {card.webDesc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            );
          })()}

          {/* MY TODAY DASHBOARD (Unified Alerts + 24h Day Plan Card + Week/Month/Year Header) */}
          {activeTab === 'tasks' && (() => {
            const pendingCount = tasks.filter((t) => t.status === 'pending').length;
            const repeatingCount = tasks.filter((t) => t.repeatType !== 'once').length;
            const completedCount = tasks.filter((t) => t.status === 'completed').length;
            const allCount = tasks.length;
            const dayPlanCount = items.filter((i) => i.itemType === 'day_plan').length;

            const alertFilterLabel =
              taskFilter === 'due_today'
                ? 'Due Today'
                : taskFilter === 'next_week'
                ? 'Next 7 Days'
                : taskFilter === 'overdue'
                ? 'Overdue Alarms'
                : taskFilter === 'pending'
                ? 'All Pending'
                : taskFilter === 'repeating'
                ? 'Repeating Alerts'
                : taskFilter === 'completed'
                ? 'Completed'
                : 'All Tasks & Alerts';

            const subHeading =
              myTodaySubView === 'day_plan_24h'
                ? 'Day Plan (24 Hours)'
                : myTodaySubView === 'week'
                ? 'This Week'
                : myTodaySubView === 'month'
                ? 'This Month'
                : myTodaySubView === 'year'
                ? 'This Year'
                : myTodaySubView === 'task_list'
                ? alertFilterLabel
                : 'My Today';

            return (
            <div className="space-y-4">
              {myTodaySubView === 'day_plan_24h' ? (
                <PlannerDayPlanSection
                  token={token}
                  items={items}
                  categories={categories}
                  tasks={tasks}
                  accTransactions={accTransactions}
                  accHoldings={accHoldings}
                  accBanks={accBanks}
                  compact24hMode
                  onBack={() => setMyTodaySubView('cards')}
                  onSaveItem={handleSavePlannerItem}
                  onDeleteItem={handleDeletePlannerItem}
                  onSaveTask={handleSaveTask}
                  onTaskAction={(task, action) => handleTaskAction(task, action)}
                  onOpenNewTask={(date, mode) => openNewTaskModal(date, mode)}
                  onNavigateTab={(tab, opts) => navigateTo(tab, opts)}
                />
              ) : (
                <>
                  {/* Slim Header Row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {myTodaySubView !== 'cards' && (
                        <button
                          type="button"
                          onClick={() => {
                            setTaskHubOpen(false);
                            setMyTodaySubView('cards');
                          }}
                          className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                          title="Back to My Today"
                          aria-label="Back to My Today"
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                      )}
                      <div className="min-w-0">
                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                          {subHeading}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                          {myTodaySubView === 'cards'
                            ? 'Alarms, 24h Day Plan & Reminders'
                            : myTodaySubView === 'task_list'
                            ? `${filteredTasks.length} alert${filteredTasks.length === 1 ? '' : 's'} shown`
                            : 'Tap active tab or ← to return to My Today cards'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openNewTaskModal(todayStr)}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold shadow-xs cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>

                  {/* ONLY 3 Header Buttons: Week | Month | Year */}
                  {myTodaySubView !== 'task_list' && (
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'week', label: '📆 Week', cls: 'bg-[#F0F9FF] border-[#BAE6FD] text-sky-900 hover:bg-[#E0F2FE]' },
                          { id: 'month', label: '🗓️ Month', cls: 'bg-[#FFFBEB] border-[#FDE68A] text-amber-900 hover:bg-[#FEF3C7]' },
                          { id: 'year', label: '🎯 Year', cls: 'bg-[#FAF5FF] border-[#E9D5FF] text-purple-900 hover:bg-[#F3E8FF]' },
                        ] as const
                      ).map((b) => {
                        const active = myTodaySubView === b.id;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setMyTodaySubView((prev) => (prev === b.id ? 'cards' : b.id))}
                            className={`py-2 px-2 rounded-2xl border text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                              active
                                ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                                : b.cls
                            }`}
                          >
                            {b.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Default Minimized View: Exact 6 Pastel Cards (Day Plan replaces Next 7 Days!) */}
                  {myTodaySubView === 'cards' && (
                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                      {[
                        {
                          k: 'due_today' as const,
                          label: 'Due Today',
                          sub: 'Today & active alarms',
                          count: todayAndOverdueTasks.length,
                          icon: AlarmClock,
                          cardCls: 'bg-[#F0FDFA] hover:bg-[#CCFBF1]/70 border-[#99F6E4]',
                          iconCls: 'text-teal-700',
                          badgeCls: 'bg-teal-100 text-teal-900 border-teal-200',
                        },
                        {
                          k: 'day_plan_card' as const,
                          label: 'Day Plan',
                          sub: '24-hour time & list',
                          count: dayPlanCount,
                          icon: CalendarDays,
                          cardCls: 'bg-[#F0F9FF] hover:bg-[#E0F2FE]/80 border-[#BAE6FD]',
                          iconCls: 'text-sky-700',
                          badgeCls: 'bg-sky-100 text-sky-900 border-sky-200',
                        },
                        {
                          k: 'overdue' as const,
                          label: 'Overdue',
                          sub: 'Missed reminders',
                          count: overduePendingTasks.length,
                          icon: Bell,
                          cardCls: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]/80 border-[#FECDD3]',
                          iconCls: 'text-rose-600',
                          badgeCls: 'bg-rose-100 text-rose-900 border-rose-200',
                        },
                        {
                          k: 'pending' as const,
                          label: 'Pending',
                          sub: 'All open tasks',
                          count: pendingCount,
                          icon: Clock,
                          cardCls: 'bg-[#FEF3C7]/80 hover:bg-[#FDE68A]/70 border-[#FDE68A]',
                          iconCls: 'text-amber-600',
                          badgeCls: 'bg-amber-100 text-amber-900 border-amber-200',
                        },
                        {
                          k: 'repeating' as const,
                          label: 'Repeating',
                          sub: 'Daily & weekly alerts',
                          count: repeatingCount,
                          icon: Repeat,
                          cardCls: 'bg-[#EEF2FF] hover:bg-[#E0E7FF]/80 border-[#C7D2FE]',
                          iconCls: 'text-indigo-700',
                          badgeCls: 'bg-indigo-100 text-indigo-900 border-indigo-200',
                        },
                        {
                          k: 'completed' as const,
                          label: 'Completed',
                          sub: `${allCount} total tasks`,
                          count: completedCount,
                          icon: CheckCircle2,
                          cardCls: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0]',
                          iconCls: 'text-emerald-700',
                          badgeCls: 'bg-emerald-100 text-emerald-900 border-emerald-200',
                        },
                      ].map((c) => {
                        const CIcon = c.icon;
                        return (
                          <button
                            key={c.k}
                            type="button"
                            onClick={() => {
                              if (c.k === 'day_plan_card') {
                                setMyTodaySubView('day_plan_24h');
                              } else {
                                setTaskFilter(c.k);
                                setTaskHubOpen(true);
                                setMyTodaySubView('task_list');
                              }
                            }}
                            className={`rounded-2xl sm:rounded-3xl border p-3.5 text-left transition hover:shadow-sm active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2 ${c.cardCls}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <CIcon className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 ${c.iconCls}`} />
                              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0 ${c.badgeCls}`}>
                                {c.count}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">{c.label}</div>
                              <div className="text-[10px] sm:text-[11px] font-medium text-slate-600 truncate">{c.sub}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Week / Month / Year Drill-Down Views */}
                  {(myTodaySubView === 'week' || myTodaySubView === 'month' || myTodaySubView === 'year') && (
                    <PlannerPhase2Hub
                      activeTab={myTodaySubView}
                      selectedDate={todayStr}
                      todayStr={todayStr}
                      dayPlanDone={0}
                      dayPlanTotal={dayPlanCount}
                      items={items}
                      tasks={tasks}
                      accTransactions={accTransactions}
                      accHoldings={accHoldings}
                      accBanks={accBanks}
                      categories={categories}
                      onSaveItem={handleSavePlannerItem}
                      onTaskAction={(task, action) => handleTaskAction(task, action)}
                      onOpenNewTask={(date, mode) => openNewTaskModal(date, mode)}
                      onNavigateTab={(tab, opts) => navigateTo(tab, opts)}
                    />
                  )}

                  {/* Filtered Task List Details (Shown Only After Clicking an Alert Card!) */}
                  {myTodaySubView === 'task_list' && (
                    <>
                      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                        <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap min-w-0 flex-1 pb-0.5 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                          {(
                            [
                              { k: 'due_today', l: `${t('filter.dueToday')} (${todayAndOverdueTasks.length})` },
                              { k: 'next_week', l: `${t('filter.nextWeek')} (${nextWeekTasks.length})` },
                              { k: 'pending', l: t('filter.pending') },
                              { k: 'overdue', l: `${t('filter.overdue')} (${overduePendingTasks.length})` },
                              { k: 'repeating', l: t('filter.repeating') },
                              { k: 'completed', l: t('filter.completed') },
                              { k: 'all', l: t('filter.all') },
                            ] as Array<{ k: TaskViewFilter; l: string }>
                          ).map((f) => (
                            <button
                              key={f.k}
                              type="button"
                              onClick={() => setTaskFilter(f.k)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap transition ${
                                taskFilter === f.k ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                              }`}
                            >
                              {f.l}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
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
                            No alerts or tasks match these filters.
                          </div>
                        ) : (
                          filteredTasks.map((tk, idx) => renderTaskCard(tk, idx))
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
            );
          })()}

          {/* MY GROWTH MODULE (LIFE SCORE, 8 CARDS, WHEEL OF LIFE, MILESTONES, ACHIEVEMENTS & PDF) */}
          {activeTab === 'growth' && (
            <PlannerMyGrowthSection
              token={token || ''}
              userName={user.name || user.email}
              todayStr={todayStr}
              tasks={tasks}
              items={items}
              accBanks={accBanks}
              accTransactions={accTransactions}
              accHoldings={accHoldings}
              onSaveItem={handleSavePlannerItem}
              onDeleteItem={handleDeletePlannerItem}
              onNavigateTab={(tab, opts) => navigateTo(tab, opts)}
              onShowToast={showToast}
            />
          )}

          {/* MONTH CALENDAR VIEW */}
          {activeTab === 'calendar' && (
            <PlannerMonthCalendar
              tasks={tasks}
              items={items}
              categories={taskCategories}
              accTransactions={accTransactions}
              accHoldings={accHoldings}
              onTaskAction={(task, action) => handleTaskAction(task, action)}
              onOpenTaskCreator={(date, mode) => openNewTaskModal(date, mode)}
              onOpenEventCreator={(date) => {
                setEventPrefillDate(date);
                setEventAutoOpenKey((k) => k + 1);
                navigateTo('events');
              }}
              onOpenExpenseCreator={(date) => {
                setAccExpenseDate(date);
                setAccExpenseOpenKey((k) => k + 1);
                navigateTo('accounts');
              }}
              onSaveItem={handleSavePlannerItem}
              onSaveTask={handleSaveTask}
            />
          )}

          {/* SADHANA CLOCK (PRANAYAMA, MEDITATION & STOPWATCH) */}
          {activeTab === 'clock' && (
            <PlannerClockSection
              userId={user.id}
              items={items}
              onSaveItem={handleSavePlannerItem}
              onDeleteItem={handleDeletePlannerItem}
            />
          )}

          {/* MY JOURNAL MODULE (THOUGHTS, IDEAS, HABITS & NOTEBOOK) */}
          {activeTab === 'journal' && (
            <PlannerJournalSection
              userId={user.id}
              token={token}
              items={items}
              onBackHome={() => navigateTo('today')}
              onSaveItem={handleSavePlannerItem}
              onDeleteItem={handleDeletePlannerItem}
            />
          )}

          {/* EVENTS VIEW (Classic Life Planner Events) */}
          {activeTab === 'events' && (
            <PlannerEventsSection
              token={token}
              items={items}
              categories={categories}
              tasks={tasks}
              prefillDate={eventPrefillDate}
              autoOpenKey={eventAutoOpenKey}
              onSaveItem={handleSavePlannerItem}
              onDeleteItem={handleDeletePlannerItem}
              onSaveTask={handleSaveTask}
              onOpenCategoryManager={openCategoryManager}
            />
          )}

          {/* VISION, ACTION PLAN & GOALS */}
          {activeTab === 'vision_plan' && (
            <VisionAndPowerSections
              section="vision_plan"
              visionSubView={visionSubView}
              token={token}
              items={items}
              categories={categories}
              tasks={tasks}
              onSaveItem={handleSavePlannerItem}
              onDeleteItem={handleDeletePlannerItem}
              onSaveTask={handleSaveTask}
              onTaskAction={(task, action) => handleTaskAction(task, action)}
              onDeleteTask={handleDeleteTask}
              onOpenCategoryManager={openCategoryManager}
            />
          )}

          {/* WORDS & DIAMOND PEOPLE */}
          {activeTab === 'words_diamond' && (
            <VisionAndPowerSections
              section="words_diamond"
              wordsSubView={wordsSubView}
              token={token}
              items={items}
              categories={categories}
              tasks={tasks}
              onSaveItem={handleSavePlannerItem}
              onDeleteItem={handleDeletePlannerItem}
              onSaveTask={handleSaveTask}
              onTaskAction={(task, action) => handleTaskAction(task, action)}
              onDeleteTask={handleDeleteTask}
              onOpenCategoryManager={openCategoryManager}
            />
          )}

          {/* ACCOUNTS, INCOME/EXPENSE, P&L & BALANCE SHEET */}
          {activeTab === 'accounts' && (
            <PlannerAccountsSection
              token={token}
              openMastersKey={accMastersOpenKey}
              openExpenseKey={accExpenseOpenKey}
              expensePrefillDate={accExpenseDate}
              onShowToast={showToast}
              onCreateEmiReminder={async ({ title, dueDate }) => {
                const financeCat =
                  taskCategories.find((c) => c.name.toLowerCase().includes('finance')) || taskCategories[0];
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

          {/* SETTINGS DASHBOARD (6 Pastel Cards + Button/Card-Triggered Popups) */}
          {activeTab === 'settings' && (
            <div className="space-y-4 max-w-3xl">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">{t('set.title')}</h2>
                  <p className="text-[11px] sm:text-xs text-slate-500">
                    {t('set.subtitle')}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold shrink-0">
                  ✓ {t('set.autoUpdateActive')}
                </span>
              </div>

              {/* Pastel Dashboard Cards (Profile, Language, Categories, Alarm, Update, Import, Sign Out) */}
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 bg-[#F0FDFA] hover:bg-[#CCFBF1]/70 border-[#99F6E4]"
                >
                  <User className="w-6 h-6 text-teal-700" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">{t('set.profile')}</h3>
                    <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">
                      {user.name || 'Name, phone & alerts'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setLanguageModalOpen(true)}
                  className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 bg-[#ECFEFF] hover:bg-[#CFFAFE]/75 border-[#A5F3FC]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Globe className="w-6 h-6 text-cyan-700" />
                    <span className="px-2 py-0.5 rounded-full bg-white/90 border border-cyan-200 text-[10px] font-extrabold text-cyan-900 uppercase">
                      {currentLanguage.code}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">{t('set.language')}</h3>
                    <p className="text-[11px] font-semibold text-cyan-900 truncate mt-0.5">
                      {currentLanguage.nativeName} ({currentLanguage.englishName})
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openCategoryManager('task')}
                  className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 bg-[#FEF3C7]/80 hover:bg-[#FDE68A]/70 border-[#FDE68A]"
                >
                  <Tag className="w-6 h-6 text-amber-600" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">{t('set.categories')}</h3>
                    <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">
                      {t('set.categoriesSub')}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setAlarmModalOpen(true)}
                  className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 bg-[#F0F9FF] hover:bg-[#E0F2FE]/80 border-[#BAE6FD]"
                >
                  <Volume2 className="w-6 h-6 text-sky-700" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">{t('set.alarm')}</h3>
                    <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">
                      {t('set.alarmSub')}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={checkingUpdate}
                  onClick={() => checkAppUpdate(true)}
                  className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 bg-[#EEF2FF] hover:bg-[#E0E7FF]/80 border-[#C7D2FE] disabled:opacity-60"
                >
                  <RefreshCw className={`w-6 h-6 text-indigo-700 ${checkingUpdate ? 'animate-spin' : ''}`} />
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">
                      {checkingUpdate ? t('set.updating') : t('set.autoUpdate')}
                    </h3>
                    <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">
                      {t('set.autoUpdateSub')}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleImportLegacy}
                  className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 border-[#E9D5FF]"
                >
                  <Download className="w-6 h-6 text-purple-700" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">{t('set.import')}</h3>
                    <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">
                      {t('set.importSub')}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-3 bg-[#FFF1F2] hover:bg-[#FFE4E6]/80 border-[#FECDD3] col-span-2 lg:col-span-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <LogOut className="w-5 h-5 text-rose-600 shrink-0" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-rose-900 truncate">{t('set.signOut')}</h3>
                        <p className="text-[11px] font-medium text-rose-700 truncate">{t('set.signOutSub')}</p>
                      </div>
                    </div>
                  </div>
                </button>
              </div>

              {/* Language Selector Modal (11 Major Languages — English Default) */}
              {languageModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
                  <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-cyan-200 p-5 shadow-2xl space-y-4 max-h-[88vh] flex flex-col">
                    <div className="flex items-center justify-between gap-2 shrink-0">
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                          <Globe className="w-4 h-4 text-cyan-700" /> {t('set.languageChoose')}
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">{t('set.languageHint')}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLanguageModalOpen(false)}
                        className="p-1.5 rounded-full bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                        aria-label="Close Language Selector"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto pr-1">
                      {PLANNER_LANGUAGES.map((opt) => {
                        const isSelected = lang === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => {
                              setLang(opt.code);
                              setLanguageModalOpen(false);
                              showToast(`Language set to ${opt.nativeName} (${opt.englishName})`);
                            }}
                            className={`p-3 rounded-2xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                              isSelected
                                ? 'bg-cyan-50 border-cyan-500 ring-2 ring-cyan-500/30'
                                : 'bg-slate-50/70 hover:bg-slate-100 border-slate-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold text-slate-900 truncate">
                                {opt.nativeName}
                              </div>
                              <div className="text-[11px] font-medium text-slate-600 truncate">
                                {opt.englishName} • {opt.region}
                              </div>
                            </div>
                            {isSelected && (
                              <span className="w-6 h-6 rounded-full bg-cyan-600 text-white flex items-center justify-center shrink-0">
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex justify-end pt-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setLanguageModalOpen(false)}
                        className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer"
                      >
                        {t('set.done')}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Profile & WhatsApp Popup Modal */}
              {profileModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
                  <form
                    onSubmit={handleSaveSettings}
                    className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-teal-200 p-5 shadow-2xl space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                        <User className="w-4 h-4 text-teal-700" /> {t('prof.title')}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setProfileModalOpen(false)}
                        className="p-1.5 rounded-full bg-slate-100 text-slate-600 cursor-pointer"
                        aria-label="Close Profile Settings"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">{t('prof.fullName')}</label>
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">{t('prof.mobile')}</label>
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
                        {t('prof.waOptIn')}
                      </span>
                    </label>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setProfileModalOpen(false)}
                        className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        {savingSettings ? t('common.saving') : t('prof.savePrefs')}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Alarm & Sound Diagnostics Popup Modal */}
              {alarmModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
                  <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-sky-200 p-5 shadow-2xl space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                        <Volume2 className="w-4 h-4 text-sky-700" /> Alarm &amp; Sounds
                      </h3>
                      <button
                        type="button"
                        onClick={() => setAlarmModalOpen(false)}
                        className="p-1.5 rounded-full bg-slate-100 text-slate-600 cursor-pointer"
                        aria-label="Close Alarm Popup"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-600">
                      Test your bell ringtone or verify background Android exact-alarm permissions.
                    </p>
                    <div className="flex flex-col gap-2">
                      <div
                        className={`px-3 py-2 rounded-xl border text-xs font-extrabold flex items-center gap-2 ${
                          androidExactReady === true
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : androidExactReady === false
                            ? 'bg-amber-50 border-amber-300 text-amber-950'
                            : notifPerm === 'granted'
                            ? 'bg-sky-50 border-sky-200 text-sky-900'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <AlarmClock className="w-4 h-4 shrink-0" />
                        <span>
                          {androidExactReady === true
                            ? t('alarm.androidReady')
                            : androidExactReady === false
                            ? t('alarm.needsPermission')
                            : notifPerm === 'granted'
                            ? t('alarm.browserReady')
                            : t('btn.enableAlerts')}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          playSingleRingtoneBurst('classic_bell');
                          showToast('Testing Classic Bell ringtone!');
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" /> {t('alarm.testSound')}
                      </button>

                      {typeof window !== 'undefined' && (window as any).LifePlannerAlarm && (
                        <button
                          type="button"
                          onClick={() => {
                            const bridge = (window as any).LifePlannerAlarm;
                            if (bridge?.canScheduleExactAlarms?.()) {
                              setAndroidExactReady(true);
                              showToast('Background Alarms are active even when the app is closed!');
                            } else {
                              bridge?.openExactAlarmSettings?.();
                            }
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-950 text-xs sm:text-sm font-bold cursor-pointer"
                        >
                          <AlarmClock className="w-4 h-4" /> {t('alarm.checkPermission')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Right-Side Slide-Down 3-Line Menu Drawer with Small Symbolic Cards */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-white flex flex-col overflow-hidden">
          <div
            className="px-4 py-3 flex items-center justify-between text-white shrink-0"
            style={{ backgroundColor: '#166235' }}
          >
            <div className="flex items-center gap-2.5">
              <img
                src="/icon.png"
                alt="Swar Yoga Life Planner"
                className="w-8 h-8 rounded-full bg-white p-0.5 object-contain"
              />
              <div>
                <div className="text-sm font-extrabold">Life Planner Menu</div>
                <div className="text-[10px] text-amber-200 truncate">{user.email}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 rounded-full bg-white/20 text-white cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                {
                  label: 'Home',
                  desc: 'Main Dashboard',
                  icon: Home,
                  bg: 'bg-[#E6F4EC] border-[#A7F3D0]',
                  iconBg: 'bg-[#166235]',
                  onClick: () => navigateTo('today'),
                },
                {
                  label: 'My Growth',
                  desc: 'Life Score • Wheel • PDF',
                  icon: TrendingUp,
                  bg: 'bg-[#ECFDF5] border-[#6EE7B7]',
                  iconBg: 'bg-[#047857]',
                  onClick: () => navigateTo('growth'),
                },
                {
                  label: 'My Journal',
                  desc: 'Thoughts • Ideas • Habits',
                  icon: NotebookPen,
                  bg: 'bg-[#FAF5FF] border-[#E9D5FF]',
                  iconBg: 'bg-[#7E22CE]',
                  onClick: () => navigateTo('journal'),
                },
                {
                  label: 'Clock & Timer',
                  desc: 'Pranayama • Meditation',
                  icon: Timer,
                  bg: 'bg-[#ECFEFF] border-[#67E8F9]',
                  iconBg: 'bg-[#0891B2]',
                  onClick: () => navigateTo('clock'),
                },
                {
                  label: '+ Add Task',
                  desc: 'New Task / Alarm',
                  icon: Plus,
                  bg: 'bg-[#CCFBF1] border-[#5EEAD4]',
                  iconBg: 'bg-[#0F766E]',
                  onClick: () => openNewTaskModal(),
                },
                {
                  label: 'Calendar',
                  desc: 'Month View',
                  icon: CalendarDays,
                  bg: 'bg-[#E0F2FE] border-[#BAE6FD]',
                  iconBg: 'bg-[#0284C7]',
                  onClick: () => navigateTo('calendar'),
                },
                {
                  label: 'Events',
                  desc: 'Meetings & Birthdays',
                  icon: Calendar,
                  bg: 'bg-[#EEF2FF] border-[#C7D2FE]',
                  iconBg: 'bg-[#4338CA]',
                  onClick: () => navigateTo('events'),
                },
                {
                  label: 'Vision',
                  desc: 'Vision, Plans & Goals',
                  icon: Target,
                  bg: 'bg-[#F3E8FF] border-[#D8B4FE]',
                  iconBg: 'bg-[#7E22CE]',
                  onClick: () => navigateTo('vision_plan', { visionSub: 'vision' }),
                },
                {
                  label: 'My Today',
                  desc: 'Alerts, 24h Plan & Week',
                  icon: Sunrise,
                  bg: 'bg-[#ECFDF5] border-[#A7F3D0]',
                  iconBg: 'bg-[#047857]',
                  onClick: () => {
                    setTaskHubOpen(false);
                    navigateTo('tasks', { myTodaySub: 'cards' });
                  },
                },
                {
                  label: 'Power Words',
                  desc: 'Commitments',
                  icon: BookOpen,
                  bg: 'bg-[#FFF1F2] border-[#FECDD3]',
                  iconBg: 'bg-[#E11D48]',
                  onClick: () => navigateTo('words_diamond', { wordsSub: 'word' }),
                },
                {
                  label: 'Diamond People',
                  desc: 'VIP Contacts',
                  icon: Gem,
                  bg: 'bg-[#FFF7ED] border-[#FED7AA]',
                  iconBg: 'bg-[#EA580C]',
                  onClick: () => navigateTo('words_diamond', { wordsSub: 'diamond_person' }),
                },
                {
                  label: 'Accounts',
                  desc: 'P&L & Balance Sheet',
                  icon: Wallet,
                  bg: 'bg-[#DCFCE7] border-[#86EFAC]',
                  iconBg: 'bg-[#15803D]',
                  onClick: () => navigateTo('accounts'),
                },
                {
                  label: 'Settings',
                  desc: 'Alerts & Sync',
                  icon: Settings,
                  bg: 'bg-slate-100 border-slate-200',
                  iconBg: 'bg-slate-700',
                  onClick: () => navigateTo('settings'),
                },
                {
                  label: 'Categories',
                  desc: 'Add, Edit & Delete',
                  icon: Tag,
                  bg: 'bg-[#FEF9C3] border-[#FDE047]',
                  iconBg: 'bg-[#A16207]',
                  onClick: () => openCategoryManager('task'),
                },
              ].map((card) => {
                const CardIcon = card.icon;
                return (
                  <button
                    key={card.label}
                    type="button"
                    onClick={card.onClick}
                    className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left shadow-xs active:scale-[0.98] transition cursor-pointer ${card.bg}`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs ${card.iconBg}`}
                    >
                      <CardIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">{card.label}</div>
                      <div className="text-[10px] font-semibold text-slate-600 truncate">{card.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={checkingUpdate}
                onClick={() => checkAppUpdate(true)}
                className="py-3 rounded-2xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${checkingUpdate ? 'animate-spin' : ''}`} />
                <span>{checkingUpdate ? 'Updating...' : 'Update Now'}</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile & Tablet Fixed Bottom Navigation Bar (Non-movable, Dark & Colorful Symbolic Icons) */}
      {!mobileMenuOpen && (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 grid grid-cols-6 py-1.5 px-1 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
          {(
            [
              {
                key: 'calendar',
                label: 'Calendar',
                icon: CalendarDays,
                active: activeTab === 'calendar',
                pill: 'bg-[#0369A1] text-white',
                activeText: 'text-[#0369A1]',
                activeBg: 'bg-sky-50 ring-1 ring-sky-300',
                onClick: () => navigateTo('calendar'),
              },
              {
                key: 'events',
                label: t('mob.event'),
                icon: Calendar,
                active: activeTab === 'events',
                pill: 'bg-[#4338CA] text-white',
                activeText: 'text-[#4338CA]',
                activeBg: 'bg-indigo-50 ring-1 ring-indigo-300',
                onClick: () => navigateTo('events'),
              },
              {
                key: 'word',
                label: t('mob.word'),
                icon: BookOpen,
                active: activeTab === 'words_diamond' && wordsSubView === 'word',
                pill: 'bg-[#BE123C] text-white',
                activeText: 'text-[#BE123C]',
                activeBg: 'bg-rose-50 ring-1 ring-rose-300',
                onClick: () => navigateTo('words_diamond', { wordsSub: 'word' }),
              },
              {
                key: 'diamond',
                label: t('mob.diamond'),
                icon: Gem,
                active: activeTab === 'words_diamond' && wordsSubView === 'diamond_person',
                pill: 'bg-[#C2410C] text-white',
                activeText: 'text-[#C2410C]',
                activeBg: 'bg-orange-50 ring-1 ring-orange-300',
                onClick: () => navigateTo('words_diamond', { wordsSub: 'diamond_person' }),
              },
              {
                key: 'accounts',
                label: t('mob.accounts'),
                icon: Wallet,
                active: activeTab === 'accounts',
                pill: 'bg-[#15803D] text-white',
                activeText: 'text-[#15803D]',
                activeBg: 'bg-emerald-50 ring-1 ring-emerald-300',
                onClick: () => navigateTo('accounts'),
              },
              {
                key: 'settings',
                label: t('mob.setting'),
                icon: Settings,
                active: activeTab === 'settings',
                pill: 'bg-[#6D28D9] text-white',
                activeText: 'text-[#6D28D9]',
                activeBg: 'bg-violet-50 ring-1 ring-violet-300',
                onClick: () => navigateTo('settings'),
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl text-[10px] font-extrabold transition active:scale-95 cursor-pointer ${
                  item.active ? `${item.activeBg} ${item.activeText}` : 'text-slate-900 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-xl flex items-center justify-center mb-0.5 shadow-xs ${item.pill}`}
                >
                  <Icon className="w-4 h-4 stroke-[2.3]" />
                </span>
                <span className="truncate leading-tight">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Add / Edit Task Modal */}
      <TaskEditorModal
        open={taskModalOpen}
        initialTask={editingTask}
        categories={taskCategories}
        defaultCategoryId={selectedCategoryId === 'all' ? undefined : selectedCategoryId}
        defaultDueDate={taskDefaultDate}
        defaultAlertMode={taskDefaultMode}
        onClose={() => {
          setTaskModalOpen(false);
          setTaskDefaultDate(undefined);
          setTaskDefaultMode(undefined);
        }}
        onSave={async (payload) => {
          await handleSaveTask(payload);
        }}
        onCreateCategory={handleCreateCategory}
        onOpenCategoryManager={() => openCategoryManager('task')}
      />

      {/* Unified All-Sections Category Manager Modal (Add, Edit & Delete) */}
      <CategoryManagerModal
        open={catManagerOpen}
        initialSection={catManagerSection}
        categories={categories}
        onClose={() => setCatManagerOpen(false)}
        onCreateCategory={handleCreateCategory}
        onUpdateCategory={handleUpdateCategory}
        onDeleteCategory={handleDeleteCategory}
        onOpenAccountsCategories={() => {
          setAccMastersOpenKey((k) => k + 1);
          navigateTo('accounts');
        }}
      />

      {/* Full-Screen Auto-Ringing Alarm Overlay */}
      {ringingTask && (
        <div className="fixed inset-0 z-[60] bg-gradient-to-br from-[#0f172a] via-[#0f766e] to-[#065f46] text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="w-20 h-20 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center animate-bounce shadow-2xl mb-6">
            <AlarmClock className="w-10 h-10" />
          </div>
          <span className="px-3 py-1 rounded-full bg-white/15 text-amber-200 text-xs font-bold uppercase tracking-wider mb-2">
            {t('alarm.ringingTitle')}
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
              ✅ {t('alarm.markDone')}
            </button>
            <button
              type="button"
              onClick={() => handleTaskAction(ringingTask, 'snooze', 5)}
              className="py-3.5 px-5 rounded-2xl bg-white/20 hover:bg-white/30 text-white font-bold text-sm cursor-pointer"
            >
              😴 {t('alarm.snooze5')}
            </button>
            <button
              type="button"
              onClick={() => handleTaskAction(ringingTask, 'snooze', 15)}
              className="py-3.5 px-5 rounded-2xl bg-white/20 hover:bg-white/30 text-white font-bold text-sm cursor-pointer"
            >
              {t('alarm.snooze15')}
            </button>
            <button
              type="button"
              onClick={() => {
                stopAlarmLoop();
                try {
                  (window as any).LifePlannerAlarm?.stopAllAlarms?.();
                } catch {}
                setRingingTask(null);
              }}
              className="w-full py-2.5 text-xs font-bold text-teal-100 hover:text-white cursor-pointer"
            >
              {t('alarm.silenceOnly')}
            </button>
          </div>
        </div>
      )}

      {/* Morning Highlights (7–11 AM) + Evening 2-Min Review & Weekly PDF (7–11:30 PM) */}
      <PlannerDailyRhythmModal
        activePopup={activeRhythmPopup}
        minimizedPopup={minimizedRhythmPopup}
        todayStr={todayStr}
        userName={user.name}
        tasks={tasks}
        items={items}
        accTransactions={accTransactions}
        accHoldings={accHoldings}
        accBanks={accBanks}
        accCategories={accCategories}
        token={token}
        onMinimize={handleMinimizeRhythm}
        onRestore={handleRestoreRhythm}
        onCloseForToday={handleCloseRhythmForToday}
        onTaskComplete={async (task) => {
          await handleTaskAction(task, task.status === 'completed' ? 'reopen' : 'complete');
        }}
        onSaveItem={handleSavePlannerItem}
        onExpenseLogged={async () => {
          await reloadAccountingSnapshot();
        }}
        onShowToast={showToast}
        onOpenClock={() => navigateTo('clock')}
      />

      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function StandaloneLifePlannerPage() {
  return (
    <PlannerLanguageProvider>
      <StandaloneLifePlannerApp />
    </PlannerLanguageProvider>
  );
}
