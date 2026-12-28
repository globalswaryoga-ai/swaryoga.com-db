import crypto from 'crypto';
import type { InStatement } from '@libsql/client';
import { bunnyBatch, bunnyExecute } from '@/lib/bunnyDatabase';
import { getBunnyPlannerData } from '@/lib/bunnyPlannerRepository';

export type PlannerRepeatType = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
export type PlannerRepeatUnit = 'hours' | 'days' | 'weeks' | 'months';
export type PlannerAlertMode = 'notification' | 'alarm' | 'both';
export type PlannerRingtone = 'classic_bell' | 'morning_flute' | 'chime' | 'loud_alarm';
export type PlannerPriority = 'low' | 'medium' | 'high';
export type PlannerItemType =
  | 'vision'
  | 'action_plan'
  | 'goal'
  | 'word'
  | 'diamond_person'
  | 'event'
  | 'day_plan'
  | 'journal'
  | 'clock_preset'
  | 'sadhana_session'
  | 'wheel_of_life'
  | 'achievement';
export type PlannerCategorySection = 'task' | 'vision' | 'word' | 'diamond' | 'event';

export interface StandalonePlannerUser {
  id: string;
  email: string;
  phone: string;
  name: string;
  timezone: string;
  whatsappOptIn: boolean;
  dailyDigestTime: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface StandalonePlannerCategory {
  id: string;
  userId: string;
  section: PlannerCategorySection;
  name: string;
  color: string;
  icon: string;
  defaultRingtone: PlannerRingtone;
  sortOrder: number;
  createdAt: string;
}

export interface StandaloneSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface StandalonePlannerTask {
  id: string;
  userId: string;
  categoryId: string;
  title: string;
  notes: string;
  subtasks: StandaloneSubtask[];
  priority: PlannerPriority;
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:mm
  repeatType: PlannerRepeatType;
  repeatDays: number[]; // 0=Sun..6=Sat
  repeatInterval: number;
  repeatUnit: PlannerRepeatUnit;
  repeatEndDate: string;
  alertMode: PlannerAlertMode;
  ringtone: PlannerRingtone;
  preReminderMins: number;
  whatsappReminder: boolean;
  status: 'pending' | 'completed' | 'snoozed';
  nextTriggerAt: string;
  lastRemindedKey: string;
  completedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface StandalonePlannerItem {
  id: string;
  userId: string;
  itemType: PlannerItemType;
  title: string;
  category: string;
  data: Record<string, any>;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_STARTER_CATEGORIES: Array<{
  name: string;
  color: string;
  icon: string;
  defaultRingtone: PlannerRingtone;
}> = [
  { name: 'Work & Office', color: '#2563eb', icon: '💼', defaultRingtone: 'classic_bell' },
  { name: 'Health & Sadhana', color: '#059669', icon: '🧘', defaultRingtone: 'morning_flute' },
  { name: 'Bills & Finance', color: '#d97706', icon: '💰', defaultRingtone: 'loud_alarm' },
  { name: 'Family & Home', color: '#db2777', icon: '🏡', defaultRingtone: 'chime' },
  { name: 'Personal Goals', color: '#7c3aed', icon: '🎯', defaultRingtone: 'classic_bell' },
  { name: 'Urgent', color: '#dc2626', icon: '🚨', defaultRingtone: 'loud_alarm' },
];

const SECTION_STARTER_CATEGORIES: Record<
  PlannerCategorySection,
  Array<{ name: string; color: string; icon: string; defaultRingtone: PlannerRingtone }>
> = {
  task: DEFAULT_STARTER_CATEGORIES,
  vision: [
    { name: 'Health', color: '#059669', icon: '🧘', defaultRingtone: 'morning_flute' },
    { name: 'Work & Office', color: '#2563eb', icon: '💼', defaultRingtone: 'classic_bell' },
    { name: 'Bills & Finance', color: '#d97706', icon: '💰', defaultRingtone: 'classic_bell' },
    { name: 'Family & Home', color: '#db2777', icon: '🏡', defaultRingtone: 'chime' },
    { name: 'Personal Goals', color: '#7c3aed', icon: '🎯', defaultRingtone: 'classic_bell' },
    { name: 'Spiritual & Sadhana', color: '#0f766e', icon: '🕉️', defaultRingtone: 'morning_flute' },
  ],
  word: [
    { name: 'Work', color: '#2563eb', icon: '💼', defaultRingtone: 'classic_bell' },
    { name: 'Family', color: '#db2777', icon: '🏡', defaultRingtone: 'chime' },
    { name: 'Health', color: '#059669', icon: '🧘', defaultRingtone: 'morning_flute' },
    { name: 'Commitment', color: '#0f766e', icon: '🤝', defaultRingtone: 'classic_bell' },
    { name: 'Spiritual', color: '#7c3aed', icon: '🕉️', defaultRingtone: 'morning_flute' },
    { name: 'Finance', color: '#d97706', icon: '💰', defaultRingtone: 'classic_bell' },
  ],
  diamond: [
    { name: 'Mentor', color: '#7c3aed', icon: '🙏', defaultRingtone: 'classic_bell' },
    { name: 'Family', color: '#db2777', icon: '👨‍👩‍👧', defaultRingtone: 'chime' },
    { name: 'Friend', color: '#2563eb', icon: '🤝', defaultRingtone: 'chime' },
    { name: 'Sadhak', color: '#059669', icon: '🧘', defaultRingtone: 'morning_flute' },
    { name: 'Team', color: '#0284c7', icon: '👥', defaultRingtone: 'classic_bell' },
    { name: 'Doctor', color: '#dc2626', icon: '🩺', defaultRingtone: 'classic_bell' },
    { name: 'Business', color: '#d97706', icon: '💼', defaultRingtone: 'classic_bell' },
    { name: 'Advisor', color: '#0f766e', icon: '🧭', defaultRingtone: 'classic_bell' },
    { name: 'Well-Wisher', color: '#ea580c', icon: '💎', defaultRingtone: 'chime' },
  ],
  event: [
    { name: 'Meeting', color: '#059669', icon: '🤝', defaultRingtone: 'classic_bell' },
    { name: 'Event', color: '#2563eb', icon: '🎉', defaultRingtone: 'chime' },
    { name: 'Birthday', color: '#db2777', icon: '🎂', defaultRingtone: 'chime' },
    { name: 'Workshop', color: '#7c3aed', icon: '🎓', defaultRingtone: 'classic_bell' },
    { name: 'Retreat', color: '#0f766e', icon: '🏕️', defaultRingtone: 'morning_flute' },
    { name: 'Family Function', color: '#ea580c', icon: '💐', defaultRingtone: 'chime' },
  ],
};

function normalizeCategorySection(val: unknown): PlannerCategorySection {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'vision' || s === 'word' || s === 'diamond' || s === 'event') return s;
  return 'task';
}

function getSectionItemTypes(section: PlannerCategorySection): PlannerItemType[] {
  if (section === 'vision') return ['vision', 'action_plan', 'goal'];
  if (section === 'word') return ['word'];
  if (section === 'diamond') return ['diamond_person'];
  if (section === 'event') return ['event'];
  return [];
}

let tablesReady = false;

export async function ensureStandalonePlannerTables(): Promise<void> {
  if (tablesReady) return;
  await bunnyBatch([
    {
      sql: `CREATE TABLE IF NOT EXISTS lp_users_sql (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        phone TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
        whatsapp_opt_in INTEGER NOT NULL DEFAULT 1,
        daily_digest_time TEXT NOT NULL DEFAULT '07:00',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_login_at TEXT NOT NULL
      )`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS lp_otps_sql (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        otp_hash TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        expires_at TEXT NOT NULL,
        used INTEGER NOT NULL DEFAULT 0,
        ip TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      )`,
      args: [],
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_lp_otps_email ON lp_otps_sql(email, created_at)`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS lp_categories_sql (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#2563eb',
        icon TEXT NOT NULL DEFAULT '📌',
        default_ringtone TEXT NOT NULL DEFAULT 'classic_bell',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )`,
      args: [],
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_lp_categories_user ON lp_categories_sql(user_id, sort_order)`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS lp_tasks_sql (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        category_id TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        subtasks_json TEXT NOT NULL DEFAULT '[]',
        priority TEXT NOT NULL DEFAULT 'medium',
        due_date TEXT NOT NULL,
        due_time TEXT NOT NULL,
        repeat_type TEXT NOT NULL DEFAULT 'once',
        repeat_days_json TEXT NOT NULL DEFAULT '[]',
        repeat_interval INTEGER NOT NULL DEFAULT 1,
        repeat_unit TEXT NOT NULL DEFAULT 'days',
        repeat_end_date TEXT NOT NULL DEFAULT '',
        alert_mode TEXT NOT NULL DEFAULT 'both',
        ringtone TEXT NOT NULL DEFAULT 'classic_bell',
        pre_reminder_mins INTEGER NOT NULL DEFAULT 0,
        whatsapp_reminder INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        next_trigger_at TEXT NOT NULL DEFAULT '',
        last_reminded_key TEXT NOT NULL DEFAULT '',
        completed_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      args: [],
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_lp_tasks_user ON lp_tasks_sql(user_id, due_date, due_time)`,
      args: [],
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_lp_tasks_due_wa ON lp_tasks_sql(status, whatsapp_reminder, next_trigger_at)`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS lp_planner_items_sql (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        item_type TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      args: [],
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_lp_items_user ON lp_planner_items_sql(user_id, item_type)`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS lp_whatsapp_log_sql (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        sent_date TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      args: [],
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_lp_wa_log_day ON lp_whatsapp_log_sql(user_id, kind, sent_date)`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS lp_category_seeds_sql (
        user_id TEXT NOT NULL,
        section TEXT NOT NULL,
        seeded_at TEXT NOT NULL,
        PRIMARY KEY (user_id, section)
      )`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS lp_trusted_devices_sql (
        device_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        device_token_hash TEXT NOT NULL,
        user_agent TEXT NOT NULL DEFAULT '',
        device_type TEXT NOT NULL DEFAULT '',
        device_name TEXT NOT NULL DEFAULT '',
        os TEXT NOT NULL DEFAULT '',
        browser TEXT NOT NULL DEFAULT '',
        screen TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT '',
        state TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        ip TEXT NOT NULL DEFAULT '',
        timezone TEXT NOT NULL DEFAULT '',
        last_login_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      args: [],
    },
    {
      sql: `CREATE INDEX IF NOT EXISTS idx_lp_devices_user ON lp_trusted_devices_sql(user_id)`,
      args: [],
    },
  ]);
  for (const colSql of [
    `ALTER TABLE lp_categories_sql ADD COLUMN section TEXT NOT NULL DEFAULT 'task'`,
    `ALTER TABLE lp_trusted_devices_sql ADD COLUMN device_type TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE lp_trusted_devices_sql ADD COLUMN device_name TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE lp_trusted_devices_sql ADD COLUMN os TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE lp_trusted_devices_sql ADD COLUMN browser TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE lp_trusted_devices_sql ADD COLUMN screen TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE lp_trusted_devices_sql ADD COLUMN country TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE lp_trusted_devices_sql ADD COLUMN state TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE lp_trusted_devices_sql ADD COLUMN city TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE lp_trusted_devices_sql ADD COLUMN ip TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE lp_trusted_devices_sql ADD COLUMN timezone TEXT NOT NULL DEFAULT ''`,
  ]) {
    try {
      await bunnyExecute({ sql: colSql, args: [] });
    } catch {
      // Column already exists
    }
  }
  tablesReady = true;
}

export function normalizePlannerEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function normalizePlannerPhone(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function getOtpHmacSecret(): string {
  return (
    process.env.PLANNER_OTP_SECRET ||
    process.env.JWT_SECRET ||
    'life-planner-otp-hmac-key'
  ).trim();
}

export function hashPlannerOtp(email: string, phone: string, otp: string): string {
  return crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(`${normalizePlannerEmail(email)}|${normalizePlannerPhone(phone)}|${otp.trim()}`)
    .digest('hex');
}

export function computeNextTriggerIso(
  dueDate: string,
  dueTime: string,
  timezone = 'Asia/Kolkata'
): string {
  // Currently supports Asia/Kolkata (+05:30) accurately; fallback to local parse for standard zones
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : new Date().toISOString().slice(0, 10);
  const timePart = /^\d{2}:\d{2}$/.test(dueTime) ? dueTime : '09:00';

  if (timezone === 'Asia/Kolkata' || timezone === 'IST') {
    const dt = new Date(`${datePart}T${timePart}:00+05:30`);
    if (!Number.isNaN(dt.getTime())) return dt.toISOString();
  }

  try {
    const naiveUtc = new Date(`${datePart}T${timePart}:00Z`);
    const tzDate = new Date(naiveUtc.toLocaleString('en-US', { timeZone: timezone }));
    const utcDate = new Date(naiveUtc.toLocaleString('en-US', { timeZone: 'UTC' }));
    const offsetMs = tzDate.getTime() - utcDate.getTime();
    return new Date(naiveUtc.getTime() - offsetMs).toISOString();
  } catch {
    const fallback = new Date(`${datePart}T${timePart}:00+05:30`);
    return Number.isNaN(fallback.getTime()) ? new Date().toISOString() : fallback.toISOString();
  }
}

export function computeNextOccurrence(task: {
  dueDate: string;
  dueTime: string;
  repeatType: PlannerRepeatType;
  repeatDays: number[];
  repeatInterval: number;
  repeatUnit: PlannerRepeatUnit;
}): { dueDate: string; dueTime: string } | null {
  if (task.repeatType === 'once') return null;

  const base = new Date(`${task.dueDate}T${task.dueTime || '09:00'}:00Z`);
  if (Number.isNaN(base.getTime())) return null;

  const interval = Math.max(1, Number(task.repeatInterval) || 1);
  const next = new Date(base.getTime());

  if (task.repeatType === 'daily') {
    next.setUTCDate(next.getUTCDate() + 1);
  } else if (task.repeatType === 'weekly') {
    const validDays = Array.isArray(task.repeatDays)
      ? task.repeatDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
      : [];
    if (validDays.length === 0) {
      next.setUTCDate(next.getUTCDate() + 7);
    } else {
      for (let step = 1; step <= 7; step++) {
        const candidate = new Date(base.getTime());
        candidate.setUTCDate(candidate.getUTCDate() + step);
        if (validDays.includes(candidate.getUTCDay())) {
          return {
            dueDate: candidate.toISOString().slice(0, 10),
            dueTime: task.dueTime,
          };
        }
      }
      next.setUTCDate(next.getUTCDate() + 7);
    }
  } else if (task.repeatType === 'monthly') {
    next.setUTCMonth(next.getUTCMonth() + 1);
  } else if (task.repeatType === 'yearly') {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  } else if (task.repeatType === 'custom') {
    if (task.repeatUnit === 'hours') {
      next.setUTCHours(next.getUTCHours() + interval);
    } else if (task.repeatUnit === 'weeks') {
      next.setUTCDate(next.getUTCDate() + interval * 7);
    } else if (task.repeatUnit === 'months') {
      next.setUTCMonth(next.getUTCMonth() + interval);
    } else {
      next.setUTCDate(next.getUTCDate() + interval);
    }
  }

  return {
    dueDate: next.toISOString().slice(0, 10),
    dueTime: next.toISOString().slice(11, 16),
  };
}

export async function checkOtpSendAllowed(
  email: string,
  phone: string
): Promise<{ allowed: boolean; retrySeconds?: number }> {
  await ensureStandalonePlannerTables();
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const rs = await bunnyExecute({
    sql: `SELECT COUNT(*) AS cnt FROM lp_otps_sql
          WHERE (email = ? OR phone = ?) AND created_at >= ?`,
    args: [normalizePlannerEmail(email), normalizePlannerPhone(phone), cutoff],
  });
  const count = Number((rs.rows[0] as any)?.cnt || 0);
  if (count >= 3) {
    return { allowed: false, retrySeconds: 900 };
  }
  return { allowed: true };
}

export async function createStandaloneOtpRecord(params: {
  email: string;
  phone: string;
  otp: string;
  ip: string;
}): Promise<string> {
  await ensureStandalonePlannerTables();
  const id = `otp_${crypto.randomUUID()}`;
  const now = new Date();
  const expires = new Date(now.getTime() + 10 * 60 * 1000);
  const hash = hashPlannerOtp(params.email, params.phone, params.otp);

  await bunnyExecute({
    sql: `INSERT INTO lp_otps_sql (id, email, phone, otp_hash, attempts, expires_at, used, ip, created_at)
          VALUES (?, ?, ?, ?, 0, ?, 0, ?, ?)`,
    args: [
      id,
      normalizePlannerEmail(params.email),
      normalizePlannerPhone(params.phone),
      hash,
      expires.toISOString(),
      params.ip.slice(0, 64),
      now.toISOString(),
    ],
  });

  return id;
}

export async function verifyStandaloneOtpRecord(params: {
  email: string;
  phone: string;
  otp: string;
}): Promise<{ ok: boolean; reason?: string }> {
  await ensureStandalonePlannerTables();
  const email = normalizePlannerEmail(params.email);
  const phone = normalizePlannerPhone(params.phone);
  const nowIso = new Date().toISOString();

  const rs = await bunnyExecute({
    sql: `SELECT id, otp_hash, attempts, expires_at, used FROM lp_otps_sql
          WHERE email = ? AND phone = ? AND used = 0
          ORDER BY created_at DESC LIMIT 1`,
    args: [email, phone],
  });

  const row = rs.rows[0] as any;
  if (!row) {
    return { ok: false, reason: 'No active OTP found. Please request a new 6-digit OTP.' };
  }

  if (String(row.expires_at) < nowIso) {
    return { ok: false, reason: 'OTP expired. Please request a new 6-digit OTP.' };
  }

  const attempts = Number(row.attempts || 0);
  if (attempts >= 5) {
    return { ok: false, reason: 'Too many wrong attempts. Please request a new OTP.' };
  }

  const expectedHash = String(row.otp_hash);
  const actualHash = hashPlannerOtp(email, phone, params.otp);

  const match =
    expectedHash.length === actualHash.length &&
    crypto.timingSafeEqual(Buffer.from(expectedHash), Buffer.from(actualHash));

  if (!match) {
    await bunnyExecute({
      sql: `UPDATE lp_otps_sql SET attempts = attempts + 1 WHERE id = ?`,
      args: [String(row.id)],
    });
    return { ok: false, reason: `Invalid OTP (${4 - attempts} attempts left).` };
  }

  await bunnyExecute({
    sql: `UPDATE lp_otps_sql SET used = 1 WHERE id = ?`,
    args: [String(row.id)],
  });

  return { ok: true };
}

function rowToUser(row: any): StandalonePlannerUser {
  return {
    id: String(row.id),
    email: String(row.email),
    phone: String(row.phone),
    name: String(row.name || ''),
    timezone: String(row.timezone || 'Asia/Kolkata'),
    whatsappOptIn: Boolean(Number(row.whatsapp_opt_in ?? 1)),
    dailyDigestTime: String(row.daily_digest_time || '07:00'),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
    lastLoginAt: String(row.last_login_at || ''),
  };
}

export async function upsertStandaloneUserOnLogin(params: {
  email: string;
  phone: string;
  name?: string;
}): Promise<{ user: StandalonePlannerUser; isNew: boolean }> {
  await ensureStandalonePlannerTables();
  const email = normalizePlannerEmail(params.email);
  const phone = normalizePlannerPhone(params.phone);
  const now = new Date().toISOString();

  const existingRs = await bunnyExecute({
    sql: `SELECT * FROM lp_users_sql WHERE email = ? LIMIT 1`,
    args: [email],
  });

  let user: StandalonePlannerUser;
  let isNew = false;

  if (existingRs.rows[0]) {
    const row = existingRs.rows[0] as any;
    const nextName = params.name?.trim() ? params.name.trim() : String(row.name || '');
    await bunnyExecute({
      sql: `UPDATE lp_users_sql SET phone = ?, name = ?, last_login_at = ?, updated_at = ? WHERE id = ?`,
      args: [phone || String(row.phone), nextName, now, now, String(row.id)],
    });
    const refreshed = await bunnyExecute({
      sql: `SELECT * FROM lp_users_sql WHERE id = ? LIMIT 1`,
      args: [String(row.id)],
    });
    user = rowToUser(refreshed.rows[0]);
  } else {
    isNew = true;
    const id = `lpu_${crypto.randomUUID()}`;
    const displayName = params.name?.trim() || email.split('@')[0];
    await bunnyExecute({
      sql: `INSERT INTO lp_users_sql (id, email, phone, name, timezone, whatsapp_opt_in, daily_digest_time, created_at, updated_at, last_login_at)
            VALUES (?, ?, ?, ?, 'Asia/Kolkata', 1, '07:00', ?, ?, ?)`,
      args: [id, email, phone, displayName, now, now, now],
    });
    user = {
      id,
      email,
      phone,
      name: displayName,
      timezone: 'Asia/Kolkata',
      whatsappOptIn: true,
      dailyDigestTime: '07:00',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };
  }

  // Ensure default starter categories exist for new accounts (and mark seeded once)
  const catRs = await bunnyExecute({
    sql: `SELECT COUNT(*) AS cnt FROM lp_categories_sql WHERE user_id = ?`,
    args: [user.id],
  });
  if (isNew && Number((catRs.rows[0] as any)?.cnt || 0) === 0) {
    const stmts: InStatement[] = DEFAULT_STARTER_CATEGORIES.map((c, idx) => ({
      sql: `INSERT INTO lp_categories_sql (id, user_id, section, name, color, icon, default_ringtone, sort_order, created_at)
            VALUES (?, ?, 'task', ?, ?, ?, ?, ?, ?)`,
      args: [`lpcat_${crypto.randomUUID()}`, user.id, c.name, c.color, c.icon, c.defaultRingtone, idx + 1, now],
    }));
    stmts.push({
      sql: `INSERT OR IGNORE INTO lp_category_seeds_sql (user_id, section, seeded_at) VALUES (?, 'task', ?)`,
      args: [user.id, now],
    });
    await bunnyBatch(stmts);
  }

  return { user, isNew };
}

export async function getStandaloneUserById(userId: string): Promise<StandalonePlannerUser | null> {
  await ensureStandalonePlannerTables();
  const rs = await bunnyExecute({
    sql: `SELECT * FROM lp_users_sql WHERE id = ? LIMIT 1`,
    args: [userId],
  });
  if (!rs.rows[0]) return null;
  return rowToUser(rs.rows[0]);
}

function hashPlannerDeviceSecret(secret: string): string {
  return crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(`device|${String(secret || '').trim()}`)
    .digest('hex');
}

export async function registerTrustedPlannerDevice(params: {
  deviceId?: string;
  userId: string;
  existingSecret?: string;
  userAgent?: string;
  deviceType?: string;
  deviceName?: string;
  os?: string;
  browser?: string;
  screen?: string;
  country?: string;
  state?: string;
  city?: string;
  ip?: string;
  timezone?: string;
}): Promise<{ deviceId: string; deviceSecret: string }> {
  await ensureStandalonePlannerTables();
  const cleanId = String(params.deviceId || '')
    .trim()
    .replace(/[^a-zA-Z0-9._:-]/g, '')
    .slice(0, 128);
  const deviceId = cleanId.length >= 12 ? cleanId : `lp_web_${crypto.randomUUID()}`;
  const isAndroidHw = deviceId.startsWith('lp_and_') && deviceId.length >= 32;
  const deviceSecret = isAndroidHw
    ? deviceId
    : String(params.existingSecret || '').trim().length >= 24
    ? String(params.existingSecret).trim()
    : crypto.randomBytes(32).toString('hex');
  const tokenHash = hashPlannerDeviceSecret(deviceSecret);
  const now = new Date().toISOString();

  await bunnyExecute({
    sql: `INSERT INTO lp_trusted_devices_sql (
            device_id, user_id, device_token_hash, user_agent,
            device_type, device_name, os, browser, screen, country, state, city, ip, timezone,
            last_login_at, created_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(device_id) DO UPDATE SET
            user_id = excluded.user_id,
            device_token_hash = excluded.device_token_hash,
            user_agent = CASE WHEN excluded.user_agent != '' THEN excluded.user_agent ELSE lp_trusted_devices_sql.user_agent END,
            device_type = CASE WHEN excluded.device_type != '' THEN excluded.device_type ELSE lp_trusted_devices_sql.device_type END,
            device_name = CASE WHEN excluded.device_name != '' THEN excluded.device_name ELSE lp_trusted_devices_sql.device_name END,
            os = CASE WHEN excluded.os != '' THEN excluded.os ELSE lp_trusted_devices_sql.os END,
            browser = CASE WHEN excluded.browser != '' THEN excluded.browser ELSE lp_trusted_devices_sql.browser END,
            screen = CASE WHEN excluded.screen != '' THEN excluded.screen ELSE lp_trusted_devices_sql.screen END,
            country = CASE WHEN excluded.country != '' THEN excluded.country ELSE lp_trusted_devices_sql.country END,
            state = CASE WHEN excluded.state != '' THEN excluded.state ELSE lp_trusted_devices_sql.state END,
            city = CASE WHEN excluded.city != '' THEN excluded.city ELSE lp_trusted_devices_sql.city END,
            ip = CASE WHEN excluded.ip != '' THEN excluded.ip ELSE lp_trusted_devices_sql.ip END,
            timezone = CASE WHEN excluded.timezone != '' THEN excluded.timezone ELSE lp_trusted_devices_sql.timezone END,
            last_login_at = excluded.last_login_at`,
    args: [
      deviceId,
      params.userId,
      tokenHash,
      String(params.userAgent || '').slice(0, 200),
      String(params.deviceType || '').slice(0, 40),
      String(params.deviceName || '').slice(0, 100),
      String(params.os || '').slice(0, 40),
      String(params.browser || '').slice(0, 60),
      String(params.screen || '').slice(0, 40),
      String(params.country || '').slice(0, 80),
      String(params.state || '').slice(0, 80),
      String(params.city || '').slice(0, 80),
      String(params.ip || '').slice(0, 64),
      String(params.timezone || '').slice(0, 80),
      now,
      now,
    ],
  });

  return { deviceId, deviceSecret };
}

export async function findUserByTrustedDevice(params: {
  deviceId?: string;
  deviceSecret?: string;
}): Promise<StandalonePlannerUser | null> {
  await ensureStandalonePlannerTables();
  const deviceId = String(params.deviceId || '')
    .trim()
    .replace(/[^a-zA-Z0-9._:-]/g, '');
  if (!deviceId || deviceId.length < 12) return null;

  const rs = await bunnyExecute({
    sql: `SELECT * FROM lp_trusted_devices_sql WHERE device_id = ? LIMIT 1`,
    args: [deviceId],
  });
  const row = rs.rows[0] as any;
  if (!row) return null;

  const isAndroidHw = deviceId.startsWith('lp_and_') && deviceId.length >= 32;
  if (!isAndroidHw) {
    const secret = String(params.deviceSecret || '').trim();
    if (!secret || hashPlannerDeviceSecret(secret) !== String(row.device_token_hash || '')) {
      return null;
    }
  }

  const user = await getStandaloneUserById(String(row.user_id || ''));
  if (!user) return null;

  const now = new Date().toISOString();
  await bunnyExecute({
    sql: `UPDATE lp_trusted_devices_sql SET last_login_at = ? WHERE device_id = ?`,
    args: [now, deviceId],
  }).catch(() => {});

  return user;
}

export async function updateStandaloneUserProfile(
  userId: string,
  updates: { name?: string; timezone?: string; whatsappOptIn?: boolean; dailyDigestTime?: string; phone?: string }
): Promise<StandalonePlannerUser | null> {
  const existing = await getStandaloneUserById(userId);
  if (!existing) return null;
  const now = new Date().toISOString();
  await bunnyExecute({
    sql: `UPDATE lp_users_sql SET name = ?, phone = ?, timezone = ?, whatsapp_opt_in = ?, daily_digest_time = ?, updated_at = ?
          WHERE id = ?`,
    args: [
      updates.name !== undefined ? updates.name.trim() : existing.name,
      updates.phone !== undefined ? normalizePlannerPhone(updates.phone) || existing.phone : existing.phone,
      updates.timezone !== undefined ? updates.timezone.trim() || 'Asia/Kolkata' : existing.timezone,
      updates.whatsappOptIn !== undefined ? (updates.whatsappOptIn ? 1 : 0) : existing.whatsappOptIn ? 1 : 0,
      updates.dailyDigestTime !== undefined ? updates.dailyDigestTime : existing.dailyDigestTime,
      now,
      userId,
    ],
  });
  return getStandaloneUserById(userId);
}

export async function listPlannerCategories(userId: string): Promise<StandalonePlannerCategory[]> {
  await ensureStandalonePlannerTables();

  const seedRs = await bunnyExecute({
    sql: `SELECT section FROM lp_category_seeds_sql WHERE user_id = ?`,
    args: [userId],
  });
  const seededSections = new Set(seedRs.rows.map((r: any) => String(r.section || '')));
  const allSections: PlannerCategorySection[] = ['task', 'vision', 'word', 'diamond', 'event'];
  const missingSections = allSections.filter((s) => !seededSections.has(s));

  if (missingSections.length > 0) {
    const existingRs = await bunnyExecute({
      sql: `SELECT id, section FROM lp_categories_sql WHERE user_id = ?`,
      args: [userId],
    });
    const existingBySection = new Set(existingRs.rows.map((r: any) => normalizeCategorySection(r.section)));
    const now = new Date().toISOString();
    const stmts: InStatement[] = [];

    for (const sec of missingSections) {
      if (!existingBySection.has(sec)) {
        const starters = SECTION_STARTER_CATEGORIES[sec] || [];
        starters.forEach((c, idx) => {
          stmts.push({
            sql: `INSERT INTO lp_categories_sql (id, user_id, section, name, color, icon, default_ringtone, sort_order, created_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              `lpcat_${crypto.randomUUID()}`,
              userId,
              sec,
              c.name,
              c.color,
              c.icon,
              c.defaultRingtone,
              idx + 1,
              now,
            ],
          });
        });
      }
      stmts.push({
        sql: `INSERT OR IGNORE INTO lp_category_seeds_sql (user_id, section, seeded_at) VALUES (?, ?, ?)`,
        args: [userId, sec, now],
      });
    }

    if (stmts.length > 0) {
      await bunnyBatch(stmts);
    }
  }

  const rs = await bunnyExecute({
    sql: `SELECT * FROM lp_categories_sql WHERE user_id = ? ORDER BY sort_order ASC, created_at ASC`,
    args: [userId],
  });
  return rs.rows.map((r: any) => ({
    id: String(r.id),
    userId: String(r.user_id),
    section: normalizeCategorySection(r.section),
    name: String(r.name),
    color: String(r.color || '#2563eb'),
    icon: String(r.icon || '📌'),
    defaultRingtone: (String(r.default_ringtone || 'classic_bell') as PlannerRingtone),
    sortOrder: Number(r.sort_order || 0),
    createdAt: String(r.created_at || ''),
  }));
}

export async function createPlannerCategory(
  userId: string,
  input: {
    name: string;
    section?: PlannerCategorySection;
    color?: string;
    icon?: string;
    defaultRingtone?: PlannerRingtone;
  }
): Promise<StandalonePlannerCategory> {
  await ensureStandalonePlannerTables();
  const section = normalizeCategorySection(input.section);
  const existing = await listPlannerCategories(userId);
  const id = `lpcat_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const sortOrder = existing.filter((c) => c.section === section).length + 1;
  const color = input.color?.trim() || '#2563eb';
  const icon = input.icon?.trim() || '📌';
  const defaultRingtone = input.defaultRingtone || 'classic_bell';

  await bunnyBatch([
    {
      sql: `INSERT INTO lp_categories_sql (id, user_id, section, name, color, icon, default_ringtone, sort_order, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, userId, section, input.name.trim(), color, icon, defaultRingtone, sortOrder, now],
    },
    {
      sql: `INSERT OR IGNORE INTO lp_category_seeds_sql (user_id, section, seeded_at) VALUES (?, ?, ?)`,
      args: [userId, section, now],
    },
  ]);

  return {
    id,
    userId,
    section,
    name: input.name.trim(),
    color,
    icon,
    defaultRingtone,
    sortOrder,
    createdAt: now,
  };
}

export async function updatePlannerCategory(
  userId: string,
  id: string,
  updates: {
    name?: string;
    color?: string;
    icon?: string;
    defaultRingtone?: PlannerRingtone;
  }
): Promise<{ category: StandalonePlannerCategory | null; renamedFrom?: string }> {
  await ensureStandalonePlannerTables();
  const existingRs = await bunnyExecute({
    sql: `SELECT * FROM lp_categories_sql WHERE id = ? AND user_id = ? LIMIT 1`,
    args: [id, userId],
  });
  const row = existingRs.rows[0] as any;
  if (!row) return { category: null };

  const section = normalizeCategorySection(row.section);
  const oldName = String(row.name || '');
  const nextName = updates.name !== undefined && updates.name.trim() ? updates.name.trim() : oldName;
  const nextColor = updates.color !== undefined && updates.color.trim() ? updates.color.trim() : String(row.color || '#2563eb');
  const nextIcon = updates.icon !== undefined && updates.icon.trim() ? updates.icon.trim() : String(row.icon || '📌');
  const nextRingtone = (updates.defaultRingtone || String(row.default_ringtone || 'classic_bell')) as PlannerRingtone;
  const now = new Date().toISOString();

  const stmts: InStatement[] = [
    {
      sql: `UPDATE lp_categories_sql SET name = ?, color = ?, icon = ?, default_ringtone = ? WHERE id = ? AND user_id = ?`,
      args: [nextName, nextColor, nextIcon, nextRingtone, id, userId],
    },
  ];

  // Keep item category names in sync if renamed on Vision/Goals/Words/Diamond/Events
  let renamedFrom: string | undefined;
  if (oldName && nextName !== oldName) {
    renamedFrom = oldName;
    const itemTypes = getSectionItemTypes(section);
    if (itemTypes.length > 0) {
      const placeholders = itemTypes.map(() => '?').join(', ');
      stmts.push({
        sql: `UPDATE lp_planner_items_sql SET category = ?, updated_at = ?
              WHERE user_id = ? AND item_type IN (${placeholders}) AND category = ?`,
        args: [nextName, now, userId, ...itemTypes, oldName],
      });
    }
  }

  await bunnyBatch(stmts);

  return {
    renamedFrom,
    category: {
      id,
      userId,
      section,
      name: nextName,
      color: nextColor,
      icon: nextIcon,
      defaultRingtone: nextRingtone,
      sortOrder: Number(row.sort_order || 0),
      createdAt: String(row.created_at || ''),
    },
  };
}

export async function deletePlannerCategory(userId: string, id: string): Promise<boolean> {
  await ensureStandalonePlannerTables();
  const now = new Date().toISOString();
  await bunnyBatch([
    {
      sql: `DELETE FROM lp_categories_sql WHERE id = ? AND user_id = ?`,
      args: [id, userId],
    },
    {
      sql: `UPDATE lp_tasks_sql SET category_id = '', updated_at = ? WHERE user_id = ? AND category_id = ?`,
      args: [now, userId, id],
    },
  ]);
  return true;
}

function rowToTask(r: any): StandalonePlannerTask {
  let subtasks: StandaloneSubtask[] = [];
  let repeatDays: number[] = [];
  try {
    const parsedSub = JSON.parse(String(r.subtasks_json || '[]'));
    if (Array.isArray(parsedSub)) subtasks = parsedSub;
  } catch {
    subtasks = [];
  }
  try {
    const parsedDays = JSON.parse(String(r.repeat_days_json || '[]'));
    if (Array.isArray(parsedDays)) repeatDays = parsedDays;
  } catch {
    repeatDays = [];
  }

  return {
    id: String(r.id),
    userId: String(r.user_id),
    categoryId: String(r.category_id || ''),
    title: String(r.title || ''),
    notes: String(r.notes || ''),
    subtasks,
    priority: (String(r.priority || 'medium') as PlannerPriority),
    dueDate: String(r.due_date || ''),
    dueTime: String(r.due_time || '09:00'),
    repeatType: (String(r.repeat_type || 'once') as PlannerRepeatType),
    repeatDays,
    repeatInterval: Number(r.repeat_interval || 1),
    repeatUnit: (String(r.repeat_unit || 'days') as PlannerRepeatUnit),
    repeatEndDate: String(r.repeat_end_date || ''),
    alertMode: (String(r.alert_mode || 'both') as PlannerAlertMode),
    ringtone: (String(r.ringtone || 'classic_bell') as PlannerRingtone),
    preReminderMins: Number(r.pre_reminder_mins || 0),
    whatsappReminder: Boolean(Number(r.whatsapp_reminder || 0)),
    status: (String(r.status || 'pending') as StandalonePlannerTask['status']),
    nextTriggerAt: String(r.next_trigger_at || ''),
    lastRemindedKey: String(r.last_reminded_key || ''),
    completedAt: String(r.completed_at || ''),
    createdAt: String(r.created_at || ''),
    updatedAt: String(r.updated_at || ''),
  };
}

export async function listPlannerTasks(userId: string): Promise<StandalonePlannerTask[]> {
  await ensureStandalonePlannerTables();
  const rs = await bunnyExecute({
    sql: `SELECT * FROM lp_tasks_sql WHERE user_id = ? ORDER BY status ASC, due_date ASC, due_time ASC, created_at DESC`,
    args: [userId],
  });
  return rs.rows.map(rowToTask);
}

export async function createPlannerTask(
  userId: string,
  timezone: string,
  input: Partial<StandalonePlannerTask> & { title: string; dueDate: string; dueTime: string }
): Promise<StandalonePlannerTask> {
  await ensureStandalonePlannerTables();
  const id = `lpt_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const nextTriggerAt = computeNextTriggerIso(input.dueDate, input.dueTime, timezone);
  const subtasks = Array.isArray(input.subtasks) ? input.subtasks : [];
  const repeatDays = Array.isArray(input.repeatDays) ? input.repeatDays : [];

  await bunnyExecute({
    sql: `INSERT INTO lp_tasks_sql (
            id, user_id, category_id, title, notes, subtasks_json, priority,
            due_date, due_time, repeat_type, repeat_days_json, repeat_interval,
            repeat_unit, repeat_end_date, alert_mode, ringtone, pre_reminder_mins,
            whatsapp_reminder, status, next_trigger_at, last_reminded_key, completed_at,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, '', '', ?, ?)`,
    args: [
      id,
      userId,
      input.categoryId || '',
      input.title.trim(),
      (input.notes || '').trim(),
      JSON.stringify(subtasks),
      input.priority || 'medium',
      input.dueDate,
      input.dueTime,
      input.repeatType || 'once',
      JSON.stringify(repeatDays),
      Math.max(1, Number(input.repeatInterval) || 1),
      input.repeatUnit || 'days',
      input.repeatEndDate || '',
      input.alertMode || 'both',
      input.ringtone || 'classic_bell',
      Math.max(0, Number(input.preReminderMins) || 0),
      input.whatsappReminder ? 1 : 0,
      nextTriggerAt,
      now,
      now,
    ],
  });

  const rs = await bunnyExecute({
    sql: `SELECT * FROM lp_tasks_sql WHERE id = ? LIMIT 1`,
    args: [id],
  });
  return rowToTask(rs.rows[0]);
}

export async function updatePlannerTask(
  userId: string,
  timezone: string,
  id: string,
  updates: Partial<StandalonePlannerTask> & { action?: 'complete' | 'reopen' | 'snooze'; snoozeMins?: number }
): Promise<StandalonePlannerTask | null> {
  await ensureStandalonePlannerTables();
  const rs = await bunnyExecute({
    sql: `SELECT * FROM lp_tasks_sql WHERE id = ? AND user_id = ? LIMIT 1`,
    args: [id, userId],
  });
  if (!rs.rows[0]) return null;
  const cur = rowToTask(rs.rows[0]);
  const now = new Date().toISOString();

  // Handle complete action with automatic repeat rollover!
  if (updates.action === 'complete') {
    const nextOcc = computeNextOccurrence({
      dueDate: cur.dueDate,
      dueTime: cur.dueTime,
      repeatType: cur.repeatType,
      repeatDays: cur.repeatDays,
      repeatInterval: cur.repeatInterval,
      repeatUnit: cur.repeatUnit,
    });

    const withinEnd =
      nextOcc && (!cur.repeatEndDate || nextOcc.dueDate <= cur.repeatEndDate);

    if (nextOcc && withinEnd) {
      const nextTriggerAt = computeNextTriggerIso(nextOcc.dueDate, nextOcc.dueTime, timezone);
      await bunnyExecute({
        sql: `UPDATE lp_tasks_sql SET due_date = ?, due_time = ?, status = 'pending', next_trigger_at = ?, last_reminded_key = '', updated_at = ?
              WHERE id = ? AND user_id = ?`,
        args: [nextOcc.dueDate, nextOcc.dueTime, nextTriggerAt, now, id, userId],
      });
    } else {
      await bunnyExecute({
        sql: `UPDATE lp_tasks_sql SET status = 'completed', completed_at = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
        args: [now, now, id, userId],
      });
    }
    const updatedRs = await bunnyExecute({ sql: `SELECT * FROM lp_tasks_sql WHERE id = ? LIMIT 1`, args: [id] });
    return rowToTask(updatedRs.rows[0]);
  }

  if (updates.action === 'reopen') {
    const nextTriggerAt = computeNextTriggerIso(cur.dueDate, cur.dueTime, timezone);
    await bunnyExecute({
      sql: `UPDATE lp_tasks_sql SET status = 'pending', completed_at = '', next_trigger_at = ?, last_reminded_key = '', updated_at = ?
            WHERE id = ? AND user_id = ?`,
      args: [nextTriggerAt, now, id, userId],
    });
    const updatedRs = await bunnyExecute({ sql: `SELECT * FROM lp_tasks_sql WHERE id = ? LIMIT 1`, args: [id] });
    return rowToTask(updatedRs.rows[0]);
  }

  if (updates.action === 'snooze') {
    const mins = Math.max(1, Math.min(240, Number(updates.snoozeMins) || 5));
    const snoozedDt = new Date(Date.now() + mins * 60 * 1000);
    // Format HH:mm and YYYY-MM-DD in IST/local approx via offset +05:30 if Asia/Kolkata
    const offsetMs = timezone === 'Asia/Kolkata' ? 330 * 60 * 1000 : 0;
    const localIso = new Date(snoozedDt.getTime() + offsetMs).toISOString();
    await bunnyExecute({
      sql: `UPDATE lp_tasks_sql SET due_date = ?, due_time = ?, status = 'pending', next_trigger_at = ?, last_reminded_key = '', updated_at = ?
            WHERE id = ? AND user_id = ?`,
      args: [localIso.slice(0, 10), localIso.slice(11, 16), snoozedDt.toISOString(), now, id, userId],
    });
    const updatedRs = await bunnyExecute({ sql: `SELECT * FROM lp_tasks_sql WHERE id = ? LIMIT 1`, args: [id] });
    return rowToTask(updatedRs.rows[0]);
  }

  const nextDueDate = updates.dueDate !== undefined ? updates.dueDate : cur.dueDate;
  const nextDueTime = updates.dueTime !== undefined ? updates.dueTime : cur.dueTime;
  const nextTriggerAt = computeNextTriggerIso(nextDueDate, nextDueTime, timezone);
  const resetRemindedKey =
    nextDueDate !== cur.dueDate || nextDueTime !== cur.dueTime ? '' : cur.lastRemindedKey;

  await bunnyExecute({
    sql: `UPDATE lp_tasks_sql SET
            category_id = ?, title = ?, notes = ?, subtasks_json = ?, priority = ?,
            due_date = ?, due_time = ?, repeat_type = ?, repeat_days_json = ?,
            repeat_interval = ?, repeat_unit = ?, repeat_end_date = ?,
            alert_mode = ?, ringtone = ?, pre_reminder_mins = ?, whatsapp_reminder = ?,
            status = ?, next_trigger_at = ?, last_reminded_key = ?, updated_at = ?
          WHERE id = ? AND user_id = ?`,
    args: [
      updates.categoryId !== undefined ? updates.categoryId : cur.categoryId,
      updates.title !== undefined ? updates.title.trim() : cur.title,
      updates.notes !== undefined ? updates.notes : cur.notes,
      updates.subtasks !== undefined ? JSON.stringify(updates.subtasks) : JSON.stringify(cur.subtasks),
      updates.priority !== undefined ? updates.priority : cur.priority,
      nextDueDate,
      nextDueTime,
      updates.repeatType !== undefined ? updates.repeatType : cur.repeatType,
      updates.repeatDays !== undefined ? JSON.stringify(updates.repeatDays) : JSON.stringify(cur.repeatDays),
      updates.repeatInterval !== undefined ? Math.max(1, Number(updates.repeatInterval) || 1) : cur.repeatInterval,
      updates.repeatUnit !== undefined ? updates.repeatUnit : cur.repeatUnit,
      updates.repeatEndDate !== undefined ? updates.repeatEndDate : cur.repeatEndDate,
      updates.alertMode !== undefined ? updates.alertMode : cur.alertMode,
      updates.ringtone !== undefined ? updates.ringtone : cur.ringtone,
      updates.preReminderMins !== undefined ? Math.max(0, Number(updates.preReminderMins) || 0) : cur.preReminderMins,
      updates.whatsappReminder !== undefined ? (updates.whatsappReminder ? 1 : 0) : cur.whatsappReminder ? 1 : 0,
      updates.status !== undefined ? updates.status : cur.status,
      nextTriggerAt,
      resetRemindedKey,
      now,
      id,
      userId,
    ],
  });

  const updatedRs = await bunnyExecute({ sql: `SELECT * FROM lp_tasks_sql WHERE id = ? LIMIT 1`, args: [id] });
  return rowToTask(updatedRs.rows[0]);
}

export async function deletePlannerTask(userId: string, id: string): Promise<boolean> {
  await ensureStandalonePlannerTables();
  await bunnyExecute({
    sql: `DELETE FROM lp_tasks_sql WHERE id = ? AND user_id = ?`,
    args: [id, userId],
  });
  return true;
}

export async function listPlannerItems(
  userId: string,
  itemType?: PlannerItemType
): Promise<StandalonePlannerItem[]> {
  await ensureStandalonePlannerTables();
  const rs = itemType
    ? await bunnyExecute({
        sql: `SELECT * FROM lp_planner_items_sql WHERE user_id = ? AND item_type = ? ORDER BY sort_order ASC, created_at DESC`,
        args: [userId, itemType],
      })
    : await bunnyExecute({
        sql: `SELECT * FROM lp_planner_items_sql WHERE user_id = ? ORDER BY item_type ASC, sort_order ASC, created_at DESC`,
        args: [userId],
      });

  return rs.rows.map((r: any) => {
    let data: Record<string, any> = {};
    try {
      data = JSON.parse(String(r.data_json || '{}')) || {};
    } catch {
      data = {};
    }
    return {
      id: String(r.id),
      userId: String(r.user_id),
      itemType: String(r.item_type) as PlannerItemType,
      title: String(r.title || ''),
      category: String(r.category || ''),
      data,
      sortOrder: Number(r.sort_order || 0),
      createdAt: String(r.created_at || ''),
      updatedAt: String(r.updated_at || ''),
    };
  });
}

export async function savePlannerItem(
  userId: string,
  input: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
    sortOrder?: number;
  }
): Promise<StandalonePlannerItem> {
  await ensureStandalonePlannerTables();
  const now = new Date().toISOString();
  const id = input.id?.trim() || `lpi_${crypto.randomUUID()}`;
  const dataJson = JSON.stringify(input.data || {});

  await bunnyExecute({
    sql: `INSERT INTO lp_planner_items_sql (id, user_id, item_type, title, category, data_json, sort_order, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            title = excluded.title,
            category = excluded.category,
            data_json = excluded.data_json,
            sort_order = excluded.sort_order,
            updated_at = excluded.updated_at`,
    args: [
      id,
      userId,
      input.itemType,
      input.title.trim(),
      (input.category || '').trim(),
      dataJson,
      Number(input.sortOrder || 0),
      now,
      now,
    ],
  });

  return {
    id,
    userId,
    itemType: input.itemType,
    title: input.title.trim(),
    category: (input.category || '').trim(),
    data: input.data || {},
    sortOrder: Number(input.sortOrder || 0),
    createdAt: now,
    updatedAt: now,
  };
}

export async function deletePlannerItem(userId: string, id: string): Promise<boolean> {
  await ensureStandalonePlannerTables();
  await bunnyExecute({
    sql: `DELETE FROM lp_planner_items_sql WHERE id = ? AND user_id = ?`,
    args: [id, userId],
  });
  return true;
}

export async function importSwarYogaPlannerItemsIfEmpty(userId: string, email: string): Promise<number> {
  await ensureStandalonePlannerTables();
  const existing = await listPlannerItems(userId);
  if (existing.length > 0) return 0;

  const legacy = await getBunnyPlannerData(email).catch(() => null);
  if (!legacy) return 0;

  const now = new Date().toISOString();
  const stmts: InStatement[] = [];

  const pushItems = (list: any[] | undefined, itemType: PlannerItemType, titleKeys: string[]) => {
    if (!Array.isArray(list)) return;
    list.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') return;
      const title = titleKeys.map((k) => raw[k]).find((v) => typeof v === 'string' && v.trim()) || 'Untitled';
      stmts.push({
        sql: `INSERT INTO lp_planner_items_sql (id, user_id, item_type, title, category, data_json, sort_order, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          `lpi_${crypto.randomUUID()}`,
          userId,
          itemType,
          String(title).trim(),
          String(raw.category || raw.visionHead || '').trim(),
          JSON.stringify(raw),
          idx + 1,
          now,
          now,
        ],
      });
    });
  };

  pushItems(legacy.visions, 'vision', ['title', 'vision', 'name']);
  pushItems(legacy.actionPlans, 'action_plan', ['title', 'name', 'goal']);
  pushItems(legacy.goals, 'goal', ['title', 'goal', 'name']);
  pushItems(legacy.words, 'word', ['word', 'title', 'affirmation', 'text']);
  pushItems(legacy.diamondPeople, 'diamond_person', ['name', 'title', 'fullName']);

  if (stmts.length === 0) return 0;
  for (let i = 0; i < stmts.length; i += 60) {
    await bunnyBatch(stmts.slice(i, i + 60));
  }
  return stmts.length;
}

export async function listDueWhatsAppTasks(): Promise<
  Array<{ task: StandalonePlannerTask; user: StandalonePlannerUser }>
> {
  await ensureStandalonePlannerTables();
  const nowMs = Date.now();
  const upperWindowIso = new Date(nowMs + 24 * 60 * 60 * 1000).toISOString();

  const rs = await bunnyExecute({
    sql: `SELECT t.*, u.id AS u_id, u.email AS u_email, u.phone AS u_phone, u.name AS u_name,
                 u.timezone AS u_timezone, u.whatsapp_opt_in AS u_wa_opt_in, u.daily_digest_time AS u_digest
          FROM lp_tasks_sql t
          INNER JOIN lp_users_sql u ON u.id = t.user_id
          WHERE t.status = 'pending'
            AND t.whatsapp_reminder = 1
            AND u.whatsapp_opt_in = 1
            AND u.phone != ''
            AND t.next_trigger_at != ''
            AND t.next_trigger_at <= ?
          LIMIT 100`,
    args: [upperWindowIso],
  });

  const due: Array<{ task: StandalonePlannerTask; user: StandalonePlannerUser }> = [];

  for (const r of rs.rows as any[]) {
    const task = rowToTask(r);
    const triggerMs = new Date(task.nextTriggerAt).getTime();
    if (Number.isNaN(triggerMs)) continue;

    const remindAtMs = triggerMs - task.preReminderMins * 60 * 1000;
    const reminderKey = `${task.dueDate}T${task.dueTime}|pre=${task.preReminderMins}`;

    // Fire if within [remindAtMs, remindAtMs + 15 min] so transient delays don't send stale yesterday alerts
    if (nowMs >= remindAtMs && nowMs <= remindAtMs + 15 * 60 * 1000 && task.lastRemindedKey !== reminderKey) {
      due.push({
        task,
        user: {
          id: String(r.u_id),
          email: String(r.u_email),
          phone: String(r.u_phone),
          name: String(r.u_name || ''),
          timezone: String(r.u_timezone || 'Asia/Kolkata'),
          whatsappOptIn: Boolean(Number(r.u_wa_opt_in ?? 1)),
          dailyDigestTime: String(r.u_digest || '07:00'),
          createdAt: '',
          updatedAt: '',
          lastLoginAt: '',
        },
      });
    }
  }

  return due;
}

export async function canSendDailyWhatsAppReminder(userId: string): Promise<boolean> {
  await ensureStandalonePlannerTables();
  const today = new Date().toISOString().slice(0, 10);
  const rs = await bunnyExecute({
    sql: `SELECT COUNT(*) AS cnt FROM lp_whatsapp_log_sql WHERE user_id = ? AND kind = 'reminder' AND sent_date = ?`,
    args: [userId, today],
  });
  return Number((rs.rows[0] as any)?.cnt || 0) < 20;
}

export async function markTaskWhatsAppReminded(
  userId: string,
  task: StandalonePlannerTask
): Promise<void> {
  await ensureStandalonePlannerTables();
  const reminderKey = `${task.dueDate}T${task.dueTime}|pre=${task.preReminderMins}`;
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  await bunnyBatch([
    {
      sql: `UPDATE lp_tasks_sql SET last_reminded_key = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
      args: [reminderKey, now, task.id, userId],
    },
    {
      sql: `INSERT INTO lp_whatsapp_log_sql (id, user_id, kind, sent_date, created_at) VALUES (?, ?, 'reminder', ?, ?)`,
      args: [`lpwal_${crypto.randomUUID()}`, userId, today, now],
    },
  ]);
}
