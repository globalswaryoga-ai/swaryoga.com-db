'use client';

import React, { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { clearSession, ensureSessionExpiry, extendSession, isJwtExpired } from '@/lib/sessionManager';

/**
 * Root authentication gate for EVERY route under /life-planner/*.
 * Without a valid signed-in session, nothing in Life Planner can render or run.
 */
export default function LifePlannerRootLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [status, setStatus] = useState<'checking' | 'authed' | 'blocked'>('checking');

  useEffect(() => {
    let cancelled = false;

    const verifyAuth = async () => {
      if (typeof window === 'undefined') return;

      const currentUrl = `${pathname || '/life-planner/dashboard'}${window.location.search || ''}`;
      const signInUrl = `/signin?redirect=${encodeURIComponent(currentUrl)}`;

      // Prefer unified app token; only fall back to native/CRM tokens if valid
      const appToken = localStorage.getItem('token');
      const adminToken = localStorage.getItem('admin_token') || localStorage.getItem('adminToken') || localStorage.getItem('crm_token');
      let nativeToken: string | null = null;
      try {
        nativeToken = (window as any).SwarYoga?.getToken?.() || null;
      } catch {
        nativeToken = null;
      }
      const legacyPlannerToken = localStorage.getItem('lifePlannerToken');

      const effectiveToken = appToken || adminToken || nativeToken || legacyPlannerToken;

      // Check local session expiry if present
      const expiryRaw = localStorage.getItem('sessionExpiry');
      if (expiryRaw) {
        const parsedExp = parseInt(expiryRaw, 10);
        if (!Number.isNaN(parsedExp) && Date.now() > parsedExp) {
          clearSession();
          if (!cancelled) {
            setStatus('blocked');
            router.replace(signInUrl);
          }
          return;
        }
      }

      if (!effectiveToken || isJwtExpired(effectiveToken)) {
        clearSession();
        if (!cancelled) {
          setStatus('blocked');
          router.replace(signInUrl);
        }
        return;
      }

      // Mirror unified token cleanly (never from email-only keys)
      if (!appToken && effectiveToken) {
        localStorage.setItem('token', effectiveToken);
      }
      if (effectiveToken !== legacyPlannerToken) {
        localStorage.setItem('lifePlannerToken', effectiveToken);
      }

      // Verify token with Bunny Database backend before unlocking UI
      try {
        const res = await fetch('/api/life-planner/data?type=preferred_language', {
          headers: { Authorization: `Bearer ${effectiveToken}` },
          cache: 'no-store',
        });

        if (res.status === 401) {
          clearSession();
          if (!cancelled) {
            setStatus('blocked');
            router.replace(signInUrl);
          }
          return;
        }
      } catch {
        // Only allow offline fallback when browser reports offline and JWT is still valid
        if (typeof navigator !== 'undefined' && navigator.onLine) {
          clearSession();
          if (!cancelled) {
            setStatus('blocked');
            router.replace(signInUrl);
          }
          return;
        }
      }

      ensureSessionExpiry();
      extendSession();
      if (!cancelled) {
        setStatus('authed');
      }
    };

    verifyAuth();
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  if (status !== 'authed') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f0f4f8] text-slate-700 gap-3 px-4">
        <div className="w-9 h-9 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-semibold">
          {status === 'blocked' ? 'Redirecting to Sign In…' : 'Checking sign-in session…'}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
