'use client';

export type RingtoneId = 'classic_bell' | 'morning_flute' | 'chime' | 'loud_alarm';

let activeInterval: ReturnType<typeof setInterval> | null = null;
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, startOffset: number, duration: number, type: OscillatorType, gainPeak = 0.25) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime + startOffset;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);

  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export function playSingleRingtoneBurst(ringtone: RingtoneId = 'classic_bell'): void {
  try {
    if (ringtone === 'morning_flute') {
      playTone(523.25, 0.0, 0.35, 'sine', 0.2); // C5
      playTone(659.25, 0.25, 0.35, 'sine', 0.2); // E5
      playTone(783.99, 0.5, 0.55, 'sine', 0.22); // G5
      playTone(1046.5, 0.9, 0.65, 'sine', 0.22); // C6
    } else if (ringtone === 'chime') {
      playTone(880, 0.0, 0.45, 'triangle', 0.22);
      playTone(1174.66, 0.2, 0.55, 'triangle', 0.22);
      playTone(1318.5, 0.45, 0.6, 'triangle', 0.18);
    } else if (ringtone === 'loud_alarm') {
      playTone(980, 0.0, 0.18, 'square', 0.24);
      playTone(1320, 0.22, 0.18, 'square', 0.24);
      playTone(980, 0.46, 0.18, 'square', 0.24);
      playTone(1320, 0.68, 0.28, 'square', 0.24);
    } else {
      // classic_bell
      playTone(1046.5, 0.0, 0.3, 'sine', 0.26);
      playTone(1318.5, 0.18, 0.35, 'sine', 0.26);
      playTone(1046.5, 0.55, 0.4, 'sine', 0.24);
    }
  } catch {
    // Ignore autoplay errors before first gesture
  }
}

export function startAlarmLoop(ringtone: RingtoneId = 'classic_bell'): void {
  stopAlarmLoop();
  playSingleRingtoneBurst(ringtone);
  activeInterval = setInterval(() => {
    playSingleRingtoneBurst(ringtone);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([300, 150, 300]);
      } catch {
        // Ignore vibrate rejection
      }
    }
  }, 2400);
}

export function stopAlarmLoop(): void {
  if (activeInterval) {
    clearInterval(activeInterval);
    activeInterval = null;
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function fireBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/icon.png',
      tag: `lp-${title}`,
      requireInteraction: true,
    });
  } catch {
    // Ignore notification errors in restricted contexts
  }
}
