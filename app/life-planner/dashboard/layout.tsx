'use client';

import React, { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { CalendarCheck2, Flame, LayoutGrid, Menu, Target } from 'lucide-react';
import Navigation from '@/components/Navigation';
import LifePlannerSidebar from '@/components/LifePlannerSidebar';
import LifePlannerTopNav from '@/components/LifePlannerTopNav';
import { ensureSessionExpiry, extendSession } from '@/lib/sessionManager';
import { useLifePlannerLook } from '@/lib/useLifePlannerLook';

export default function LifePlannerDashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isMobileLook } = useLifePlannerLook();

  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 768;
  });
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isCrmAccess, setIsCrmAccess] = useState(false);

  // Sync sidebar open default when switching between Web Look and Mobile App Look
  useEffect(() => {
    if (isMobileLook) {
      setSidebarOpen(false);
    } else if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      setSidebarOpen(true);
    }
  }, [isMobileLook]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      setIsCheckingAuth(false);
      return;
    }

    try {
      const host = window.location.hostname;
      if (host === 'crm.swaryoga.com' || host.startsWith('crm.')) {
        setIsCrmAccess(true);
      }

      const plannerSessionRaw = localStorage.getItem('lifePlannerUser');
      const plannerToken = localStorage.getItem('lifePlannerToken');

      const appToken = localStorage.getItem('token');
      const appUserRaw = localStorage.getItem('user');

      const effectiveToken = plannerToken || appToken;

      if (!plannerToken && appToken) {
        localStorage.setItem('lifePlannerToken', appToken);
      }

      if (!plannerSessionRaw && appUserRaw) {
        try {
          const appUser = JSON.parse(appUserRaw);
          const email = typeof appUser?.email === 'string' ? appUser.email : '';
          if (email) {
            localStorage.setItem('lifePlannerUser', JSON.stringify({ email, createdAt: Date.now() }));
          }
        } catch {
          // ignore
        }
      }

      if (!appToken && plannerToken) {
        localStorage.setItem('token', plannerToken);
      }

      if (!appUserRaw && plannerSessionRaw) {
        try {
          const plannerUser = JSON.parse(plannerSessionRaw);
          const email = typeof plannerUser?.email === 'string' ? plannerUser.email : '';
          if (email) {
            localStorage.setItem('user', JSON.stringify({ email, name: email.split('@')[0] || 'User' }));
          }
        } catch {
          // ignore
        }
      }

      if (!plannerSessionRaw && !appUserRaw) {
        const legacyEmail = localStorage.getItem('userEmail') || localStorage.getItem('savedEmail') || '';
        if (legacyEmail && !localStorage.getItem('lifePlannerUser')) {
          localStorage.setItem('lifePlannerUser', JSON.stringify({ email: legacyEmail, createdAt: Date.now() }));
        }
        if (legacyEmail && !localStorage.getItem('user')) {
          localStorage.setItem('user', JSON.stringify({ email: legacyEmail, name: legacyEmail.split('@')[0] || 'User' }));
        }
      }

      if (!effectiveToken) {
        setIsAuthenticated(false);
        setIsCheckingAuth(false);
        router.replace('/signin?redirect=/life-planner/dashboard');
        return;
      }

      ensureSessionExpiry();
      extendSession();

      setIsAuthenticated(true);
      setIsCheckingAuth(false);
    } catch (error) {
      console.error('Auth check failed:', error);
      setIsAuthenticated(false);
      setIsCheckingAuth(false);
    }
  }, [router]);

  if (isCheckingAuth) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f0f4f8]">
        <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className={`min-h-screen flex flex-col bg-[#f0f4f8] ${isMobileLook ? 'max-w-md mx-auto w-full shadow-2xl border-x border-slate-200/70' : ''}`}>
      {/* Web Look shows site header (hidden in CRM & Mobile App Look so there are never stacked bars) */}
      {!isCrmAccess && !isMobileLook && <Navigation />}

      <div className="flex flex-1 min-h-0 bg-[#f0f4f8] overflow-hidden relative">
        <LifePlannerSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <div className="flex-1 flex flex-col overflow-hidden min-h-0 w-full">
          <LifePlannerTopNav
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          />
          <main
            className={`flex-1 overflow-auto bg-gradient-to-b from-[#f4f7fa] via-[#eef2f7] to-[#e6ecf4] ${
              isMobileLook ? 'p-3 pb-24' : 'p-3 sm:p-4 md:p-6 pb-12'
            }`}
          >
            {children}
          </main>
        </div>
      </div>

      {/* Dedicated Mobile App Bottom Tab Bar (Mobile App Look Only) */}
      {isMobileLook && (
        <nav
          aria-label="Life Planner App Navigation"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-50 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] select-none"
          style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 6px)' }}
        >
          <div className="grid grid-cols-5 px-1.5 pt-1.5 pb-1">
            <Link
              href="/life-planner/dashboard"
              className={`flex flex-col items-center justify-center py-1 rounded-xl transition ${
                pathname === '/life-planner/dashboard'
                  ? 'text-[#046648] font-bold bg-emerald-50/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">Home</span>
            </Link>

            <Link
              href="/life-planner/dashboard/daily"
              className={`flex flex-col items-center justify-center py-1 rounded-xl transition ${
                pathname?.startsWith('/life-planner/dashboard/daily')
                  ? 'text-[#046648] font-bold bg-emerald-50/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <CalendarCheck2 className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">Daily</span>
            </Link>

            <Link
              href="/life-planner/dashboard/sadhana"
              className={`flex flex-col items-center justify-center py-1 rounded-xl transition ${
                pathname?.startsWith('/life-planner/dashboard/sadhana')
                  ? 'text-orange-600 font-bold bg-orange-50/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Flame className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">Sadhana</span>
            </Link>

            <Link
              href="/life-planner/dashboard/vision"
              className={`flex flex-col items-center justify-center py-1 rounded-xl transition ${
                pathname?.startsWith('/life-planner/dashboard/vision')
                  ? 'text-[#046648] font-bold bg-emerald-50/80'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Target className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">Vision</span>
            </Link>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className={`flex flex-col items-center justify-center py-1 rounded-xl transition cursor-pointer ${
                sidebarOpen ? 'text-[#046648] font-bold bg-emerald-50/80' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Menu className="w-5 h-5" />
              <span className="text-[10px] mt-0.5">All Apps</span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
