import { bunnyExecute } from '@/lib/bunnyDatabase';
import { ensureStandalonePlannerTables } from '@/lib/bunnyStandalonePlannerRepo';
import { ensureAccountingTables } from '@/lib/bunnyPlannerAccountingRepo';
import { parseUserAgentSummary } from '@/lib/plannerDeviceGeo';

export type ActivityTier = 'daily' | 'weekly' | 'monthly' | 'inactive';

export interface AdminPlannerDeviceDetail {
  deviceId: string;
  deviceType: string;
  deviceName: string;
  os: string;
  browser: string;
  screen: string;
  country: string;
  state: string;
  city: string;
  ip: string;
  timezone: string;
  userAgent: string;
  lastLoginAt: string;
  createdAt: string;
}

export interface AdminPlannerUserReport {
  id: string;
  name: string;
  email: string;
  phone: string;
  timezone: string;
  whatsappOptIn: boolean;
  country: string;
  state: string;
  city: string;
  primaryIp: string;
  primaryDeviceType: string;
  primaryDeviceName: string;
  primaryOs: string;
  primaryBrowser: string;
  primaryScreen: string;
  devicesCount: number;
  devices: AdminPlannerDeviceDetail[];
  createdAt: string;
  lastLoginAt: string;
  lastActiveAt: string;
  activityTier: ActivityTier;
  activeDaily: boolean;
  activeWeekly: boolean;
  activeMonthly: boolean;
  counts: {
    tasksTotal: number;
    tasksPending: number;
    tasksCompleted: number;
    dayPlan: number;
    vision: number;
    actionPlan: number;
    goal: number;
    word: number;
    diamondPerson: number;
    event: number;
    journal?: number;
    categories: number;
    accBanks: number;
    accTxns: number;
    accHoldings: number;
    images: number;
  };
  featuresUsedCount: number;
  featuresUsed: string[];
}

export interface AdminLifePlannerReport {
  summary: {
    totalUsers: number;
    dailyActiveUsers: number;
    weeklyActiveUsers: number;
    monthlyActiveUsers: number;
    inactiveUsers: number;
    androidAppUsers: number;
    mobileWebUsers: number;
    desktopUsers: number;
    totalTasks: number;
    totalDayPlan: number;
    totalVisions: number;
    totalActionPlans: number;
    totalGoals: number;
    totalWords: number;
    totalDiamondPeople: number;
    totalEvents: number;
    totalJournal?: number;
    totalAccountsEntries: number;
    totalImages: number;
  };
  users: AdminPlannerUserReport[];
}

function maxIsoDate(dates: Array<string | undefined | null>): string {
  let best = '';
  let bestMs = 0;
  for (const d of dates) {
    if (!d) continue;
    const ms = new Date(d).getTime();
    if (!Number.isNaN(ms) && ms > bestMs) {
      bestMs = ms;
      best = d;
    }
  }
  return best;
}

function inferCountryFromPhoneOrTz(phone: string, tz: string): string {
  const t = String(tz || '');
  if (t.includes('Kolkata') || t.includes('Calcutta')) return 'India';
  if (t.includes('Kathmandu')) return 'Nepal';
  if (t.includes('Dubai')) return 'UAE';
  if (t.includes('Singapore')) return 'Singapore';
  if (String(phone || '').startsWith('91') && String(phone || '').length === 12) return 'India';
  if (String(phone || '').startsWith('977')) return 'Nepal';
  if (String(phone || '').startsWith('971')) return 'UAE';
  if (String(phone || '').startsWith('1')) return 'USA / Canada';
  return '';
}

export async function getAdminLifePlannerReport(): Promise<AdminLifePlannerReport> {
  await ensureStandalonePlannerTables();
  await ensureAccountingTables().catch(() => {});

  const [usersRs, devicesRs, visitorsRs, tasksRs, itemsRs, catsRs, banksRs, txnsRs, holdingsRs] =
    await Promise.all([
      bunnyExecute({
        sql: `SELECT id, email, phone, name, timezone, whatsapp_opt_in, created_at, updated_at, last_login_at
              FROM lp_users_sql ORDER BY last_login_at DESC, created_at DESC`,
        args: [],
      }),
      bunnyExecute({
        sql: `SELECT device_id, user_id, user_agent, device_type, device_name, os, browser, screen, country, state, city, ip, timezone, last_login_at, created_at
              FROM lp_trusted_devices_sql ORDER BY last_login_at DESC`,
        args: [],
      }),
      bunnyExecute({
        sql: `SELECT session_id, ip, user_agent, device_type, country, state, city, visitor_email, visitor_phone, created_at
              FROM website_visitors_sql
              WHERE visitor_email != '' OR visitor_phone != ''
              ORDER BY created_at DESC LIMIT 2000`,
        args: [],
      }).catch(() => ({ rows: [] as any[] })),
      bunnyExecute({
        sql: `SELECT user_id, status, updated_at, created_at FROM lp_tasks_sql`,
        args: [],
      }),
      bunnyExecute({
        sql: `SELECT user_id, item_type, data_json, updated_at, created_at
              FROM lp_planner_items_sql ORDER BY updated_at DESC`,
        args: [],
      }),
      bunnyExecute({
        sql: `SELECT user_id FROM lp_categories_sql`,
        args: [],
      }),
      bunnyExecute({
        sql: `SELECT user_id FROM lp_acc_banks_sql`,
        args: [],
      }).catch(() => ({ rows: [] as any[] })),
      bunnyExecute({
        sql: `SELECT user_id, updated_at FROM lp_acc_txns_sql`,
        args: [],
      }).catch(() => ({ rows: [] as any[] })),
      bunnyExecute({
        sql: `SELECT user_id, updated_at FROM lp_acc_holdings_sql`,
        args: [],
      }).catch(() => ({ rows: [] as any[] })),
    ]);

  // Group devices by user_id
  const devicesByUser = new Map<string, AdminPlannerDeviceDetail[]>();
  for (const r of devicesRs.rows as any[]) {
    const uid = String(r.user_id || '');
    if (!uid) continue;
    const ua = String(r.user_agent || '');
    const parsed = parseUserAgentSummary(ua);
    const detail: AdminPlannerDeviceDetail = {
      deviceId: String(r.device_id || ''),
      deviceType: String(r.device_type || '') || parsed.deviceType,
      deviceName: String(r.device_name || '') || parsed.deviceName,
      os: String(r.os || '') || parsed.os,
      browser: String(r.browser || '') || parsed.browser,
      screen: String(r.screen || ''),
      country: String(r.country || ''),
      state: String(r.state || ''),
      city: String(r.city || ''),
      ip: String(r.ip || ''),
      timezone: String(r.timezone || ''),
      userAgent: ua,
      lastLoginAt: String(r.last_login_at || ''),
      createdAt: String(r.created_at || ''),
    };
    const arr = devicesByUser.get(uid) || [];
    arr.push(detail);
    devicesByUser.set(uid, arr);
  }

  // Group tasks by user_id
  const taskStatsByUser = new Map<
    string,
    { total: number; pending: number; completed: number; lastAt: string }
  >();
  for (const r of tasksRs.rows as any[]) {
    const uid = String(r.user_id || '');
    if (!uid) continue;
    const st = taskStatsByUser.get(uid) || { total: 0, pending: 0, completed: 0, lastAt: '' };
    st.total += 1;
    if (String(r.status || '') === 'completed') st.completed += 1;
    else st.pending += 1;
    st.lastAt = maxIsoDate([st.lastAt, String(r.updated_at || r.created_at || '')]);
    taskStatsByUser.set(uid, st);
  }

  // Index website_visitors_sql telemetry (mirrors E-Learning fallback by email / last-10 phone)
  const visitorByEmail = new Map<string, any>();
  const visitorByPhone10 = new Map<string, any>();
  for (const v of visitorsRs.rows as any[]) {
    const vEmail = String(v.visitor_email || '').trim().toLowerCase();
    const vPhone10 = String(v.visitor_phone || '').replace(/\D/g, '').slice(-10);
    if (vEmail && !visitorByEmail.has(vEmail)) visitorByEmail.set(vEmail, v);
    if (vPhone10.length >= 8 && !visitorByPhone10.has(vPhone10)) visitorByPhone10.set(vPhone10, v);
  }

  // Group planner items & image counts only (never retain item text or image URLs for admin privacy)
  const itemStatsByUser = new Map<
    string,
    {
      dayPlan: number;
      vision: number;
      actionPlan: number;
      goal: number;
      word: number;
      diamondPerson: number;
      event: number;
      journal: number;
      images: number;
      lastAt: string;
    }
  >();
  for (const r of itemsRs.rows as any[]) {
    const uid = String(r.user_id || '');
    if (!uid) continue;
    const st = itemStatsByUser.get(uid) || {
      dayPlan: 0,
      vision: 0,
      actionPlan: 0,
      goal: 0,
      word: 0,
      diamondPerson: 0,
      event: 0,
      journal: 0,
      images: 0,
      lastAt: '',
    };
    const type = String(r.item_type || '');
    if (type === 'day_plan') st.dayPlan += 1;
    else if (type === 'vision') st.vision += 1;
    else if (type === 'action_plan') st.actionPlan += 1;
    else if (type === 'goal') st.goal += 1;
    else if (type === 'word') st.word += 1;
    else if (type === 'diamond_person') st.diamondPerson += 1;
    else if (type === 'event') st.event += 1;
    else if (type === 'journal') st.journal += 1;

    try {
      const data = JSON.parse(String(r.data_json || '{}'));
      const imgUrl = typeof data?.imageUrl === 'string' ? data.imageUrl.trim() : '';
      if (imgUrl) {
        st.images += 1;
      }
      if (Array.isArray(data?.images)) {
        st.images += data.images.filter((u: unknown) => typeof u === 'string' && u.trim()).length;
      }
      if (Array.isArray(data?.milestones)) {
        for (const ms of data.milestones) {
          if (typeof ms?.imageUrl === 'string' && ms.imageUrl.trim()) {
            st.images += 1;
          }
        }
      }
    } catch {
      // Ignore malformed json
    }
    st.lastAt = maxIsoDate([st.lastAt, String(r.updated_at || r.created_at || '')]);
    itemStatsByUser.set(uid, st);
  }

  // Group category counts
  const catCountByUser = new Map<string, number>();
  for (const r of catsRs.rows as any[]) {
    const uid = String(r.user_id || '');
    if (uid) catCountByUser.set(uid, (catCountByUser.get(uid) || 0) + 1);
  }

  // Group accounting counts
  const accByUser = new Map<
    string,
    { banks: number; txns: number; holdings: number; lastAt: string }
  >();
  for (const r of banksRs.rows as any[]) {
    const uid = String(r.user_id || '');
    if (!uid) continue;
    const st = accByUser.get(uid) || { banks: 0, txns: 0, holdings: 0, lastAt: '' };
    st.banks += 1;
    accByUser.set(uid, st);
  }
  for (const r of txnsRs.rows as any[]) {
    const uid = String(r.user_id || '');
    if (!uid) continue;
    const st = accByUser.get(uid) || { banks: 0, txns: 0, holdings: 0, lastAt: '' };
    st.txns += 1;
    st.lastAt = maxIsoDate([st.lastAt, String(r.updated_at || '')]);
    accByUser.set(uid, st);
  }
  for (const r of holdingsRs.rows as any[]) {
    const uid = String(r.user_id || '');
    if (!uid) continue;
    const st = accByUser.get(uid) || { banks: 0, txns: 0, holdings: 0, lastAt: '' };
    st.holdings += 1;
    st.lastAt = maxIsoDate([st.lastAt, String(r.updated_at || '')]);
    accByUser.set(uid, st);
  }

  const nowMs = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const weekMs = 7 * dayMs;
  const monthMs = 30 * dayMs;

  const summary = {
    totalUsers: 0,
    dailyActiveUsers: 0,
    weeklyActiveUsers: 0,
    monthlyActiveUsers: 0,
    inactiveUsers: 0,
    androidAppUsers: 0,
    mobileWebUsers: 0,
    desktopUsers: 0,
    totalTasks: 0,
    totalDayPlan: 0,
    totalVisions: 0,
    totalActionPlans: 0,
    totalGoals: 0,
    totalWords: 0,
    totalDiamondPeople: 0,
    totalEvents: 0,
    totalJournal: 0,
    totalAccountsEntries: 0,
    totalImages: 0,
  };

  const users: AdminPlannerUserReport[] = (usersRs.rows as any[]).map((u) => {
    const uid = String(u.id || '');
    const emailLower = String(u.email || '').trim().toLowerCase();
    const phone = String(u.phone || '');
    const phone10 = phone.replace(/\D/g, '').slice(-10);
    const timezone = String(u.timezone || 'Asia/Kolkata');
    const devices = [...(devicesByUser.get(uid) || [])];

    // Fallback/enrich from website_visitors_sql just like E-Learning admin enrollments
    const matchedVisitor =
      visitorByEmail.get(emailLower) || (phone10.length >= 8 ? visitorByPhone10.get(phone10) : null);
    if (matchedVisitor) {
      const vUa = String(matchedVisitor.user_agent || '');
      const vParsed = parseUserAgentSummary(vUa);
      const vIp = String(matchedVisitor.ip || '');
      const vCountry = String(matchedVisitor.country || '');
      const vState = String(matchedVisitor.state || '');
      const vCity = String(matchedVisitor.city || '');
      if (devices.length === 0) {
        devices.push({
          deviceId: `visitor_${String(matchedVisitor.session_id || uid)}`,
          deviceType: vParsed.deviceType || String(matchedVisitor.device_type || 'Browser'),
          deviceName: vParsed.deviceName,
          os: vParsed.os,
          browser: vParsed.browser,
          screen: '',
          country: vCountry,
          state: vState,
          city: vCity,
          ip: vIp,
          timezone,
          userAgent: vUa,
          lastLoginAt: String(matchedVisitor.created_at || ''),
          createdAt: String(matchedVisitor.created_at || ''),
        });
      } else {
        if (!devices[0].deviceName && vParsed.deviceName) devices[0].deviceName = vParsed.deviceName;
        if (!devices[0].ip && vIp) devices[0].ip = vIp;
        if (!devices[0].country && vCountry) devices[0].country = vCountry;
        if (!devices[0].state && vState) devices[0].state = vState;
        if (!devices[0].city && vCity) devices[0].city = vCity;
      }
    }

    const primary = devices[0];
    const tStats = taskStatsByUser.get(uid) || { total: 0, pending: 0, completed: 0, lastAt: '' };
    const iStats = itemStatsByUser.get(uid) || {
      dayPlan: 0,
      vision: 0,
      actionPlan: 0,
      goal: 0,
      word: 0,
      diamondPerson: 0,
      event: 0,
      journal: 0,
      images: 0,
      lastAt: '',
    };
    const aStats = accByUser.get(uid) || { banks: 0, txns: 0, holdings: 0, lastAt: '' };
    const categoriesCount = catCountByUser.get(uid) || 0;

    const lastActiveAt = maxIsoDate([
      String(u.last_login_at || ''),
      String(u.updated_at || ''),
      primary?.lastLoginAt,
      tStats.lastAt,
      iStats.lastAt,
      aStats.lastAt,
      String(u.created_at || ''),
    ]);

    const diffMs = Math.max(0, nowMs - new Date(lastActiveAt || 0).getTime());
    const activeDaily = diffMs <= dayMs;
    const activeWeekly = diffMs <= weekMs;
    const activeMonthly = diffMs <= monthMs;
    const activityTier: ActivityTier = activeDaily
      ? 'daily'
      : activeWeekly
      ? 'weekly'
      : activeMonthly
      ? 'monthly'
      : 'inactive';

    const featuresUsed: string[] = [];
    if (tStats.total > 0) featuresUsed.push('Tasks & Alarms');
    if (iStats.dayPlan > 0) featuresUsed.push('Day Plan');
    if (iStats.vision > 0) featuresUsed.push('Vision');
    if (iStats.actionPlan > 0) featuresUsed.push('Action Plan');
    if (iStats.goal > 0) featuresUsed.push('Goals');
    if (iStats.word > 0) featuresUsed.push('Power Words');
    if (iStats.diamondPerson > 0) featuresUsed.push('Diamond People');
    if (iStats.event > 0) featuresUsed.push('Events');
    if (iStats.journal > 0) featuresUsed.push('Journal');
    if (aStats.txns + aStats.holdings > 0) featuresUsed.push('Accounts');

    const country =
      devices.find((d) => d.country)?.country || inferCountryFromPhoneOrTz(phone, timezone) || 'Unknown';
    const state = devices.find((d) => d.state)?.state || '—';
    const city = devices.find((d) => d.city)?.city || '—';

    const primaryDeviceType = primary?.deviceType || 'Not Recorded';
    summary.totalUsers += 1;
    if (activeDaily) summary.dailyActiveUsers += 1;
    if (activeWeekly) summary.weeklyActiveUsers += 1;
    if (activeMonthly) summary.monthlyActiveUsers += 1;
    else summary.inactiveUsers += 1;

    if (primaryDeviceType === 'Android App') summary.androidAppUsers += 1;
    else if (primaryDeviceType === 'Mobile Web' || primaryDeviceType === 'Tablet')
      summary.mobileWebUsers += 1;
    else if (primaryDeviceType === 'Desktop') summary.desktopUsers += 1;

    summary.totalTasks += tStats.total;
    summary.totalDayPlan += iStats.dayPlan;
    summary.totalVisions += iStats.vision;
    summary.totalActionPlans += iStats.actionPlan;
    summary.totalGoals += iStats.goal;
    summary.totalWords += iStats.word;
    summary.totalDiamondPeople += iStats.diamondPerson;
    summary.totalEvents += iStats.event;
    summary.totalJournal += iStats.journal;
    summary.totalAccountsEntries += aStats.txns + aStats.holdings;
    summary.totalImages += iStats.images;

    return {
      id: uid,
      name: String(u.name || ''),
      email: String(u.email || ''),
      phone,
      timezone,
      whatsappOptIn: Boolean(Number(u.whatsapp_opt_in ?? 1)),
      country,
      state,
      city,
      primaryIp: devices.find((d) => d.ip)?.ip || '—',
      primaryDeviceType,
      primaryDeviceName: devices.find((d) => d.deviceName)?.deviceName || '—',
      primaryOs: primary?.os || '—',
      primaryBrowser: primary?.browser || '—',
      primaryScreen: primary?.screen || '—',
      devicesCount: devices.length,
      devices,
      createdAt: String(u.created_at || ''),
      lastLoginAt: String(u.last_login_at || ''),
      lastActiveAt,
      activityTier,
      activeDaily,
      activeWeekly,
      activeMonthly,
      counts: {
        tasksTotal: tStats.total,
        tasksPending: tStats.pending,
        tasksCompleted: tStats.completed,
        dayPlan: iStats.dayPlan,
        vision: iStats.vision,
        actionPlan: iStats.actionPlan,
        goal: iStats.goal,
        word: iStats.word,
        diamondPerson: iStats.diamondPerson,
        event: iStats.event,
        journal: iStats.journal,
        categories: categoriesCount,
        accBanks: aStats.banks,
        accTxns: aStats.txns,
        accHoldings: aStats.holdings,
        images: iStats.images,
      },
      featuresUsedCount: featuresUsed.length,
      featuresUsed,
    };
  });

  // Sort by most recently active first
  users.sort(
    (a, b) => new Date(b.lastActiveAt || 0).getTime() - new Date(a.lastActiveAt || 0).getTime()
  );

  return { summary, users };
}
