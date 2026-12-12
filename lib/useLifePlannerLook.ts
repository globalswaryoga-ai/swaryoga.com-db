'use client';

import { useCallback, useEffect, useState } from 'react';

export type LifePlannerLook = 'web' | 'mobile';
export type LifePlannerLookPreference = 'auto' | 'web' | 'mobile';

const STORAGE_KEY = 'lp_ui_look';
const EVENT_NAME = 'lp_look_changed';

function detectNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).SwarYoga) || navigator.userAgent.includes('SwarYogaApp');
}

function readStoredPreference(): LifePlannerLookPreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('app') === 'true' || params.get('is_app') === 'true' || params.get('look') === 'mobile') {
      return 'mobile';
    }
    if (params.get('web') === 'true' || params.get('app') === 'false' || params.get('look') === 'web') {
      return 'web';
    }
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'web' || stored === 'mobile' || stored === 'auto') {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

function computeResolvedLook(pref: LifePlannerLookPreference): LifePlannerLook {
  if (pref === 'web') return 'web';
  if (pref === 'mobile') return 'mobile';
  if (typeof window === 'undefined') return 'web';
  if (detectNativeApp() || window.innerWidth < 768) return 'mobile';
  return 'web';
}

export function useLifePlannerLook() {
  const [preference, setPreference] = useState<LifePlannerLookPreference>('auto');
  const [look, setLook] = useState<LifePlannerLook>('web');
  const [isNativeApp, setIsNativeApp] = useState(false);

  const sync = useCallback(() => {
    const pref = readStoredPreference();
    setPreference(pref);
    setLook(computeResolvedLook(pref));
    setIsNativeApp(detectNativeApp());
  }, []);

  useEffect(() => {
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener(EVENT_NAME, sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener(EVENT_NAME, sync);
    };
  }, [sync]);

  const setLookPreference = useCallback((nextPref: LifePlannerLookPreference) => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, nextPref);
    } catch {
      // ignore
    }
    setPreference(nextPref);
    setLook(computeResolvedLook(nextPref));
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  }, []);

  return {
    look,
    preference,
    isMobileLook: look === 'mobile',
    isWebLook: look === 'web',
    isNativeApp,
    setLookPreference,
  };
}
