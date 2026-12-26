'use client';

export type RingtoneId = 'classic_bell' | 'morning_flute' | 'chime' | 'loud_alarm';
export type BreathSoundId =
  | 'water_stream'
  | 'bansuri_flute'
  | 'sitar_strings'
  | 'wind_breeze'
  | 'soft_whistle'
  | 'om_tanpura'
  | 'bell'
  | 'rain_drops'
  | 'ocean_waves'
  | 'forest_chimes'
  | 'beep'
  | 'meditation_music'
  | 'silent';

export type InhaleSoundId = BreathSoundId;

export const BREATH_SOUND_OPTIONS: Array<{ id: BreathSoundId; label: string; tag: string }> = [
  { id: 'water_stream', label: 'Flowing Water', tag: 'Nature' },
  { id: 'bansuri_flute', label: 'Bamboo Flute', tag: 'Instrument' },
  { id: 'sitar_strings', label: 'Sitar Strings', tag: 'Instrument' },
  { id: 'wind_breeze', label: 'Mountain Wind', tag: 'Nature' },
  { id: 'soft_whistle', label: 'Soft Whistle', tag: 'Breath' },
  { id: 'om_tanpura', label: 'Om Tanpura', tag: 'Mantra' },
  { id: 'bell', label: 'Singing Bowl / Bell', tag: 'Resonance' },
  { id: 'rain_drops', label: 'Gentle Rain', tag: 'Nature' },
  { id: 'ocean_waves', label: 'Ocean Waves', tag: 'Nature' },
  { id: 'forest_chimes', label: 'Wind Chimes', tag: 'Chime' },
  { id: 'beep', label: 'Soft Beep', tag: 'Cue' },
  { id: 'silent', label: 'Silent', tag: 'Mute' },
];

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

/** Crisp 1-second mechanical watch "Tik" sound for Pranayama Holds & Stopwatch. */
export function playClockTickSound(): void {
  try {
    playTone(1900, 0.0, 0.022, 'triangle', 0.2);
    playTone(950, 0.004, 0.028, 'sine', 0.14);
  } catch {
    // Ignore audio context restriction
  }
}

interface ActiveBreathSession {
  stopFns: Array<() => void>;
  timers: Array<ReturnType<typeof setInterval> | ReturnType<typeof setTimeout>>;
  masterGain: GainNode;
}

let activeBreathSession: ActiveBreathSession | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  // Pink-ish smooth noise for natural water, wind, rain & waves
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
  }
  cachedNoiseBuffer = buf;
  return buf;
}

/** Smoothly fades out & stops any currently playing Inhale/Exhale ambient or instrument sound. */
export function stopBreathSound(): void {
  const s = activeBreathSession;
  activeBreathSession = null;
  if (!s) return;
  for (const t of s.timers) {
    clearInterval(t);
    clearTimeout(t);
  }
  try {
    const ctx = getAudioContext();
    if (ctx) {
      const now = ctx.currentTime;
      s.masterGain.gain.cancelScheduledValues(now);
      s.masterGain.gain.setValueAtTime(Math.max(0.0001, s.masterGain.gain.value), now);
      s.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    }
  } catch {}
  setTimeout(() => {
    for (const fn of s.stopFns) {
      try {
        fn();
      } catch {}
    }
    try {
      s.masterGain.disconnect();
    } catch {}
  }, 170);
}

/**
 * Starts a continuous, organic 60s–120s Pranayama soundscape for Inhale or Exhale.
 * Automatically stops after `durationSec` (default 90s) or immediately when `stopBreathSound()` is called.
 */
export function startBreathSound(rawId: BreathSoundId = 'bell', durationSec = 90): void {
  stopBreathSound();
  const id: BreathSoundId = rawId === 'meditation_music' ? 'om_tanpura' : rawId;
  if (id === 'silent') return;

  const ctx = getAudioContext();
  if (!ctx) return;

  const cleanSec = Math.max(2, Math.min(120, durationSec));
  const master = ctx.createGain();
  const now = ctx.currentTime;
  master.gain.setValueAtTime(0.001, now);
  master.gain.linearRampToValueAtTime(0.95, now + 0.25);
  master.connect(ctx.destination);

  const session: ActiveBreathSession = {
    stopFns: [],
    timers: [],
    masterGain: master,
  };
  activeBreathSession = session;

  const spawnOsc = (
    freq: number,
    type: OscillatorType,
    vol: number,
    attack = 0.2,
    decaySec?: number
  ) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    if (decaySec) {
      g.gain.exponentialRampToValueAtTime(0.0001, t + decaySec);
    }
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    if (decaySec) {
      osc.stop(t + decaySec + 0.05);
    } else {
      session.stopFns.push(() => {
        osc.stop();
        osc.disconnect();
      });
    }
    return { osc, gain: g };
  };

  const spawnNoiseLoop = (filterType: BiquadFilterType, baseFreq: number, q: number, vol: number) => {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(baseFreq, ctx.currentTime);
    filter.Q.setValueAtTime(q, ctx.currentTime);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, ctx.currentTime);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
    session.stopFns.push(() => {
      src.stop();
      src.disconnect();
    });
    return { filter, gain: g };
  };

  if (id === 'beep') {
    const t = setInterval(() => spawnOsc(880, 'sine', 0.2, 0.02, 0.22), 2000);
    spawnOsc(880, 'sine', 0.2, 0.02, 0.22);
    session.timers.push(t);
  } else if (id === 'water_stream') {
    const { filter } = spawnNoiseLoop('bandpass', 720, 1.4, 0.42);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(0.32, now);
    lfoGain.gain.setValueAtTime(280, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    session.stopFns.push(() => lfo.stop());
    // Gentle water droplets
    const t = setInterval(() => {
      const f = 900 + Math.random() * 900;
      spawnOsc(f, 'sine', 0.055, 0.015, 0.16);
    }, 650);
    session.timers.push(t);
  } else if (id === 'rain_drops') {
    spawnNoiseLoop('highpass', 1100, 0.7, 0.26);
    spawnNoiseLoop('lowpass', 3200, 0.6, 0.18);
    const t = setInterval(() => {
      const f = 1400 + Math.random() * 1400;
      spawnOsc(f, 'sine', 0.035, 0.01, 0.1);
    }, 450);
    session.timers.push(t);
  } else if (id === 'wind_breeze') {
    const { filter, gain } = spawnNoiseLoop('bandpass', 420, 2.5, 0.45);
    const lfo = ctx.createOscillator();
    const lfoFreq = ctx.createGain();
    const lfoAmp = ctx.createGain();
    lfo.frequency.setValueAtTime(0.14, now);
    lfoFreq.gain.setValueAtTime(260, now);
    lfoAmp.gain.setValueAtTime(0.22, now);
    lfo.connect(lfoFreq);
    lfoFreq.connect(filter.frequency);
    lfo.connect(lfoAmp);
    lfoAmp.connect(gain.gain);
    lfo.start();
    session.stopFns.push(() => lfo.stop());
  } else if (id === 'ocean_waves') {
    const { filter, gain } = spawnNoiseLoop('lowpass', 460, 0.9, 0.4);
    const lfo = ctx.createOscillator();
    const lfoF = ctx.createGain();
    const lfoG = ctx.createGain();
    lfo.frequency.setValueAtTime(0.1, now);
    lfoF.gain.setValueAtTime(340, now);
    lfoG.gain.setValueAtTime(0.28, now);
    lfo.connect(lfoF);
    lfoF.connect(filter.frequency);
    lfo.connect(lfoG);
    lfoG.connect(gain.gain);
    lfo.start();
    session.stopFns.push(() => lfo.stop());
  } else if (id === 'bansuri_flute') {
    // Raag Yaman / calm bamboo flute notes with subtle breath air
    spawnNoiseLoop('bandpass', 1100, 3.2, 0.07);
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33];
    let step = 0;
    const playNote = () => {
      const f = notes[step % notes.length];
      step += 1;
      const { osc } = spawnOsc(f, 'sine', 0.16, 0.35, 2.2);
      // Warm gentle flute vibrato
      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      vib.frequency.setValueAtTime(4.5, ctx.currentTime);
      vibG.gain.setValueAtTime(3.2, ctx.currentTime);
      vib.connect(vibG);
      vibG.connect(osc.frequency);
      vib.start();
      vib.stop(ctx.currentTime + 2.2);
    };
    playNote();
    const t = setInterval(playNote, 1850);
    session.timers.push(t);
  } else if (id === 'sitar_strings') {
    // Tanpura root Sa + G3 drone + plucked harmonic sitar strings
    spawnOsc(130.81, 'sine', 0.09, 0.5);
    spawnOsc(196.0, 'sine', 0.06, 0.6);
    const ragaNotes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63];
    let idx = 0;
    const pluck = () => {
      const f = ragaNotes[idx % ragaNotes.length];
      idx += 1;
      spawnOsc(f, 'sawtooth', 0.065, 0.015, 1.8);
      spawnOsc(f * 2, 'triangle', 0.045, 0.015, 1.3);
    };
    pluck();
    const t = setInterval(pluck, 1300);
    session.timers.push(t);
  } else if (id === 'soft_whistle') {
    // Airy calm whistle melody + soft breeze
    spawnNoiseLoop('bandpass', 1500, 4.5, 0.05);
    const wNotes = [880, 987.77, 1046.5, 987.77, 783.99, 880];
    let wi = 0;
    const playWhistle = () => {
      const f = wNotes[wi % wNotes.length];
      wi += 1;
      const { osc } = spawnOsc(f, 'sine', 0.11, 0.3, 2.0);
      osc.frequency.exponentialRampToValueAtTime(f * 1.015, ctx.currentTime + 1.0);
    };
    playWhistle();
    const t = setInterval(playWhistle, 1900);
    session.timers.push(t);
  } else if (id === 'om_tanpura') {
    // Deep Sa-Pa-Sa meditative Om resonance
    spawnOsc(130.81, 'sine', 0.16, 0.5);
    spawnOsc(196.0, 'sine', 0.11, 0.6);
    spawnOsc(261.63, 'sine', 0.1, 0.7);
    spawnOsc(392.0, 'triangle', 0.04, 0.8);
  } else if (id === 'forest_chimes') {
    spawnNoiseLoop('bandpass', 550, 1.8, 0.12);
    const chimeNotes = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
    const ringChime = () => {
      const f = chimeNotes[Math.floor(Math.random() * chimeNotes.length)];
      spawnOsc(f, 'triangle', 0.12, 0.02, 2.2);
    };
    ringChime();
    const t = setInterval(ringChime, 1450);
    session.timers.push(t);
  } else {
    // Singing Bowl / Temple Bell
    const strikeBowl = () => {
      spawnOsc(432.0, 'sine', 0.18, 0.02, 3.8);
      spawnOsc(648.0, 'sine', 0.09, 0.03, 3.2);
      spawnOsc(864.5, 'sine', 0.05, 0.03, 2.6);
    };
    strikeBowl();
    const t = setInterval(strikeBowl, 3800);
    session.timers.push(t);
  }

  const endTimer = setTimeout(() => {
    if (activeBreathSession === session) {
      stopBreathSound();
    }
  }, cleanSec * 1000);
  session.timers.push(endTimer);
}

/** Backward-compatible wrapper used for Inhale/Exhale cues. */
export function playInhaleSound(style: BreathSoundId = 'bell', durationSec = 90): void {
  startBreathSound(style, durationSec);
}
