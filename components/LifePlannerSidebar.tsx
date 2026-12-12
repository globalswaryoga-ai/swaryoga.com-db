'use client';

import Link from 'next/link';
import {
  BarChart3,
  Bell,
  Calculator,
  Calendar,
  Download,
  Flag,
  Flame,
  Gem,
  HeartPulse,
  Home,
  LayoutDashboard,
  Leaf,
  ListTodo,
  LogOut,
  Monitor,
  NotebookPen,
  Settings,
  Smartphone,
  Target,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { clearSession } from '@/lib/sessionManager';
import { useEffect, useState } from 'react';
import { useLifePlannerLook } from '@/lib/useLifePlannerLook';

interface LifePlannerSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function LifePlannerSidebar({ isOpen, onClose }: LifePlannerSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isCrm, setIsCrm] = useState(false);
  const { look, isMobileLook, setLookPreference } = useLifePlannerLook();

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hostname.startsWith('crm.')) {
      setIsCrm(true);
    }
  }, []);

  // Close sidebar on route change when drawer overlay is active
  useEffect(() => {
    if (isMobileLook || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      onClose();
    }
  }, [pathname, isMobileLook]);

  // Prevent body scroll when drawer is open on mobile look
  useEffect(() => {
    if (isOpen && (isMobileLook || (typeof window !== 'undefined' && window.innerWidth < 768))) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen, isMobileLook]);

  const handleNavClick = () => {
    if (isMobileLook || (typeof window !== 'undefined' && window.innerWidth < 768)) {
      onClose();
    }
  };

  const items = [
    { href: isCrm ? '/admin/crm' : '/', label: 'Website Home', icon: Home },
    { href: '/life-planner/dashboard', label: 'Launchpad', icon: LayoutDashboard },
    { href: '/life-planner/dashboard/daily', label: "Today's Daily", icon: Calendar },
    { href: '/life-planner/dashboard/sadhana', label: 'My Sadhana', icon: Flame },
    { href: '/life-planner/dashboard/calendar', label: 'Calendar', icon: Calendar },
    { href: '/life-planner/dashboard/vision', label: 'Vision', icon: Target },
    { href: '/life-planner/dashboard/action-plan', label: 'Action Plan', icon: Flag },
    { href: '/life-planner/dashboard/goals', label: 'Goals', icon: Target },
    { href: '/life-planner/dashboard/tasks', label: 'Tasks', icon: ListTodo },
    { href: '/life-planner/dashboard/todos', label: 'Todos', icon: ListTodo },
    { href: '/life-planner/dashboard/reminders', label: 'Reminders', icon: Bell },
    { href: '/life-planner/dashboard/words', label: 'Words & Mantras', icon: NotebookPen },
    { href: '/life-planner/dashboard/notes', label: 'Journal', icon: NotebookPen },
    { href: '/life-planner/dashboard/accounting', label: 'Accounting', icon: Calculator },
    { href: '/life-planner/dashboard/budget', label: 'My Budget', icon: Wallet },
    { href: '/life-planner/dashboard/events', label: 'Events', icon: Calendar },
    { href: '/life-planner/dashboard/health', label: 'Health', icon: HeartPulse },
    { href: '/life-planner/dashboard/ritucharya', label: 'Ritucharya', icon: Leaf },
    { href: '/life-planner/dashboard/diamond-people', label: 'Diamond People', icon: Gem },
    { href: '/life-planner/dashboard/progress', label: 'Progress Report', icon: BarChart3 },
    { href: '/life-planner/dashboard/vision-download', label: 'Vision PDF', icon: Download },
    { href: '/life-planner/profile', label: 'Profile', icon: User },
    { href: '/life-planner/dashboard/settings', label: 'Settings', icon: Settings },
  ];

  const isActive = (href: string) => pathname === href;

  const logout = () => {
    clearSession();
    router.push('/signin');
  };

  // In mobile look (including when toggled on desktop), sidebar acts as a slide-over drawer
  const asidePositionClass = isMobileLook
    ? `fixed inset-y-0 left-0 z-[9999] w-72 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`
    : `fixed md:static inset-y-0 left-0 z-[9999] md:z-auto w-64 md:w-72 ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`;

  return (
    <>
      {isOpen && (
        <div
          className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-[9998] transition-opacity duration-300 ${
            isMobileLook ? '' : 'md:hidden'
          }`}
          onClick={onClose}
        />
      )}

      <aside
        className={`${asidePositionClass} bg-[#046648] text-white transform transition-all duration-300 ease-out shadow-2xl md:shadow-none flex flex-col`}
      >
        {/* Header */}
        <div className="p-4 md:p-5 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <img
              src="https://swaryogacrm.b-cdn.net/Symbol%20of%20infinity%20with%20a%20flame.png"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/logo.png'; }}
              alt="Swar Yoga Logo"
              className="w-10 h-10 rounded-xl bg-white/10 p-1 shadow-lg object-contain"
            />
            <div>
              <h2 className="font-bold text-lg text-white leading-tight">Life Planner</h2>
              <p className="text-[11px] text-emerald-200">
                {isMobileLook ? 'Mobile App Look' : 'Web Dashboard'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`${isMobileLook ? '' : 'md:hidden'} p-2 hover:bg-white/10 rounded-xl text-white transition-colors active:scale-95`}
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto scrollbar-thin">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={handleNavClick}
                className={`flex cursor-pointer items-center space-x-3 px-3.5 py-2.5 rounded-2xl transition-all group font-medium active:scale-[0.98] ${
                  active
                    ? 'bg-white text-[#046648] font-bold shadow-md'
                    : 'text-white/90 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 transition-colors flex-shrink-0 ${
                    active ? 'text-[#046648]' : 'text-white'
                  }`}
                />
                <span className="truncate text-sm">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer with Dual-Look Switcher + Logout */}
        <div className="p-3.5 border-t border-white/10 bg-emerald-950/35 shrink-0 space-y-2.5">
          <div className="grid grid-cols-2 gap-1.5 bg-black/20 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setLookPreference('web')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                look === 'web' ? 'bg-white text-[#046648] shadow-xs' : 'text-emerald-100 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Web Look</span>
            </button>
            <button
              type="button"
              onClick={() => setLookPreference('mobile')}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                look === 'mobile' ? 'bg-white text-[#046648] shadow-xs' : 'text-emerald-100 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>App Look</span>
            </button>
          </div>

          <button
            type="button"
            onClick={logout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-500/25 hover:bg-red-500/35 text-white px-4 py-2.5 text-sm font-semibold transition-all active:scale-[0.98]"
            title="Logout"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
