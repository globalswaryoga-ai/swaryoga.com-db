'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Calculator,
  Calendar,
  CheckSquare,
  Flag,
  Flame,
  Gem,
  HeartPulse,
  LayoutDashboard,
  Leaf,
  ListTodo,
  LogOut,
  Menu,
  Monitor,
  NotebookPen,
  Settings,
  Smartphone,
  Target,
  User,
  Wallet,
  X,
} from 'lucide-react';
import HealthTracker from './HealthTracker';
import ServerStatus from './ServerStatus';
import { clearSession } from '@/lib/sessionManager';
import { lifePlannerStorage } from '@/lib/lifePlannerMongoStorage';
import { useLifePlannerLook } from '@/lib/useLifePlannerLook';

const topTabs = [
  { href: '/life-planner/dashboard', label: 'Launchpad', icon: LayoutDashboard },
  { href: '/life-planner/dashboard/daily', label: 'Daily', icon: CheckSquare },
  { href: '/life-planner/dashboard/sadhana', label: 'Sadhana', icon: Flame },
  { href: '/life-planner/dashboard/calendar', label: 'Calendar', icon: Calendar },
  { href: '/life-planner/dashboard/vision', label: 'Vision', icon: Target },
  { href: '/life-planner/dashboard/action-plan', label: 'Action Plan', icon: Flag },
  { href: '/life-planner/dashboard/goals', label: 'Goals', icon: Target },
  { href: '/life-planner/dashboard/tasks', label: 'Tasks', icon: ListTodo },
  { href: '/life-planner/dashboard/todos', label: 'Todos', icon: ListTodo },
  { href: '/life-planner/dashboard/reminders', label: 'Reminders', icon: Bell },
  { href: '/life-planner/dashboard/words', label: 'Words', icon: NotebookPen },
  { href: '/life-planner/dashboard/ritucharya', label: 'Ritucharya', icon: Leaf },
  { href: '/life-planner/dashboard/accounting', label: 'Accounting', icon: Calculator },
  { href: '/life-planner/dashboard/budget', label: 'Budget', icon: Wallet },
  { href: '/life-planner/dashboard/notes', label: 'Journal', icon: NotebookPen },
  { href: '/life-planner/dashboard/events', label: 'Events', icon: Calendar },
  { href: '/life-planner/dashboard/health', label: 'Health', icon: HeartPulse },
  { href: '/life-planner/dashboard/diamond-people', label: 'Diamond', icon: Gem },
  { href: '/life-planner/dashboard/progress', label: 'Progress', icon: BarChart3 },
];

export default function LifePlannerTopNav({
  sidebarOpen,
  onToggleSidebar,
}: {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { look, isMobileLook, setLookPreference } = useLifePlannerLook();

  const [headerProgress, setHeaderProgress] = useState<null | {
    percent: number;
    details: string;
  }>(null);

  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);

  const currentTabTitle = useMemo(() => {
    const matched = topTabs.find((t) => pathname === t.href);
    if (matched) return matched.label === 'Launchpad' ? 'Life Planner' : matched.label;
    if (pathname?.includes('settings')) return 'Settings';
    if (pathname?.includes('vision-download')) return 'Vision PDF';
    return 'Life Planner';
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;
    const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

    const compute = async () => {
      try {
        const [tasks, todos, goals, words, reminders, visions, actionPlans] = await Promise.all([
          lifePlannerStorage.getTasks(),
          lifePlannerStorage.getTodos(),
          lifePlannerStorage.getGoals(),
          lifePlannerStorage.getWords(),
          lifePlannerStorage.getReminders(),
          lifePlannerStorage.getVisions(),
          lifePlannerStorage.getActionPlans(),
        ]);

        const safeArr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
        const tasksArr = safeArr<any>(tasks);
        const todosArr = safeArr<any>(todos);
        const goalsArr = safeArr<any>(goals);
        const wordsArr = safeArr<any>(words);
        const remindersArr = safeArr<any>(reminders);
        const visionsArr = safeArr<any>(visions);
        const actionPlansArr = safeArr<any>(actionPlans);

        const derivedFromVisions = visionsArr.flatMap((v: any) => {
          const list = Array.isArray(v?.goals) ? (v.goals as any[]) : [];
          return list.filter(Boolean).map((g: any) => ({ ...g, visionId: String(g?.visionId || v?.id || '').trim() }));
        });
        const derivedFromPlans = actionPlansArr
          .filter((p: any) => p?.visionId)
          .flatMap((p: any) => {
            const list = Array.isArray(p?.goals) ? (p.goals as any[]) : [];
            return list.filter(Boolean).map((g: any) => ({ ...g, visionId: String(p.visionId) }));
          });

        const goalsById = new Map<string, any>();
        for (const g of [...goalsArr, ...derivedFromVisions, ...derivedFromPlans]) {
          if (!g?.id) continue;
          goalsById.set(String(g.id), g);
        }
        const allGoals = Array.from(goalsById.values());

        const tasksTotal = tasksArr.length;
        const tasksCompleted = tasksArr.filter((t) => Boolean(t?.completed) || t?.status === 'completed' || Number(t?.progress) >= 100).length;
        const tasksRate = tasksTotal > 0 ? tasksCompleted / tasksTotal : null;

        const todosTotal = todosArr.length;
        const todosCompleted = todosArr.filter((t) => Boolean(t?.completed)).length;
        const todosRate = todosTotal > 0 ? todosCompleted / todosTotal : null;

        const goalsTotal = allGoals.length;
        const goalsCompleted = allGoals.filter((g) => g?.status === 'completed' || Number(g?.progress) >= 100).length;
        const goalsAvgProgress =
          goalsTotal > 0
            ? allGoals.reduce((sum, g) => sum + (Number(g?.progress) || (g?.status === 'completed' ? 100 : 0)), 0) / goalsTotal
            : null;
        const goalsRate = goalsAvgProgress !== null ? goalsAvgProgress / 100 : null;

        const wordsTotal = wordsArr.length;
        const wordsCompleted = wordsArr.filter((w) => w?.status === 'completed').length;
        const wordsRate = wordsTotal > 0 ? wordsCompleted / wordsTotal : null;

        const contributions = [tasksRate, todosRate, goalsRate, wordsRate].filter(
          (v): v is number => typeof v === 'number' && Number.isFinite(v)
        );

        const overall = contributions.length > 0 ? clamp((contributions.reduce((a, b) => a + b, 0) / contributions.length) * 100) : 0;

        const dueTodayTasks = tasksArr.filter((t) => (t?.targetDate || t?.dueDate || t?.startDate) === todayIso).length;
        const dueTodayTodos = todosArr.filter((t) => (t?.dueDate || t?.startDate) === todayIso).length;
        const milestonesCount = actionPlansArr.reduce((sum, p) => sum + (Array.isArray(p?.milestones) ? p.milestones.length : 0), 0);
        const remindersCount = remindersArr.length;

        const parts: string[] = [];
        if (goalsTotal > 0) parts.push(`Goals ${goalsCompleted}/${goalsTotal}`);
        if (tasksTotal > 0) parts.push(`Tasks ${tasksCompleted}/${tasksTotal}`);
        if (todosTotal > 0) parts.push(`Todos ${todosCompleted}/${todosTotal}`);
        if (wordsTotal > 0) parts.push(`Words ${wordsCompleted}/${wordsTotal}`);
        if (dueTodayTasks + dueTodayTodos > 0) parts.push(`Today ${dueTodayTasks + dueTodayTodos}`);
        if (milestonesCount > 0) parts.push(`Milestones ${milestonesCount}`);
        if (remindersCount > 0) parts.push(`Reminders ${remindersCount}`);

        if (cancelled) return;
        setHeaderProgress({
          percent: overall,
          details: parts.join(' • '),
        });
      } catch {
        if (cancelled) return;
        setHeaderProgress(null);
      }
    };

    compute();
    const onVis = () => {
      if (document.visibilityState === 'visible') compute();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', compute);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', compute);
    };
  }, [todayIso]);

  const logout = () => {
    clearSession();
    router.push('/signin');
  };

  // =========================================================================
  // MOBILE APP LOOK: Sleek Native-Style App Top Bar (No 19-tab desktop clutter)
  // =========================================================================
  if (isMobileLook) {
    return (
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs sticky top-0 z-40">
        <div className="px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onToggleSidebar}
              className="p-2 rounded-xl bg-[#046648] text-white shadow-xs active:scale-95 transition shrink-0"
              aria-label="Open menu"
              type="button"
            >
              {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            {pathname !== '/life-planner/dashboard' && (
              <button
                onClick={() => router.back()}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 active:scale-95 transition shrink-0"
                title="Back"
                type="button"
              >
                <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
              </button>
            )}

            <Link href="/life-planner/dashboard" className="flex items-center gap-2 min-w-0">
              <img
                src="https://swaryogacrm.b-cdn.net/Symbol%20of%20infinity%20with%20a%20flame.png"
                alt="Swar Yoga"
                className="w-7 h-7 rounded-lg object-contain shrink-0"
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/logo.png'; }}
              />
              <div className="min-w-0">
                <h1 className="text-sm font-extrabold text-slate-900 truncate leading-tight">
                  {currentTabTitle}
                </h1>
                {headerProgress && (
                  <p className="text-[10px] font-semibold text-emerald-700 truncate">
                    {headerProgress.percent}% complete
                  </p>
                )}
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setLookPreference('web')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition active:scale-95"
              title="Switch to Web Page Look"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Web</span>
            </button>

            <Link
              href="/life-planner/profile"
              className={`p-2 rounded-xl transition active:scale-95 ${
                pathname === '/life-planner/profile'
                  ? 'bg-[#046648] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              title="Profile"
            >
              <User className="h-4 w-4" />
            </Link>

            <Link
              href="/life-planner/dashboard/settings"
              className={`p-2 rounded-xl transition active:scale-95 ${
                pathname === '/life-planner/dashboard/settings'
                  ? 'bg-[#046648] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              title="Settings"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>
    );
  }

  // =========================================================================
  // WEB PAGE LOOK: Full Desktop Top Bar + Corrected User-Facing Module Tabs
  // =========================================================================
  return (
    <header className="bg-white border-b border-swar-border shadow-sm sticky top-0 z-40">
      <div className="px-3 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <button
            onClick={onToggleSidebar}
            className="md:hidden relative p-2 rounded-xl bg-gradient-to-br from-swar-primary to-emerald-600 text-white shadow-md active:scale-95 transition-all cursor-pointer flex-shrink-0"
            aria-label="Toggle sidebar"
            type="button"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <img
              src="https://swaryogacrm.b-cdn.net/Symbol%20of%20infinity%20with%20a%20flame.png"
              alt="Swar Yoga Logo"
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg shadow-sm flex-shrink-0 object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = '/logo.png';
              }}
            />
            <h1 className="text-base sm:text-xl font-bold text-swar-primary flex items-center gap-1.5 whitespace-nowrap truncate">
              <span className="hidden sm:inline">🗓️</span>
              <span>Life Planner</span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
          <div className="hidden lg:block">
            <HealthTracker />
          </div>
          <div className="hidden lg:block">
            <ServerStatus />
          </div>

          {/* Look Switcher: Web Look vs Mobile App Look */}
          <div className="hidden sm:flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setLookPreference('web')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                look === 'web' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Web Page Look"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Web</span>
            </button>
            <button
              type="button"
              onClick={() => setLookPreference('mobile')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                look === 'mobile' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Mobile App Look"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>App</span>
            </button>
          </div>

          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl text-xs sm:text-sm font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 transition active:scale-95 border border-slate-200"
            title="Go Back"
          >
            <ArrowLeft className="h-4 w-4 stroke-[2.5]" />
            <span className="hidden sm:inline">Back</span>
          </button>

          <Link
            href="/life-planner/profile"
            className={`inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl text-xs sm:text-sm font-medium transition hover:scale-105 active:scale-95 flex-shrink-0 ${
              pathname === '/life-planner/profile'
                ? 'bg-swar-primary text-white shadow-md'
                : 'text-swar-text-secondary hover:text-swar-text hover:bg-swar-primary-light'
            }`}
            title="Profile"
          >
            <User className="h-4 w-4" />
            <span className="hidden md:inline">Profile</span>
          </Link>

          <Link
            href="/life-planner/dashboard/settings"
            className={`inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl text-xs sm:text-sm font-medium transition hover:scale-105 active:scale-95 flex-shrink-0 ${
              pathname === '/life-planner/dashboard/settings'
                ? 'bg-swar-primary text-white shadow-md'
                : 'text-swar-text-secondary hover:text-swar-text hover:bg-swar-primary-light'
            }`}
            title="Settings"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden md:inline">Settings</span>
          </Link>

          <button
            onClick={logout}
            className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 transition hover:scale-105 active:scale-95 shadow-xs flex-shrink-0"
            title="Logout"
          >
            <LogOut className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
        </div>
      </div>

      {/* Fixed User-Facing Horizontal Tab Strip */}
      <div className="border-t border-swar-border px-3 sm:px-6 py-1.5 overflow-x-auto scroll-smooth scrollbar-hide">
        <nav className="flex items-center gap-1 sm:gap-1.5 min-w-max">
          {topTabs.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`shrink-0 flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-medium transition whitespace-nowrap active:scale-95 ${
                  active
                    ? 'bg-swar-primary text-white shadow-sm font-bold'
                    : 'text-swar-text-secondary hover:text-swar-text hover:bg-swar-primary-light'
                }`}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {headerProgress && (
        <div className="px-3 sm:px-6 pb-2.5 pt-1">
          <div className="flex items-center justify-between gap-3 text-xs text-swar-text-secondary mb-1">
            <span className="font-semibold">Overall progress</span>
            <span className="font-bold text-swar-text">{headerProgress.percent}%</span>
          </div>
          <div className="w-full bg-swar-primary-light rounded-full h-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-swar-primary to-swar-accent h-2 rounded-full transition-all"
              style={{ width: `${headerProgress.percent}%` }}
            />
          </div>
          {headerProgress.details && (
            <p className="mt-1 text-[11px] text-swar-text-secondary truncate">{headerProgress.details}</p>
          )}
        </div>
      )}
    </header>
  );
}
