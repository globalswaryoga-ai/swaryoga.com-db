'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  Bell,
  Check,
  ChevronDown,
  Clock,
  Edit3,
  Flag,
  Hourglass,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import type { PlannerItem, PlannerItemType } from './types';
import { usePlannerLang } from './plannerTranslations';
import {
  BREATH_SOUND_OPTIONS,
  fireBrowserNotification,
  playClockTickSound,
  playSingleRingtoneBurst,
  startAlarmLoop,
  startBreathSound,
  stopAlarmLoop,
  stopBreathSound,
  type BreathSoundId,
  type RingtoneId,
} from '@/lib/plannerSoundEngine';

type ClockMode = 'pranayama' | 'meditation' | 'timer' | 'stopwatch';
type BreathPhase = 'inhale' | 'hold_in' | 'exhale' | 'hold_out';
type HoldTickMode = 'both' | 'inner_only' | 'outer_only' | 'off';

const DEFAULT_PRANAYAMA_RATIOS = [
  {
    title: '2:8:4:8',
    inhaleSec: 2,
    holdInSec: 8,
    exhaleSec: 4,
    holdOutSec: 8,
    targetRounds: 12,
  },
  {
    title: '3:10:6:10',
    inhaleSec: 3,
    holdInSec: 10,
    exhaleSec: 6,
    holdOutSec: 10,
    targetRounds: 12,
  },
  {
    title: '4:12:8:12',
    inhaleSec: 4,
    holdInSec: 12,
    exhaleSec: 8,
    holdOutSec: 12,
    targetRounds: 12,
  },
  {
    title: '4:16:8:16',
    inhaleSec: 4,
    holdInSec: 16,
    exhaleSec: 8,
    holdOutSec: 16,
    targetRounds: 12,
  },
] as const;

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

interface CleanSelectOption<T extends string> {
  id: T;
  label: string;
  tag?: string;
}

function AttractiveSelect<T extends string>({
  value,
  options,
  onChange,
  borderClass = 'border-slate-300',
  activeItemClass = 'bg-teal-50 text-teal-900',
  accentTextClass = 'text-teal-700',
}: {
  value: T;
  options: Array<CleanSelectOption<T>>;
  onChange: (val: T) => void;
  borderClass?: string;
  activeItemClass?: string;
  accentTextClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (ev: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const current = options.find((o) => o.id === value) || options[0];

  return (
    <div ref={wrapRef} className="relative flex-1 min-w-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl border bg-white text-[11px] sm:text-xs font-bold text-slate-900 shadow-2xs hover:bg-slate-50/80 transition cursor-pointer ${borderClass}`}
      >
        <span className="truncate">{current?.label || ''}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-slate-500 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 bottom-full mb-1.5 z-50 min-w-[175px] max-h-60 overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl ring-1 ring-slate-900/5 p-1.5 space-y-0.5">
          {options.map((opt) => {
            const isSelected = opt.id === value;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange(opt.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs transition cursor-pointer ${
                  isSelected
                    ? `${activeItemClass} font-extrabold`
                    : 'text-slate-700 font-semibold hover:bg-slate-100/80'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {opt.tag && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">
                      {opt.tag}
                    </span>
                  )}
                  {isSelected && <Check className={`w-3.5 h-3.5 ${accentTextClass}`} />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function fmtMmSs(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function fmtStopwatchMs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const cs = Math.floor((safe % 1000) / 10);
  const totalSec = Math.floor(safe / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const base = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  return hrs > 0 ? `${hrs}:${base}` : base;
}

interface Props {
  userId?: string;
  items?: PlannerItem[];
  onSaveItem?: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
    silent?: boolean;
  }) => Promise<PlannerItem | null>;
  onDeleteItem?: (id: string) => Promise<void>;
}

export default function PlannerClockSection({
  userId = 'default',
  items = [],
  onSaveItem,
  onDeleteItem,
}: Props) {
  const { t } = usePlannerLang();
  const [mode, setMode] = useState<ClockMode>('pranayama');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [cueTone, setCueTone] = useState<RingtoneId>('morning_flute');
  const wakeLockRef = useRef<any>(null);

  const requestWakeLock = useCallback(async () => {
    try {
      if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
        wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
      }
    } catch {
      // Ignore if wake lock is unsupported
    }
  }, []);

  const releaseWakeLock = useCallback(() => {
    try {
      wakeLockRef.current?.release?.();
      wakeLockRef.current = null;
    } catch {
      // Ignore release errors
    }
  }, []);

  useEffect(() => () => {
    releaseWakeLock();
    stopAlarmLoop();
    stopBreathSound();
  }, [releaseWakeLock]);

  // ── 1. PRANAYAMA PACER STATE ──
  const [selectedPresetId, setSelectedPresetId] = useState<string>('default_1');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [inhaleSec, setInhaleSec] = useState(2);
  const [holdInSec, setHoldInSec] = useState(8);
  const [exhaleSec, setExhaleSec] = useState(4);
  const [holdOutSec, setHoldOutSec] = useState(8);
  const [targetRounds, setTargetRounds] = useState(12);
  const [pranaRunning, setPranaRunning] = useState(false);
  const [pranaPhase, setPranaPhase] = useState<BreathPhase>('inhale');
  const [pranaPhaseLeft, setPranaPhaseLeft] = useState(2);
  const [pranaRound, setPranaRound] = useState(1);
  const [pranaElapsedSec, setPranaElapsedSec] = useState(0);
  const [pranaFinished, setPranaFinished] = useState(false);
  const [inhaleSound, setInhaleSound] = useState<BreathSoundId>('bansuri_flute');
  const [exhaleSound, setExhaleSound] = useState<BreathSoundId>('water_stream');
  const [previewingSoundRole, setPreviewingSoundRole] = useState<'inhale' | 'exhale' | null>(null);
  const [holdTickMode, setHoldTickMode] = useState<HoldTickMode>('both');
  const [presetNameInput, setPresetNameInput] = useState('');
  const [savingPrana, setSavingPrana] = useState(false);
  const [savedPranaNotice, setSavedPranaNotice] = useState(false);
  const [inspectingPreset, setInspectingPreset] = useState<PlannerItem | null>(null);
  const [ratioModalOpen, setRatioModalOpen] = useState(false);
  const [medSettingsOpen, setMedSettingsOpen] = useState(false);
  const [timerSettingsOpen, setTimerSettingsOpen] = useState(false);

  const pranaSettingsStorageKey = `lp_pranayama_settings_${userId}`;

  // Restore last saved Pranayama ratio & sound settings automatically on load
  useEffect(() => {
    try {
      const raw = localStorage.getItem(pranaSettingsStorageKey);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (typeof p?.inhaleSec === 'number' && p.inhaleSec >= 1) {
        setInhaleSec(p.inhaleSec);
        setPranaPhaseLeft(p.inhaleSec);
      }
      if (typeof p?.holdInSec === 'number' && p.holdInSec >= 0) setHoldInSec(p.holdInSec);
      if (typeof p?.exhaleSec === 'number' && p.exhaleSec >= 1) setExhaleSec(p.exhaleSec);
      if (typeof p?.holdOutSec === 'number' && p.holdOutSec >= 0) setHoldOutSec(p.holdOutSec);
      if (typeof p?.targetRounds === 'number' && p.targetRounds >= 1) setTargetRounds(p.targetRounds);
      if (p?.inhaleSound) setInhaleSound(p.inhaleSound);
      if (p?.exhaleSound) setExhaleSound(p.exhaleSound);
      if (p?.holdTickMode) setHoldTickMode(p.holdTickMode);
      if (p?.selectedPresetId) setSelectedPresetId(p.selectedPresetId);
    } catch {}
  }, [pranaSettingsStorageKey]);

  const savedCloudPresets = useMemo(
    () => items.filter((it) => it.itemType === 'clock_preset'),
    [items]
  );

  const hasAutoSeededDefaultsRef = useRef(false);
  const [resettingDefaults, setResettingDefaults] = useState(false);

  // Seed the 4 standard default Pranayama ratios once if user has no saved presets yet
  useEffect(() => {
    if (!onSaveItem || hasAutoSeededDefaultsRef.current) return;
    if (savedCloudPresets.length > 0) {
      hasAutoSeededDefaultsRef.current = true;
      return;
    }
    const seededKey = `lp_prana_defaults_v2_${userId}`;
    try {
      if (localStorage.getItem(seededKey) === 'done') {
        hasAutoSeededDefaultsRef.current = true;
        return;
      }
    } catch {}
    hasAutoSeededDefaultsRef.current = true;
    (async () => {
      try {
        for (const def of DEFAULT_PRANAYAMA_RATIOS) {
          await onSaveItem({
            itemType: 'clock_preset',
            title: def.title,
            category: 'Pranayama Ratio',
            data: {
              inhaleSec: def.inhaleSec,
              holdInSec: def.holdInSec,
              exhaleSec: def.exhaleSec,
              holdOutSec: def.holdOutSec,
              targetRounds: def.targetRounds,
              inhaleSound: 'bansuri_flute',
              exhaleSound: 'water_stream',
              holdTickMode: 'both',
              ratio: def.title,
            },
          });
        }
        try {
          localStorage.setItem(seededKey, 'done');
        } catch {}
      } catch {}
    })();
  }, [onSaveItem, savedCloudPresets.length, userId]);

  const handleResetDefaultRatios = async () => {
    if (!onSaveItem || resettingDefaults) return;
    setResettingDefaults(true);
    try {
      if (onDeleteItem) {
        for (const existing of savedCloudPresets) {
          await onDeleteItem(existing.id);
        }
      }
      for (const def of DEFAULT_PRANAYAMA_RATIOS) {
        await onSaveItem({
          itemType: 'clock_preset',
          title: def.title,
          category: 'Pranayama Ratio',
          data: {
            inhaleSec: def.inhaleSec,
            holdInSec: def.holdInSec,
            exhaleSec: def.exhaleSec,
            holdOutSec: def.holdOutSec,
            targetRounds: def.targetRounds,
            inhaleSound,
            exhaleSound,
            holdTickMode,
            ratio: def.title,
          },
        });
      }
    } finally {
      setResettingDefaults(false);
    }
  };

  const handleSavePranayamaPreset = async (saveAsNew = false) => {
    const cleanIn = Math.max(1, inhaleSec || 2);
    const cleanHoldIn = Math.max(0, holdInSec || 0);
    const cleanEx = Math.max(1, exhaleSec || 4);
    const cleanHoldOut = Math.max(0, holdOutSec || 0);
    const cleanRounds = Math.max(1, targetRounds || 12);

    try {
      localStorage.setItem(
        pranaSettingsStorageKey,
        JSON.stringify({
          selectedPresetId,
          inhaleSec: cleanIn,
          holdInSec: cleanHoldIn,
          exhaleSec: cleanEx,
          holdOutSec: cleanHoldOut,
          targetRounds: cleanRounds,
          inhaleSound,
          exhaleSound,
          holdTickMode,
        })
      );
    } catch {}

    setSavingPrana(true);
    try {
      if (onSaveItem) {
        const defaultLabel = `${cleanIn}:${cleanHoldIn}:${cleanEx}:${cleanHoldOut}`;
        const title = presetNameInput.trim() || defaultLabel;
        const targetId = !saveAsNew ? editingPresetId || undefined : undefined;
        const saved = await onSaveItem({
          id: targetId,
          itemType: 'clock_preset',
          title,
          category: 'Pranayama Ratio',
          data: {
            inhaleSec: cleanIn,
            holdInSec: cleanHoldIn,
            exhaleSec: cleanEx,
            holdOutSec: cleanHoldOut,
            targetRounds: cleanRounds,
            inhaleSound,
            exhaleSound,
            holdTickMode,
            ratio: `${cleanIn}:${cleanHoldIn}:${cleanEx}:${cleanHoldOut}`,
          },
        });
        if (saved?.id) {
          setSelectedPresetId(saved.id);
          setEditingPresetId(saved.id);
        }
      }
      setSavedPranaNotice(true);
      setTimeout(() => setSavedPranaNotice(false), 3000);
    } finally {
      setSavingPrana(false);
    }
  };

  const applySavedCloudPreset = (it: PlannerItem) => {
    const d = it.data || {};
    const nIn = Math.max(1, Number(d.inhaleSec) || 4);
    setPranaRunning(false);
    setPranaFinished(false);
    setSelectedPresetId(it.id);
    setInhaleSec(nIn);
    setHoldInSec(Math.max(0, Number(d.holdInSec) || 0));
    setExhaleSec(Math.max(1, Number(d.exhaleSec) || 8));
    setHoldOutSec(Math.max(0, Number(d.holdOutSec) || 0));
    setTargetRounds(Math.max(1, Number(d.targetRounds) || 12));
    if (d.inhaleSound) setInhaleSound(d.inhaleSound);
    if (d.exhaleSound) setExhaleSound(d.exhaleSound);
    if (d.holdTickMode) setHoldTickMode(d.holdTickMode);
    setPranaPhase('inhale');
    setPranaPhaseLeft(nIn);
    setPranaRound(1);
    setPranaElapsedSec(0);
  };

  const isHoldTickActive = useCallback(
    (phase: BreathPhase): boolean => {
      if (holdTickMode === 'off') return false;
      if (phase === 'hold_in') return holdTickMode === 'both' || holdTickMode === 'inner_only';
      if (phase === 'hold_out') return holdTickMode === 'both' || holdTickMode === 'outer_only';
      return false;
    },
    [holdTickMode]
  );

  const pranaRatioText = useMemo(() => {
    const nums = [inhaleSec, holdInSec, exhaleSec, holdOutSec].filter((n) => n > 0);
    if (nums.length === 0) return '—';
    const d = nums.reduce((acc, v) => gcd(acc, v), nums[0]);
    return `${Math.round(inhaleSec / d)} : ${Math.round(holdInSec / d)} : ${Math.round(
      exhaleSec / d
    )} : ${Math.round(holdOutSec / d)}`;
  }, [inhaleSec, holdInSec, exhaleSec, holdOutSec]);

  const resetPranayama = () => {
    stopBreathSound();
    setPreviewingSoundRole(null);
    setPranaRunning(false);
    setPranaFinished(false);
    setPranaPhase('inhale');
    setPranaPhaseLeft(Math.max(1, inhaleSec));
    setPranaRound(1);
    setPranaElapsedSec(0);
    releaseWakeLock();
  };

  const toggleSoundPreview = (role: 'inhale' | 'exhale') => {
    if (previewingSoundRole === role) {
      stopBreathSound();
      setPreviewingSoundRole(null);
      return;
    }
    const snd = role === 'inhale' ? inhaleSound : exhaleSound;
    startBreathSound(snd, 90);
    setPreviewingSoundRole(role);
  };

  const playCue = useCallback(
    (strong = false) => {
      if (soundEnabled) {
        if (strong) playSingleRingtoneBurst('classic_bell');
        else playSingleRingtoneBurst(cueTone);
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(strong ? [250, 120, 250] : [80]);
        } catch {
          // Ignore vibrate denial
        }
      }
    },
    [soundEnabled, cueTone]
  );

  useEffect(() => {
    if (!pranaRunning) return;
    requestWakeLock();
    const timer = setInterval(() => {
      setPranaElapsedSec((s) => s + 1);
      setPranaPhaseLeft((prev) => {
        if (prev > 1) {
          // Play crisp 1-second "Tik-Tik" ONLY during inner hold and/or outer hold
          if (soundEnabled && isHoldTickActive(pranaPhase)) {
            playClockTickSound();
          }
          return prev - 1;
        }

        // Transition to next non-zero breath phase
        const allPhases: Array<{ phase: BreathPhase; secs: number }> = [
          { phase: 'inhale', secs: Math.max(1, inhaleSec) },
          { phase: 'hold_in', secs: Math.max(0, holdInSec) },
          { phase: 'exhale', secs: Math.max(1, exhaleSec) },
          { phase: 'hold_out', secs: Math.max(0, holdOutSec) },
        ];
        const phases = allPhases.filter((x) => x.secs > 0);

        const curIdx = phases.findIndex((x) => x.phase === pranaPhase);
        const nextIdx = (curIdx + 1) % phases.length;
        const wrappedRound = nextIdx === 0;

        if (wrappedRound && pranaRound >= targetRounds) {
          stopBreathSound();
          setPranaRunning(false);
          setPranaFinished(true);
          releaseWakeLock();
          playCue(true);
          return 0;
        }

        if (wrappedRound) {
          setPranaRound((r) => r + 1);
        }
        const nextPhase = phases[nextIdx].phase;
        setPranaPhase(nextPhase);
        if (soundEnabled) {
          if (nextPhase === 'inhale') {
            startBreathSound(inhaleSound, Math.max(60, inhaleSec));
          } else if (nextPhase === 'exhale') {
            startBreathSound(exhaleSound, Math.max(60, exhaleSec));
          } else {
            // Stop ambient/music on holds so only crisp 1s "Tik-Tik" plays cleanly
            stopBreathSound();
            if (isHoldTickActive(nextPhase)) {
              playClockTickSound();
            }
          }
        } else {
          stopBreathSound();
        }
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate([70]);
          } catch {}
        }
        return phases[nextIdx].secs;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [
    pranaRunning,
    pranaPhase,
    pranaRound,
    targetRounds,
    inhaleSec,
    holdInSec,
    exhaleSec,
    holdOutSec,
    soundEnabled,
    inhaleSound,
    exhaleSound,
    isHoldTickActive,
    playCue,
    requestWakeLock,
    releaseWakeLock,
  ]);

  const phaseMeta = useMemo(() => {
    if (pranaPhase === 'inhale') {
      return {
        label: 'Inhale Slowly',
        sub: 'Fill lungs smoothly (Puraka)',
        ring: 'border-emerald-400 bg-emerald-50 text-emerald-950 scale-105',
      };
    }
    if (pranaPhase === 'hold_in') {
      return {
        label: 'Hold Breath',
        sub: 'Gentle Kumbhaka',
        ring: 'border-amber-400 bg-amber-50 text-amber-950 scale-105',
      };
    }
    if (pranaPhase === 'exhale') {
      return {
        label: 'Exhale Smoothly',
        sub: 'Release tension (Rechaka)',
        ring: 'border-sky-400 bg-sky-50 text-sky-950 scale-95',
      };
    }
    return {
      label: 'Hold Out',
      sub: 'Bahya Kumbhaka',
      ring: 'border-violet-400 bg-violet-50 text-violet-950 scale-95',
    };
  }, [pranaPhase]);

  // ── 2. MEDITATION TIMER STATE ──
  const [medMinutes, setMedMinutes] = useState(15);
  const [medLeftSec, setMedLeftSec] = useState(15 * 60);
  const [medIntervalMin, setMedIntervalMin] = useState(0); // 0 = off, 5 = every 5m, 10 = every 10m
  const [medRunning, setMedRunning] = useState(false);
  const [medCompleted, setMedCompleted] = useState(false);

  const selectMeditationMinutes = (mins: number) => {
    const clean = Math.max(1, Math.min(180, mins));
    stopAlarmLoop();
    setMedRunning(false);
    setMedCompleted(false);
    setMedMinutes(clean);
    setMedLeftSec(clean * 60);
  };

  useEffect(() => {
    if (!medRunning) return;
    requestWakeLock();
    const timer = setInterval(() => {
      setMedLeftSec((prev) => {
        if (prev <= 1) {
          setMedRunning(false);
          setMedCompleted(true);
          releaseWakeLock();
          if (soundEnabled) {
            startAlarmLoop(cueTone);
          }
          return 0;
        }
        const nextVal = prev - 1;
        const elapsed = medMinutes * 60 - nextVal;
        if (medIntervalMin > 0 && elapsed > 0 && elapsed % (medIntervalMin * 60) === 0) {
          playCue(false);
        }
        return nextVal;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [medRunning, medMinutes, medIntervalMin, soundEnabled, cueTone, playCue, requestWakeLock, releaseWakeLock]);

  const medProgressPct = medMinutes > 0 ? Math.round(((medMinutes * 60 - medLeftSec) / (medMinutes * 60)) * 100) : 0;

  // ── AUTO-LOG COMPLETED PRANAYAMA & MEDITATION SESSIONS FOR MY GROWTH ──
  const loggedPranaRunRef = useRef(false);
  const loggedMedRunRef = useRef(false);

  useEffect(() => {
    if (pranaRunning) loggedPranaRunRef.current = false;
  }, [pranaRunning]);

  useEffect(() => {
    if (medRunning) loggedMedRunRef.current = false;
  }, [medRunning]);

  useEffect(() => {
    if (!pranaFinished || loggedPranaRunRef.current || !onSaveItem) return;
    loggedPranaRunRef.current = true;
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const cycleSec =
      Math.max(1, inhaleSec) + Math.max(0, holdInSec) + Math.max(1, exhaleSec) + Math.max(0, holdOutSec);
    const actualSec = Math.max(pranaElapsedSec, cycleSec * Math.max(1, targetRounds));
    void onSaveItem({
      itemType: 'sadhana_session',
      title: `Pranayama (${pranaRatioText})`,
      category: 'pranayama',
      data: {
        kind: 'pranayama',
        durationSec: actualSec,
        rounds: targetRounds,
        ratioLabel: pranaRatioText,
        date: dateStr,
        time: timeStr,
      },
      silent: true,
    });
  }, [
    pranaFinished,
    onSaveItem,
    inhaleSec,
    holdInSec,
    exhaleSec,
    holdOutSec,
    targetRounds,
    pranaElapsedSec,
    pranaRatioText,
  ]);

  useEffect(() => {
    if (!medCompleted || loggedMedRunRef.current || !onSaveItem) return;
    loggedMedRunRef.current = true;
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    void onSaveItem({
      itemType: 'sadhana_session',
      title: `Meditation (${medMinutes} min)`,
      category: 'meditation',
      data: {
        kind: 'meditation',
        durationSec: Math.max(60, medMinutes * 60),
        rounds: 1,
        date: dateStr,
        time: timeStr,
      },
      silent: true,
    });
  }, [medCompleted, medMinutes, onSaveItem]);

  // ── 3. CUSTOM COUNTDOWN TIMER STATE ──
  const [timerHours, setTimerHours] = useState(0);
  const [timerMinutes, setTimerMinutes] = useState(5);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerLeftSec, setTimerLeftSec] = useState(5 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerLabel, setTimerLabel] = useState('');
  const [timerBeepTone, setTimerBeepTone] = useState<RingtoneId>('loud_alarm');

  const configuredTimerTotalSec = Math.max(
    1,
    timerHours * 3600 + timerMinutes * 60 + timerSeconds
  );

  const applyCustomTimerDuration = (h: number, m: number, s: number) => {
    const cleanH = Math.max(0, Math.min(23, h));
    const cleanM = Math.max(0, Math.min(59, m));
    const cleanS = Math.max(0, Math.min(59, s));
    stopAlarmLoop();
    setTimerRunning(false);
    setTimerFinished(false);
    setTimerHours(cleanH);
    setTimerMinutes(cleanM);
    setTimerSeconds(cleanS);
    const total = cleanH * 3600 + cleanM * 60 + cleanS;
    setTimerLeftSec(total > 0 ? total : 60);
  };

  const quickAddTimerSeconds = (addSec: number) => {
    stopAlarmLoop();
    setTimerFinished(false);
    const base = timerRunning ? timerLeftSec : timerHours * 3600 + timerMinutes * 60 + timerSeconds;
    const nextTotal = Math.min(24 * 3600 - 1, Math.max(1, base + addSec));
    const h = Math.floor(nextTotal / 3600);
    const m = Math.floor((nextTotal % 3600) / 60);
    const s = nextTotal % 60;
    if (!timerRunning) {
      setTimerHours(h);
      setTimerMinutes(m);
      setTimerSeconds(s);
    }
    setTimerLeftSec(nextTotal);
  };

  useEffect(() => {
    if (!timerRunning) return;
    requestWakeLock();
    const id = setInterval(() => {
      setTimerLeftSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setTimerFinished(true);
          releaseWakeLock();
          if (soundEnabled) {
            startAlarmLoop(timerBeepTone);
          }
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            try {
              navigator.vibrate([350, 150, 350, 150, 350]);
            } catch {}
          }
          fireBrowserNotification(
            timerLabel.trim() ? `⏰ Timer Done: ${timerLabel.trim()}` : '⏰ Your Timer is Complete!',
            'Tap Stop Beep in Life Planner Clock to silence.'
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, soundEnabled, timerBeepTone, timerLabel, requestWakeLock, releaseWakeLock]);

  const timerProgressPct =
    configuredTimerTotalSec > 0
      ? Math.min(100, Math.round(((configuredTimerTotalSec - timerLeftSec) / configuredTimerTotalSec) * 100))
      : 0;

  // ── 4. STOPWATCH STATE ──
  const [swRunning, setSwRunning] = useState(false);
  const [swElapsedMs, setSwElapsedMs] = useState(0);
  const [swTickEnabled, setSwTickEnabled] = useState(true);
  const [swLaps, setSwLaps] = useState<Array<{ lap: number; splitMs: number; totalMs: number }>>([]);
  const swStartRef = useRef<number>(0);
  const swAccumRef = useRef<number>(0);
  const swLastTickSecRef = useRef<number>(0);

  useEffect(() => {
    if (!swRunning) return;
    swStartRef.current = performance.now();
    const timer = setInterval(() => {
      const nextMs = swAccumRef.current + (performance.now() - swStartRef.current);
      setSwElapsedMs(nextMs);
      const wholeSec = Math.floor(nextMs / 1000);
      if (wholeSec > swLastTickSecRef.current) {
        swLastTickSecRef.current = wholeSec;
        if (soundEnabled && swTickEnabled) {
          playClockTickSound();
        }
      }
    }, 35);
    return () => {
      swAccumRef.current += performance.now() - swStartRef.current;
      clearInterval(timer);
    };
  }, [swRunning, soundEnabled, swTickEnabled]);

  const handleStopwatchReset = () => {
    setSwRunning(false);
    swAccumRef.current = 0;
    swLastTickSecRef.current = 0;
    setSwElapsedMs(0);
    setSwLaps([]);
  };

  const handleStopwatchLap = () => {
    const prevTotal = swLaps[0]?.totalMs || 0;
    const splitMs = Math.max(0, swElapsedMs - prevTotal);
    setSwLaps((prev) => [{ lap: prev.length + 1, splitMs, totalMs: swElapsedMs }, ...prev]);
  };

  return (
    <div className="space-y-3.5">
      {/* Compact Header Strip */}
      <div className="bg-gradient-to-r from-[#0f5132] via-[#0f766e] to-[#065f46] rounded-2xl px-3.5 py-2.5 text-white flex items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Clock className="w-4 h-4 text-amber-300 shrink-0" />
          <h2 className="text-sm sm:text-base font-extrabold !text-white truncate">
            {t('home.clockTitle')}
          </h2>
          <span className="hidden sm:inline text-[11px] font-medium text-teal-100/90 truncate">
            • Pranayama, Meditation, Timer &amp; Stopwatch
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            setSoundEnabled((s) => {
              if (s) {
                stopBreathSound();
                stopAlarmLoop();
                setPreviewingSoundRole(null);
              }
              return !s;
            })
          }
          className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
          title={soundEnabled ? 'Mute Timer Chimes' : 'Enable Timer Chimes'}
          aria-label={soundEnabled ? 'Mute Timer Chimes' : 'Enable Timer Chimes'}
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
      </div>

      {/* Mode Switcher — 4 Pastel Symbolic Cards in 1 single row even on mobile */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {(
          [
            {
              id: 'pranayama',
              label: t('clock.pranayama'),
              icon: Wind,
              activeCls: 'bg-teal-700 !text-white border-teal-700 shadow-sm',
              idleCls: 'bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0] text-emerald-900',
            },
            {
              id: 'meditation',
              label: t('clock.meditation'),
              icon: Sparkles,
              activeCls: 'bg-purple-700 !text-white border-purple-700 shadow-sm',
              idleCls: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 border-[#E9D5FF] text-purple-900',
            },
            {
              id: 'timer',
              label: t('clock.timer'),
              icon: Hourglass,
              activeCls: 'bg-sky-700 !text-white border-sky-700 shadow-sm',
              idleCls: 'bg-[#F0F9FF] hover:bg-[#E0F2FE]/80 border-[#BAE6FD] text-sky-900',
            },
            {
              id: 'stopwatch',
              label: t('clock.stopwatch'),
              icon: Timer,
              activeCls: 'bg-amber-600 !text-white border-amber-600 shadow-sm',
              idleCls: 'bg-[#FEF3C7]/80 hover:bg-[#FDE68A]/70 border-[#FDE68A] text-amber-950',
            },
          ] as Array<{
            id: ClockMode;
            label: string;
            icon: React.ComponentType<{ className?: string }>;
            activeCls: string;
            idleCls: string;
          }>
        ).map((m) => {
          const MIcon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                stopBreathSound();
                setPreviewingSoundRole(null);
                setMode(m.id);
              }}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2.5 px-1 sm:px-3 rounded-2xl border text-[10px] sm:text-sm font-extrabold transition cursor-pointer ${
                active ? m.activeCls : m.idleCls
              }`}
            >
              <MIcon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full leading-tight">{m.label}</span>
            </button>
          );
        })}
      </div>

      {/* ═════════════════════════════════════════════ */}
      {/* 1. PRANAYAMA PACER (CLEAN NO-SCROLL SCREEN + POPUP) */}
      {/* ═════════════════════════════════════════════ */}
      {mode === 'pranayama' && (() => {
        const curInLabel =
          BREATH_SOUND_OPTIONS.find((o) => o.id === inhaleSound)?.label.replace(/^[^\w]+/, '').trim() || 'Flute';
        const curExLabel =
          BREATH_SOUND_OPTIONS.find((o) => o.id === exhaleSound)?.label.replace(/^[^\w]+/, '').trim() || 'Water';
        return (
        <div className="space-y-3.5">
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 flex flex-col items-center text-center space-y-4 shadow-xs">
            <div className="flex items-center gap-2.5 text-xs font-extrabold text-slate-600">
              <span className="px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-900">
                Round {pranaRound} / {targetRounds}
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                Elapsed {fmtMmSs(pranaElapsedSec)}
              </span>
            </div>

            <div
              className={`w-44 h-44 sm:w-52 sm:h-52 rounded-full border-[6px] flex flex-col items-center justify-center p-4 transition-all duration-700 shadow-inner ${phaseMeta.ring}`}
            >
              <div className="text-4xl sm:text-5xl font-black font-mono leading-none">
                {pranaFinished ? '✓' : pranaPhaseLeft}
              </div>
              <div className="text-sm sm:text-base font-extrabold mt-2">
                {pranaFinished ? 'Pranayama Complete' : phaseMeta.label}
              </div>
              <div className="text-[11px] font-semibold opacity-75 mt-0.5">
                {pranaFinished ? 'Sit silently & observe your breath' : phaseMeta.sub}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewingSoundRole(null);
                  if (pranaFinished) resetPranayama();
                  if (!pranaRunning) {
                    if (soundEnabled) {
                      if (pranaPhase === 'inhale') startBreathSound(inhaleSound, Math.max(60, inhaleSec));
                      else if (pranaPhase === 'exhale') startBreathSound(exhaleSound, Math.max(60, exhaleSec));
                      else if (isHoldTickActive(pranaPhase)) playClockTickSound();
                    }
                  } else {
                    stopBreathSound();
                  }
                  setPranaRunning((r) => !r);
                }}
                className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
              >
                {pranaRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{pranaRunning ? t('clock.pause') : pranaFinished ? t('clock.reset') : t('clock.start')}</span>
              </button>

              <button
                type="button"
                onClick={resetPranayama}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t('clock.reset')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingPresetId(null);
                  setPresetNameInput('');
                  setRatioModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#C7D2FE] text-indigo-900 text-xs sm:text-sm font-extrabold shadow-2xs cursor-pointer"
              >
                <Settings className="w-4 h-4 text-indigo-700" />
                <span>{t('clock.ratioSounds')}</span>
              </button>
            </div>

            <div className="inline-flex flex-wrap items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700">
              <span>
                Ratio {inhaleSec}-{holdInSec}-{exhaleSec}-{holdOutSec}s
              </span>
              <span className="text-slate-400">•</span>
              <span className="text-emerald-800">
                {curInLabel} → {curExLabel}
              </span>
            </div>
          </div>

          {/* 4 Default Editable Pranayama Ratios (or user's saved ratios) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                {t('clock.savedRatios')} ({savedCloudPresets.length > 0 ? savedCloudPresets.length : DEFAULT_PRANAYAMA_RATIOS.length})
              </div>
              {onSaveItem && (
                <button
                  type="button"
                  disabled={resettingDefaults}
                  onClick={handleResetDefaultRatios}
                  className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer disabled:opacity-50"
                  title="Restore 4 default ratios: 2:8:4:8, 3:10:6:10, 4:12:8:12, 4:16:8:16"
                >
                  {resettingDefaults ? '...' : t('clock.resetDefaults')}
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
              {(savedCloudPresets.length > 0
                ? savedCloudPresets
                : DEFAULT_PRANAYAMA_RATIOS.map((d, idx) => ({
                    id: `virtual_${idx}`,
                    userId,
                    itemType: 'clock_preset' as const,
                    title: d.title,
                    category: 'Pranayama Ratio',
                    data: d,
                    sortOrder: idx,
                    createdAt: '',
                    updatedAt: '',
                  }))
              ).map((sp, spIdx) => {
                const d = sp.data || {};
                const active = selectedPresetId === sp.id;
                const compactSeq = `${d.inhaleSec || 2}:${d.holdInSec ?? 8}:${d.exhaleSec || 4}:${d.holdOutSec ?? 8}`;
                const journalPalettes = [
                  'bg-[#EFF6FF] hover:bg-[#DBEAFE]/70 border-[#BFDBFE] text-blue-950',
                  'bg-[#FEF3C7]/75 hover:bg-[#FDE68A]/70 border-[#FDE68A] text-amber-950',
                  'bg-[#ECFDF5] hover:bg-[#D1FAE5]/70 border-[#A7F3D0] text-emerald-950',
                  'bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 border-[#E9D5FF] text-purple-950',
                ];
                const pal = journalPalettes[spIdx % journalPalettes.length];
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setInspectingPreset(sp)}
                    className={`p-2 sm:p-2.5 rounded-2xl border text-center transition cursor-pointer min-w-0 shadow-2xs ${pal} ${
                      active ? 'ring-2 ring-teal-600' : ''
                    }`}
                    title={`Click to use or edit ${sp.title}`}
                  >
                    <div className="text-xs sm:text-sm font-black truncate">
                      {compactSeq}
                    </div>
                    <div className="text-[10px] font-semibold opacity-75 truncate mt-0.5">
                      {d.targetRounds || 12}R • {sp.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ratio & Breath Sounds Setup Popup Modal (Opens Only via Button!) */}
          {ratioModalOpen && (
            <div
              onClick={() => {
                stopBreathSound();
                setPreviewingSoundRole(null);
                setRatioModalOpen(false);
              }}
              className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start sm:items-center justify-center pt-16 sm:pt-4 px-3 sm:px-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-xl max-h-[84vh] overflow-y-auto rounded-3xl bg-white border border-teal-200 shadow-2xl p-4 sm:p-5 space-y-3.5 text-left"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Ratio &amp; Breath Sounds
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Current ratio: <strong className="text-teal-800">{pranaRatioText}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopBreathSound();
                      setPreviewingSoundRole(null);
                      setRatioModalOpen(false);
                    }}
                    className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                    aria-label="Close Ratio Settings"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Quick Default Breath Ratios (Directly Editable Seconds) */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-slate-500 uppercase">Default Ratios</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {DEFAULT_PRANAYAMA_RATIOS.map((def) => (
                      <button
                        key={def.title}
                        type="button"
                        onClick={() => {
                          setPranaRunning(false);
                          setPranaFinished(false);
                          setInhaleSec(def.inhaleSec);
                          setHoldInSec(def.holdInSec);
                          setExhaleSec(def.exhaleSec);
                          setHoldOutSec(def.holdOutSec);
                          setTargetRounds(def.targetRounds);
                          setPranaPhase('inhale');
                          setPranaPhaseLeft(def.inhaleSec);
                          setPranaRound(1);
                          setPranaElapsedSec(0);
                          if (!presetNameInput.trim()) {
                            setPresetNameInput(def.title);
                          }
                        }}
                        className="px-2.5 py-1 rounded-xl border border-teal-200 bg-teal-50/80 hover:bg-teal-100 text-teal-900 text-[11px] font-extrabold cursor-pointer"
                      >
                        {def.title}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4 Pastel Seconds Boxes in 1 Row */}
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
                  <div className="p-1.5 sm:p-2 rounded-2xl border bg-[#ECFDF5] border-[#A7F3D0]">
                    <label className="block text-[10px] font-extrabold text-emerald-900 mb-1 truncate">
                      {t('clock.inhale')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={inhaleSec}
                      onChange={(e) => {
                        const v = Math.max(1, Number(e.target.value) || 1);
                        setSelectedPresetId('custom');
                        setInhaleSec(v);
                        if (!pranaRunning && pranaPhase === 'inhale') setPranaPhaseLeft(v);
                      }}
                      className="w-full px-1.5 sm:px-2 py-1 rounded-xl border border-[#A7F3D0] bg-white text-xs font-extrabold text-emerald-950 text-center sm:text-left"
                    />
                  </div>
                  <div className="p-1.5 sm:p-2 rounded-2xl border bg-[#FEF3C7]/75 border-[#FDE68A]">
                    <label className="block text-[10px] font-extrabold text-amber-900 mb-1 truncate">
                      {t('clock.holdIn')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={holdInSec}
                      onChange={(e) => {
                        setSelectedPresetId('custom');
                        setHoldInSec(Math.max(0, Number(e.target.value) || 0));
                      }}
                      className="w-full px-1.5 sm:px-2 py-1 rounded-xl border border-[#FDE68A] bg-white text-xs font-extrabold text-amber-950 text-center sm:text-left"
                    />
                  </div>
                  <div className="p-1.5 sm:p-2 rounded-2xl border bg-[#EFF6FF] border-[#BFDBFE]">
                    <label className="block text-[10px] font-extrabold text-blue-900 mb-1 truncate">
                      {t('clock.exhale')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={exhaleSec}
                      onChange={(e) => {
                        setSelectedPresetId('custom');
                        setExhaleSec(Math.max(1, Number(e.target.value) || 1));
                      }}
                      className="w-full px-1.5 sm:px-2 py-1 rounded-xl border border-[#BFDBFE] bg-white text-xs font-extrabold text-blue-950 text-center sm:text-left"
                    />
                  </div>
                  <div className="p-1.5 sm:p-2 rounded-2xl border bg-[#FAF5FF] border-[#E9D5FF]">
                    <label className="block text-[10px] font-extrabold text-purple-900 mb-1 truncate">
                      {t('clock.holdOut')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={holdOutSec}
                      onChange={(e) => {
                        setSelectedPresetId('custom');
                        setHoldOutSec(Math.max(0, Number(e.target.value) || 0));
                      }}
                      className="w-full px-1.5 sm:px-2 py-1 rounded-xl border border-[#E9D5FF] bg-white text-xs font-extrabold text-purple-950 text-center sm:text-left"
                    />
                  </div>
                </div>

                {/* Rounds & Hold Tik-Tik */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Rounds</label>
                    <input
                      type="number"
                      min={1}
                      max={108}
                      value={targetRounds}
                      onChange={(e) => setTargetRounds(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Hold Tik-Tik</label>
                    <AttractiveSelect<HoldTickMode>
                      value={holdTickMode}
                      onChange={setHoldTickMode}
                      options={[
                        { id: 'both', label: 'Inner & Outer' },
                        { id: 'inner_only', label: 'Inner Hold Only' },
                        { id: 'outer_only', label: 'Outer Hold Only' },
                        { id: 'off', label: 'Off' },
                      ]}
                    />
                  </div>
                </div>

                {/* Inhale & Exhale Sounds */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-2xl border bg-[#ECFDF5] border-[#A7F3D0] space-y-1.5 min-w-0">
                    <label className="block text-[10px] font-extrabold text-emerald-900 uppercase truncate">
                      Inhale Sound (60–90s)
                    </label>
                    <div className="flex items-center gap-1 min-w-0">
                      <AttractiveSelect<BreathSoundId>
                        value={inhaleSound}
                        onChange={setInhaleSound}
                        options={BREATH_SOUND_OPTIONS}
                        borderClass="border-[#A7F3D0]"
                        activeItemClass="bg-[#ECFDF5] text-emerald-950"
                        accentTextClass="text-emerald-700"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSoundPreview('inhale')}
                        className={`px-2 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer shrink-0 shadow-xs ${
                          previewingSoundRole === 'inhale'
                            ? 'bg-rose-600 text-white'
                            : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        }`}
                        title={previewingSoundRole === 'inhale' ? 'Stop preview' : 'Listen to Inhale sound'}
                      >
                        {previewingSoundRole === 'inhale' ? '■' : '▶'}
                      </button>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-2xl border bg-[#EFF6FF] border-[#BFDBFE] space-y-1.5 min-w-0">
                    <label className="block text-[10px] font-extrabold text-blue-900 uppercase truncate">
                      Exhale Sound (60–90s)
                    </label>
                    <div className="flex items-center gap-1 min-w-0">
                      <AttractiveSelect<BreathSoundId>
                        value={exhaleSound}
                        onChange={setExhaleSound}
                        options={BREATH_SOUND_OPTIONS}
                        borderClass="border-[#BFDBFE]"
                        activeItemClass="bg-[#EFF6FF] text-blue-950"
                        accentTextClass="text-blue-700"
                      />
                      <button
                        type="button"
                        onClick={() => toggleSoundPreview('exhale')}
                        className={`px-2 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer shrink-0 shadow-xs ${
                          previewingSoundRole === 'exhale'
                            ? 'bg-rose-600 text-white'
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }`}
                        title={previewingSoundRole === 'exhale' ? 'Stop preview' : 'Listen to Exhale sound'}
                      >
                        {previewingSoundRole === 'exhale' ? '■' : '▶'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* 1-Line Preset Save + Update + Done Bar */}
                <div className="pt-1 flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <input
                    type="text"
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    placeholder="Preset name (e.g. 2:8:4:8)..."
                    className="flex-1 min-w-[120px] px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                  />
                  {savedPranaNotice && (
                    <span className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-emerald-100 text-emerald-900 text-[11px] font-extrabold shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={savingPrana}
                    onClick={() => handleSavePranayamaPreset(false)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    {savingPrana ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{editingPresetId ? t('common.update') : t('common.save')}</span>
                  </button>
                  {editingPresetId && (
                    <button
                      type="button"
                      disabled={savingPrana}
                      onClick={() => handleSavePranayamaPreset(true)}
                      className="px-2.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-bold cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      Save New
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      stopBreathSound();
                      setPreviewingSoundRole(null);
                      setRatioModalOpen(false);
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer shrink-0"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Small Popup when clicking a Saved Ratio Card */}
          {inspectingPreset && (() => {
            const d = inspectingPreset.data || {};
            const inLabel =
              BREATH_SOUND_OPTIONS.find((o) => o.id === d.inhaleSound)?.label || 'Bell';
            const exLabel =
              BREATH_SOUND_OPTIONS.find((o) => o.id === d.exhaleSound)?.label || 'Water';
            return (
              <div
                onClick={() => setInspectingPreset(null)}
                className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-left"
                >
                  <div className="px-4 py-3 bg-teal-700 text-white flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold truncate">{inspectingPreset.title}</div>
                      {d.ratio && (
                        <div className="text-[11px] text-teal-100 font-mono">
                          Ratio {d.ratio}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectingPreset(null)}
                      className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                      aria-label="Close popup"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-4 space-y-3 text-xs">
                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                        <div className="text-[10px] font-bold text-emerald-700">Inhale</div>
                        <div className="text-sm font-black text-emerald-950">{d.inhaleSec || 4}s</div>
                      </div>
                      <div className="p-2 rounded-xl bg-amber-50 border border-amber-200">
                        <div className="text-[10px] font-bold text-amber-700">Hold In</div>
                        <div className="text-sm font-black text-amber-950">{d.holdInSec || 0}s</div>
                      </div>
                      <div className="p-2 rounded-xl bg-sky-50 border border-sky-200">
                        <div className="text-[10px] font-bold text-sky-700">Exhale</div>
                        <div className="text-sm font-black text-sky-950">{d.exhaleSec || 8}s</div>
                      </div>
                      <div className="p-2 rounded-xl bg-violet-50 border border-violet-200">
                        <div className="text-[10px] font-bold text-violet-700">Hold Out</div>
                        <div className="text-sm font-black text-violet-950">{d.holdOutSec || 0}s</div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1 text-[11px] font-semibold text-slate-700">
                      <div>🔁 Rounds: <strong className="text-slate-900">{d.targetRounds || 12}</strong></div>
                      <div>🌬️ Inhale Sound: <strong className="text-slate-900">{inLabel}</strong></div>
                      <div>💨 Exhale Sound: <strong className="text-slate-900">{exLabel}</strong></div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {onDeleteItem && !String(inspectingPreset.id).startsWith('virtual_') && (
                        <button
                          type="button"
                          onClick={async () => {
                            const id = inspectingPreset.id;
                            setInspectingPreset(null);
                            await onDeleteItem(id);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      )}
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button
                          type="button"
                          onClick={() => {
                            const target = inspectingPreset;
                            applySavedCloudPreset(target);
                            setEditingPresetId(
                              String(target.id).startsWith('virtual_') ? null : target.id
                            );
                            setPresetNameInput(target.title || '');
                            setInspectingPreset(null);
                            setRatioModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 font-bold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            applySavedCloudPreset(inspectingPreset);
                            setInspectingPreset(null);
                          }}
                          className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" /> Use
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
        );
      })()}

      {/* ═════════════════════════════════════════════ */}
      {/* 2. MEDITATION TIMER */}
      {/* ═════════════════════════════════════════════ */}
      {mode === 'meditation' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {[5, 10, 15, 20, 30, 45, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => selectMeditationMinutes(m)}
                className={`px-3.5 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                  medMinutes === m
                    ? 'bg-purple-700 text-white border-purple-700'
                    : 'bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100'
                }`}
              >
                {m} min
              </button>
            ))}
          </div>

          <div className="flex flex-col items-center text-center space-y-4">
            <div className="w-52 h-52 sm:w-60 sm:h-60 rounded-full border-[6px] border-purple-300 bg-gradient-to-br from-purple-50 via-white to-amber-50 flex flex-col items-center justify-center shadow-inner">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-700">
                {medCompleted ? 'Dhyana Complete 🙏' : medRunning ? 'In Stillness...' : 'Meditation Timer'}
              </span>
              <div className="text-4xl sm:text-5xl font-black font-mono text-slate-900 mt-1">
                {fmtMmSs(medLeftSec)}
              </div>
              <div className="w-28 h-1.5 rounded-full bg-purple-100 mt-3 overflow-hidden">
                <div
                  className="h-full bg-purple-600 transition-all"
                  style={{ width: `${medProgressPct}%` }}
                />
              </div>
            </div>

            {medCompleted && (
              <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                <span className="text-xs font-extrabold text-emerald-900">
                  Your meditation session is complete!
                </span>
                <button
                  type="button"
                  onClick={() => {
                    stopAlarmLoop();
                    selectMeditationMinutes(medMinutes);
                  }}
                  className="px-3 py-1 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  Stop Bell
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopAlarmLoop();
                  if (medLeftSec === 0) selectMeditationMinutes(medMinutes);
                  if (!medRunning) playCue(false);
                  setMedRunning((r) => !r);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
              >
                {medRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{medRunning ? 'Pause' : 'Start'}</span>
              </button>

              <button
                type="button"
                onClick={() => selectMeditationMinutes(medMinutes)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={() => setMedSettingsOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#FAF5FF] hover:bg-[#F3E8FF] border border-[#E9D5FF] text-purple-900 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                <Settings className="w-4 h-4 text-purple-700" />
                <span>Custom &amp; Chime</span>
              </button>
            </div>

            {medSettingsOpen && (
              <div
                onClick={() => setMedSettingsOpen(false)}
                className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start sm:items-center justify-center pt-20 sm:pt-4 px-3"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm rounded-3xl bg-white border border-purple-200 shadow-2xl p-5 space-y-4 text-left"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-900">Meditation Setup</h3>
                    <button
                      type="button"
                      onClick={() => setMedSettingsOpen(false)}
                      className="p-1.5 rounded-full bg-slate-100 text-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">Custom Minutes</label>
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={medMinutes}
                        onChange={(e) => selectMeditationMinutes(Number(e.target.value) || 1)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">Interval Chime</label>
                      <select
                        value={medIntervalMin}
                        onChange={(e) => setMedIntervalMin(Number(e.target.value) || 0)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                      >
                        <option value={0}>End Bell Only</option>
                        <option value={5}>Bell Every 5 Min</option>
                        <option value={10}>Bell Every 10 Min</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setMedSettingsOpen(false)}
                      className="px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════ */}
      {/* 3. CUSTOM COUNTDOWN TIMER WITH FINISH BEEP */}
      {/* ═════════════════════════════════════════════ */}
      {mode === 'timer' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 space-y-5 shadow-xs">
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {[
              { label: '1 min', h: 0, m: 1, s: 0 },
              { label: '2 min', h: 0, m: 2, s: 0 },
              { label: '3 min', h: 0, m: 3, s: 0 },
              { label: '5 min', h: 0, m: 5, s: 0 },
              { label: '10 min', h: 0, m: 10, s: 0 },
              { label: '15 min', h: 0, m: 15, s: 0 },
              { label: '30 min', h: 0, m: 30, s: 0 },
              { label: '45 min', h: 0, m: 45, s: 0 },
              { label: '1 hr', h: 1, m: 0, s: 0 },
            ].map((p) => {
              const active = timerHours === p.h && timerMinutes === p.m && timerSeconds === p.s;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyCustomTimerDuration(p.h, p.m, p.s)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer ${
                    active
                      ? 'bg-sky-700 text-white border-sky-700'
                      : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col items-center text-center space-y-4">
            {/* Circular Countdown */}
            <div
              className={`w-52 h-52 sm:w-60 sm:h-60 rounded-full border-[6px] flex flex-col items-center justify-center shadow-inner transition ${
                timerFinished
                  ? 'border-rose-500 bg-rose-50 animate-pulse'
                  : timerRunning
                  ? 'border-sky-500 bg-gradient-to-br from-sky-50 via-white to-teal-50'
                  : 'border-sky-300 bg-gradient-to-br from-sky-50 via-white to-slate-50'
              }`}
            >
              <span
                className={`text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1 ${
                  timerFinished ? 'text-rose-700' : 'text-sky-700'
                }`}
              >
                <AlarmClock className="w-3.5 h-3.5" />
                {timerFinished
                  ? "Time's Up! Beeping"
                  : timerRunning
                  ? timerLabel.trim() || 'Timer Running'
                  : timerLabel.trim() || 'Custom Timer'}
              </span>
              <div className="text-4xl sm:text-5xl font-black font-mono text-slate-900 mt-1">
                {fmtMmSs(timerLeftSec)}
              </div>
              <div className="w-28 h-1.5 rounded-full bg-sky-100 mt-3 overflow-hidden">
                <div
                  className={`h-full transition-all ${timerFinished ? 'bg-rose-600' : 'bg-sky-600'}`}
                  style={{ width: `${timerProgressPct}%` }}
                />
              </div>
            </div>

            {timerFinished && (
              <div className="flex flex-wrap items-center justify-center gap-2 p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-300 shadow-xs">
                <span className="text-xs sm:text-sm font-extrabold text-rose-900">
                  ⏰ {timerLabel.trim() ? `${timerLabel.trim()} finished!` : 'Your timer finished!'}
                </span>
                <button
                  type="button"
                  onClick={() => applyCustomTimerDuration(timerHours, timerMinutes, timerSeconds)}
                  className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  Stop Beep &amp; Reset
                </button>
              </div>
            )}

            {/* Quick Add Buttons (+10s / +30s / +1m / +5m) */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {[
                { label: '+10s', sec: 10 },
                { label: '+30s', sec: 30 },
                { label: '+1m', sec: 60 },
                { label: '+5m', sec: 300 },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => quickAddTimerSeconds(q.sec)}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-sky-100 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  {q.label}
                </button>
              ))}
            </div>

            {/* Start / Pause / Reset / Custom Settings */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopAlarmLoop();
                  setTimerFinished(false);
                  if (timerLeftSec === 0) {
                    setTimerLeftSec(configuredTimerTotalSec);
                  }
                  if (!timerRunning && soundEnabled) {
                    playSingleRingtoneBurst('chime');
                  }
                  setTimerRunning((r) => !r);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-sky-700 hover:bg-sky-800 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
              >
                {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{timerRunning ? 'Pause' : timerLeftSec < configuredTimerTotalSec && timerLeftSec > 0 ? 'Resume' : 'Start'}</span>
              </button>

              <button
                type="button"
                onClick={() => applyCustomTimerDuration(timerHours, timerMinutes, timerSeconds)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={() => setTimerSettingsOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-[#BAE6FD] text-sky-900 text-xs sm:text-sm font-extrabold cursor-pointer"
              >
                <Settings className="w-4 h-4 text-sky-700" />
                <span>Custom &amp; Beep</span>
              </button>
            </div>

            {timerSettingsOpen && (
              <div
                onClick={() => setTimerSettingsOpen(false)}
                className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start sm:items-center justify-center pt-20 sm:pt-4 px-3"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-md rounded-3xl bg-white border border-sky-200 shadow-2xl p-5 space-y-3.5 text-left"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-900">Custom Time &amp; Finish Beep</h3>
                    <button
                      type="button"
                      onClick={() => setTimerSettingsOpen(false)}
                      className="p-1.5 rounded-full bg-slate-100 text-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">Hours</label>
                      <input
                        type="number"
                        min={0}
                        max={23}
                        value={timerHours}
                        onChange={(e) =>
                          applyCustomTimerDuration(Number(e.target.value) || 0, timerMinutes, timerSeconds)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">Minutes</label>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={timerMinutes}
                        onChange={(e) =>
                          applyCustomTimerDuration(timerHours, Number(e.target.value) || 0, timerSeconds)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">Seconds</label>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={timerSeconds}
                        onChange={(e) =>
                          applyCustomTimerDuration(timerHours, timerMinutes, Number(e.target.value) || 0)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        Timer Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={timerLabel}
                        onChange={(e) => setTimerLabel(e.target.value)}
                        placeholder="e.g., Tea / Study / Hold Breath"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">
                        Finish Beep Sound
                      </label>
                      <div className="flex gap-1.5">
                        <AttractiveSelect<RingtoneId>
                          value={timerBeepTone}
                          onChange={setTimerBeepTone}
                          options={[
                            { id: 'loud_alarm', label: 'Loud Beep Alarm' },
                            { id: 'classic_bell', label: 'Classic Bell' },
                            { id: 'chime', label: 'Soft Chime' },
                            { id: 'morning_flute', label: 'Morning Flute' },
                          ]}
                          borderClass="border-slate-300"
                          activeItemClass="bg-sky-50 text-sky-950"
                          accentTextClass="text-sky-700"
                        />
                        <button
                          type="button"
                          onClick={() => playSingleRingtoneBurst(timerBeepTone)}
                          className="px-3 py-2 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-extrabold cursor-pointer shrink-0"
                        >
                          Test
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setTimerSettingsOpen(false)}
                      className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════ */}
      {/* 4. STOPWATCH */}
      {/* ═════════════════════════════════════════════ */}
      {mode === 'stopwatch' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 space-y-5 shadow-xs">
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="px-6 py-8 rounded-3xl bg-gradient-to-br from-amber-50 via-white to-slate-50 border-2 border-amber-200 w-full max-w-md">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 flex items-center justify-center gap-1">
                <Bell className="w-3.5 h-3.5" /> Precision Stopwatch
              </div>
              <div className="text-4xl sm:text-5xl font-black font-mono text-slate-950 mt-2">
                {fmtStopwatchMs(swElapsedMs)}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!swRunning && soundEnabled && swTickEnabled) {
                    playClockTickSound();
                  }
                  setSwRunning((r) => !r);
                }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-extrabold shadow-sm cursor-pointer"
              >
                {swRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{swRunning ? 'Pause' : swElapsedMs > 0 ? 'Resume' : 'Start'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSwTickEnabled((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl border text-xs sm:text-sm font-bold cursor-pointer ${
                  swTickEnabled
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
                title="Toggle 1-second watch tik-tik sound"
              >
                {swTickEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>1s Tik-Tik: {swTickEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                disabled={!swRunning && swElapsedMs === 0}
                onClick={handleStopwatchLap}
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-2xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-900 text-sm font-bold cursor-pointer disabled:opacity-40"
              >
                <Flag className="w-4 h-4" />
                <span>Lap</span>
              </button>

              <button
                type="button"
                onClick={handleStopwatchReset}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
            </div>

            {swLaps.length > 0 && (
              <div className="w-full max-w-md rounded-2xl border border-slate-200 overflow-hidden text-xs">
                <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex justify-between font-extrabold text-slate-600">
                  <span>Lap</span>
                  <span>Lap Time</span>
                  <span>Total</span>
                </div>
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {swLaps.map((l) => (
                    <div key={l.lap} className="px-3 py-2 flex justify-between font-mono font-bold text-slate-800">
                      <span className="text-amber-700">#{l.lap}</span>
                      <span>+{fmtStopwatchMs(l.splitMs)}</span>
                      <span>{fmtStopwatchMs(l.totalMs)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
