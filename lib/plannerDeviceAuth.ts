/**
 * Persistent device identity helper for Life Planner returning-device auto-login.
 * Combines native Android APK hardware ID (if running inside the APK),
 * IndexedDB, and localStorage so returning users skip OTP seamlessly.
 */

export interface PlannerDeviceCreds {
  deviceId: string;
  deviceSecret: string;
  screen?: string;
  timezone?: string;
  deviceName?: string;
}

export function getClientDeviceMeta(): { screen: string; timezone: string; deviceName: string } {
  if (typeof window === 'undefined') return { screen: '', timezone: '', deviceName: '' };
  let screen = '';
  try {
    if (window.screen?.width && window.screen?.height) {
      screen = `${window.screen.width}x${window.screen.height}`;
    }
  } catch {
    screen = '';
  }
  let timezone = '';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    timezone = '';
  }
  let deviceName = '';
  try {
    const bridge = (window as any).LifePlannerDevice;
    if (bridge && typeof bridge.getDeviceName === 'function') {
      deviceName = String(bridge.getDeviceName() || '').trim();
    }
  } catch {
    deviceName = '';
  }
  return { screen, timezone, deviceName };
}

export async function getClientDeviceMetaAsync(): Promise<{
  screen: string;
  timezone: string;
  deviceName: string;
}> {
  const base = getClientDeviceMeta();
  if (base.deviceName || typeof navigator === 'undefined') return base;
  try {
    const uaData = (navigator as any).userAgentData;
    if (uaData && typeof uaData.getHighEntropyValues === 'function') {
      const vals = await uaData.getHighEntropyValues(['model', 'platform']);
      const model = String(vals?.model || '').trim();
      const platform = String(vals?.platform || '').trim();
      if (model) {
        base.deviceName = platform && !model.toLowerCase().includes(platform.toLowerCase())
          ? `${model} (${platform})`
          : model;
      }
    }
  } catch {
    // Ignore when User-Agent Client Hints unavailable
  }
  return base;
}

const LS_KEY = 'lp_device_creds_v1';
const IDB_NAME = 'LifePlannerDeviceDB';
const IDB_STORE = 'device';
const IDB_KEY = 'trusted_creds';

function generateWebDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `lp_web_${crypto.randomUUID()}`;
  }
  return `lp_web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function readNativeAndroidDeviceId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const bridge = (window as any).LifePlannerDevice;
    if (bridge && typeof bridge.getDeviceId === 'function') {
      const id = String(bridge.getDeviceId() || '').trim();
      if (id.startsWith('lp_and_') && id.length >= 32) return id;
    }
  } catch {
    // Ignore when not running inside Android WebView
  }
  return '';
}

function readFromIndexedDB(): Promise<PlannerDeviceCreds | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readonly');
          const store = tx.objectStore(IDB_STORE);
          const getReq = store.get(IDB_KEY);
          getReq.onsuccess = () => {
            const val = getReq.result as PlannerDeviceCreds | undefined;
            db.close();
            resolve(val && val.deviceId ? val : null);
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeToIndexedDB(creds: PlannerDeviceCreds): Promise<void> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(creds, IDB_KEY);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => {
            db.close();
            resolve();
          };
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getPlannerDeviceCreds(): Promise<PlannerDeviceCreds> {
  const androidId = readNativeAndroidDeviceId();
  if (androidId) {
    return { deviceId: androidId, deviceSecret: androidId };
  }

  let fromLs: PlannerDeviceCreds | null = null;
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.deviceId) {
        fromLs = {
          deviceId: String(parsed.deviceId),
          deviceSecret: String(parsed.deviceSecret || ''),
        };
      }
    }
  } catch {
    fromLs = null;
  }

  if (fromLs && fromLs.deviceSecret) {
    return fromLs;
  }

  const fromIdb = await readFromIndexedDB();
  if (fromIdb && fromIdb.deviceSecret) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(fromIdb));
    } catch {
      // Ignore storage quota issues
    }
    return fromIdb;
  }

  if (fromLs) return fromLs;

  const fresh: PlannerDeviceCreds = { deviceId: generateWebDeviceId(), deviceSecret: '' };
  await savePlannerDeviceCreds(fresh);
  return fresh;
}

export async function savePlannerDeviceCreds(creds: PlannerDeviceCreds): Promise<void> {
  if (typeof window === 'undefined' || !creds.deviceId) return;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(creds));
  } catch {
    // Ignore storage quota issues
  }
  await writeToIndexedDB(creds);
}
