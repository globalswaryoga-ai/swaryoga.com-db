'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlarmClock,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  Eye,
  Gem,
  Globe,
  Image as ImageIcon,
  Laptop,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Monitor,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sunrise,
  Tablet,
  Target,
  Trophy,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import type {
  ActivityTier,
  AdminLifePlannerReport,
  AdminPlannerUserReport,
} from '@/lib/bunnyAdminPlannerReport';

function fmtDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getTierBadge(tier: ActivityTier) {
  if (tier === 'daily') {
    return {
      label: 'Daily Active',
      cls: 'bg-emerald-100 text-emerald-900 border-emerald-200',
      dot: 'bg-emerald-500',
    };
  }
  if (tier === 'weekly') {
    return {
      label: 'Weekly Active',
      cls: 'bg-sky-100 text-sky-900 border-sky-200',
      dot: 'bg-sky-500',
    };
  }
  if (tier === 'monthly') {
    return {
      label: 'Monthly Active',
      cls: 'bg-purple-100 text-purple-900 border-purple-200',
      dot: 'bg-purple-500',
    };
  }
  return {
    label: 'Inactive (>30d)',
    cls: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  };
}

function getDeviceIcon(deviceType: string) {
  if (deviceType === 'Android App' || deviceType === 'Mobile Web') return Smartphone;
  if (deviceType === 'Tablet') return Tablet;
  if (deviceType === 'Desktop') return Laptop;
  return Monitor;
}

export default function AdminLifePlannerPage() {
  const token = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AdminLifePlannerReport | null>(null);

  const [search, setSearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<'all' | ActivityTier>('all');
  const [deviceFilter, setDeviceFilter] = useState<string>('all');
  const [selectedUser, setSelectedUser] = useState<AdminPlannerUserReport | null>(null);

  const openUserInspector = useCallback((u: AdminPlannerUserReport) => {
    setSelectedUser(u);
  }, []);

  const fetchReport = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/crm/life-planner', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error || 'Failed to load Life Planner admin analytics');
      }
      setReport({ summary: json.summary, users: json.users || [] });
    } catch (err: any) {
      setError(err?.message || 'Error loading Life Planner users');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const filteredUsers = useMemo(() => {
    const users = report?.users || [];
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (activityFilter === 'daily' && !u.activeDaily) return false;
      if (activityFilter === 'weekly' && !u.activeWeekly) return false;
      if (activityFilter === 'monthly' && !u.activeMonthly) return false;
      if (activityFilter === 'inactive' && u.activeMonthly) return false;

      if (deviceFilter !== 'all' && u.primaryDeviceType !== deviceFilter) return false;

      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.country.toLowerCase().includes(q) ||
        u.state.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        u.primaryIp.toLowerCase().includes(q) ||
        u.primaryDeviceType.toLowerCase().includes(q) ||
        u.primaryDeviceName.toLowerCase().includes(q) ||
        u.primaryOs.toLowerCase().includes(q) ||
        u.primaryBrowser.toLowerCase().includes(q)
      );
    });
  }, [report, search, activityFilter, deviceFilter]);

  const handleExportCsv = () => {
    if (!filteredUsers.length) return;
    const headers = [
      'Name',
      'Email',
      'WhatsApp',
      'Country',
      'State',
      'City',
      'IP Address',
      'Timezone',
      'Device Type',
      'Phone / Device Name',
      'OS',
      'Browser',
      'Screen',
      'Devices Count',
      'Active Status',
      'Last Active',
      'Joined At',
      'Features Used Count',
      'Features Used',
      'Tasks',
      'Day Plan',
      'Vision',
      'Action Plan',
      'Goals',
      'Power Words',
      'Diamond People',
      'Events',
      'Categories',
      'Accounts Entries',
      'Images Uploaded',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredUsers.map((u) =>
      [
        u.name,
        u.email,
        u.phone ? `+${u.phone}` : '',
        u.country,
        u.state,
        u.city,
        u.primaryIp,
        u.timezone,
        u.primaryDeviceType,
        u.primaryDeviceName,
        u.primaryOs,
        u.primaryBrowser,
        u.primaryScreen,
        u.devicesCount,
        getTierBadge(u.activityTier).label,
        u.lastActiveAt,
        u.createdAt,
        u.featuresUsedCount,
        u.featuresUsed.join(' | '),
        u.counts.tasksTotal,
        u.counts.dayPlan,
        u.counts.vision,
        u.counts.actionPlan,
        u.counts.goal,
        u.counts.word,
        u.counts.diamondPerson,
        u.counts.event,
        u.counts.categories,
        u.counts.accTxns + u.counts.accHoldings,
        u.counts.images,
      ]
        .map(esc)
        .join(',')
    );
    const csv = [headers.map(esc).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `life-planner-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const s = report?.summary;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-900 text-[11px] font-extrabold uppercase tracking-wider">
              CRM • Admin Life Planner
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-bold">
              Bunny DB Live
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            Life Planner Users, Devices, Locations &amp; Feature Usage
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track Name, WhatsApp, Email, Device &amp; IP address, Country &amp; City, Active status (Daily / Weekly / Monthly), and feature usage in numbers only.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/planner"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:border-teal-600 text-xs font-bold text-slate-800"
          >
            <ExternalLink className="w-3.5 h-3.5 text-teal-700" />
            <span>Open Life Planner App</span>
          </Link>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!filteredUsers.length}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={fetchReport}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm font-semibold text-rose-800">
          {error}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => setActivityFilter('all')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
            activityFilter === 'all'
              ? 'bg-slate-900 text-white border-slate-900 shadow-md'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold opacity-80">
            <span>Total Users</span>
            <Users className="w-4 h-4" />
          </div>
          <div className="text-2xl font-black mt-1">{s?.totalUsers ?? '—'}</div>
          <div className="text-[10px] opacity-75 mt-1">
            APK: {s?.androidAppUsers ?? 0} • Web: {(s?.mobileWebUsers ?? 0) + (s?.desktopUsers ?? 0)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActivityFilter('daily')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
            activityFilter === 'daily'
              ? 'bg-emerald-700 text-white border-emerald-700 shadow-md'
              : 'bg-white border-emerald-200 hover:border-emerald-400'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold opacity-85">
            <span>Daily Active</span>
            <Activity className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black mt-1">{s?.dailyActiveUsers ?? '—'}</div>
          <div className="text-[10px] opacity-75 mt-1">Active in last 24 hrs</div>
        </button>

        <button
          type="button"
          onClick={() => setActivityFilter('weekly')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
            activityFilter === 'weekly'
              ? 'bg-sky-700 text-white border-sky-700 shadow-md'
              : 'bg-white border-sky-200 hover:border-sky-400'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold opacity-85">
            <span>Weekly Active</span>
            <Calendar className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-2xl font-black mt-1">{s?.weeklyActiveUsers ?? '—'}</div>
          <div className="text-[10px] opacity-75 mt-1">Active in last 7 days</div>
        </button>

        <button
          type="button"
          onClick={() => setActivityFilter('monthly')}
          className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
            activityFilter === 'monthly'
              ? 'bg-purple-700 text-white border-purple-700 shadow-md'
              : 'bg-white border-purple-200 hover:border-purple-400'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold opacity-85">
            <span>Monthly Active</span>
            <CheckCircle2 className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl font-black mt-1">{s?.monthlyActiveUsers ?? '—'}</div>
          <div className="text-[10px] opacity-75 mt-1">Active in last 30 days</div>
        </button>

        <div className="p-4 rounded-2xl bg-white border border-amber-200">
          <div className="flex items-center justify-between text-xs font-bold text-amber-800">
            <span>Total Images</span>
            <ImageIcon className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">{s?.totalImages ?? '—'}</div>
          <div className="text-[10px] text-slate-500 mt-1">Vision, Day Plan, Event &amp; VIP</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-teal-200">
          <div className="flex items-center justify-between text-xs font-bold text-teal-800">
            <span>All Saved Items</span>
            <ClipboardCheck className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {s
              ? s.totalTasks +
                s.totalDayPlan +
                s.totalVisions +
                s.totalActionPlans +
                s.totalGoals +
                s.totalWords +
                s.totalDiamondPeople +
                s.totalEvents +
                s.totalAccountsEntries
              : '—'}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Across all 9 planner tools</div>
        </div>
      </div>

      {/* Platform-Wide Feature Totals Bar */}
      {s && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-wrap gap-2 items-center">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mr-1">
            Platform Totals:
          </span>
          <span className="px-2.5 py-1 rounded-full bg-teal-50 text-teal-900 border border-teal-200 text-xs font-bold">
            ⏰ Tasks: {s.totalTasks}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold">
            🌅 Day Plan: {s.totalDayPlan}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-900 border border-purple-200 text-xs font-bold">
            🎯 Vision: {s.totalVisions}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-900 border border-blue-200 text-xs font-bold">
            🚩 Action Plan: {s.totalActionPlans}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-yellow-50 text-yellow-900 border border-yellow-200 text-xs font-bold">
            🏆 Goals: {s.totalGoals}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-fuchsia-50 text-fuchsia-900 border border-fuchsia-200 text-xs font-bold">
            📖 Power Words: {s.totalWords}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-orange-50 text-orange-900 border border-orange-200 text-xs font-bold">
            💎 Diamond People: {s.totalDiamondPeople}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-900 border border-indigo-200 text-xs font-bold">
            🎉 Events: {s.totalEvents}
          </span>
          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-bold">
            💰 Accounts: {s.totalAccountsEntries}
          </span>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Name, WhatsApp, Email, Country, City, Device, OS..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value as 'all' | ActivityTier)}
            aria-label="Filter by active period"
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
          >
            <option value="all">All Activity ({s?.totalUsers ?? 0})</option>
            <option value="daily">🟢 Daily Active ({s?.dailyActiveUsers ?? 0})</option>
            <option value="weekly">🔵 Weekly Active ({s?.weeklyActiveUsers ?? 0})</option>
            <option value="monthly">🟣 Monthly Active ({s?.monthlyActiveUsers ?? 0})</option>
            <option value="inactive">⚪ Inactive &gt;30d ({s?.inactiveUsers ?? 0})</option>
          </select>

          <select
            value={deviceFilter}
            onChange={(e) => setDeviceFilter(e.target.value)}
            aria-label="Filter by device type"
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
          >
            <option value="all">All Devices</option>
            <option value="Android App">Android App</option>
            <option value="Mobile Web">Mobile Web</option>
            <option value="Tablet">Tablet</option>
            <option value="Desktop">Desktop</option>
            <option value="Not Recorded">Not Recorded</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-teal-700">
            <Loader2 className="w-7 h-7 animate-spin" />
            <p className="text-xs font-bold">Loading Life Planner analytics from Bunny DB...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No Life Planner users match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  <th className="py-3 px-3">#</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">WhatsApp</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Device &amp; IP</th>
                  <th className="py-3 px-4">Active Status</th>
                  <th className="py-3 px-4">Data Numbers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredUsers.map((u, idx) => {
                  const tier = getTierBadge(u.activityTier);
                  const DevIcon = getDeviceIcon(u.primaryDeviceType);
                  const waLink = u.phone ? `https://wa.me/${u.phone.replace(/\D/g, '')}` : '';
                  const totalItemsCount =
                    u.counts.tasksTotal +
                    u.counts.dayPlan +
                    u.counts.vision +
                    u.counts.actionPlan +
                    u.counts.goal +
                    u.counts.word +
                    u.counts.diamondPerson +
                    u.counts.event +
                    u.counts.accTxns +
                    u.counts.accHoldings;

                  return (
                    <tr
                      key={u.id}
                      onClick={() => openUserInspector(u)}
                      className="hover:bg-teal-50/50 transition cursor-pointer"
                    >
                      <td className="py-3 px-3 font-bold text-slate-400">{idx + 1}</td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-extrabold text-sm text-slate-900">
                          {u.name || 'Unnamed User'}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {u.phone ? (
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:underline"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>+{u.phone}</span>
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-slate-700 font-medium">
                        {u.email}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                          <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>
                            {[u.city !== '—' ? u.city : '', u.state !== '—' ? u.state : '', u.country]
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 font-bold text-slate-800">
                          <DevIcon className="w-3.5 h-3.5 text-teal-700" />
                          <span>{u.primaryDeviceType}</span>
                          {u.primaryDeviceName !== '—' && (
                            <span className="text-[11px] font-semibold text-slate-600">
                              • {u.primaryDeviceName}
                            </span>
                          )}
                        </div>
                        {u.primaryIp && u.primaryIp !== '—' && (
                          <div className="text-[10px] font-mono text-slate-500 mt-0.5 pl-1">
                            IP: {u.primaryIp}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${tier.cls}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${tier.dot}`} />
                          {tier.label}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-lg bg-teal-700 text-white text-[11px] font-extrabold">
                            {u.featuresUsedCount}/9
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-extrabold">
                            {totalItemsCount} items
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-extrabold">
                            🖼️ {u.counts.images}
                          </span>
                          <Eye className="w-4 h-4 text-teal-700" />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Privacy-Safe User Numbers & Device/IP Inspector Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#0f172a] via-[#0f766e] to-[#166235] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="text-lg font-black text-white truncate">
                  {selectedUser.name || selectedUser.email}
                </h2>
                <p className="text-xs text-teal-100 truncate">
                  {selectedUser.email} • +{selectedUser.phone} •{' '}
                  {[selectedUser.city, selectedUser.state, selectedUser.country]
                    .filter((x) => x && x !== '—')
                    .join(', ')}
                  {selectedUser.primaryIp !== '—' ? ` • IP: ${selectedUser.primaryIp}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Strict Privacy Banner */}
              <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-950">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  <strong>Privacy Mode Active:</strong> Admin can only view numeric counts, activity status, IP address, location, and device metadata. Personal text, entries, financial rows, and images are never shown.
                </span>
              </div>

              {/* Contact, Location & Activity Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">Contact</div>
                  <div className="font-extrabold text-slate-900">{selectedUser.name || 'Unnamed'}</div>
                  <div className="text-slate-700 break-all">{selectedUser.email}</div>
                  <div className="font-bold text-emerald-800">+{selectedUser.phone}</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">Address (City / State / Country) &amp; IP</div>
                  <div className="font-extrabold text-slate-900">
                    {[selectedUser.city, selectedUser.state, selectedUser.country]
                      .filter((x) => x && x !== '—')
                      .join(', ') || 'Unknown'}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Country: <strong>{selectedUser.country}</strong> • State: <strong>{selectedUser.state}</strong> • City: <strong>{selectedUser.city}</strong>
                  </div>
                  <div className="font-mono text-slate-700">IP: {selectedUser.primaryIp || '—'}</div>
                  <div className="text-slate-600">Timezone: {selectedUser.timezone}</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-extrabold uppercase text-slate-500">Activity</div>
                  <div className="font-extrabold text-slate-900">{getTierBadge(selectedUser.activityTier).label}</div>
                  <div className="text-slate-600">Last Active: {fmtDateTime(selectedUser.lastActiveAt)}</div>
                  <div className="text-slate-500">Joined: {fmtDateTime(selectedUser.createdAt)}</div>
                </div>
              </div>

              {/* Feature Counts Grid (Numbers Only) */}
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">
                  All User Data in Numbers ({selectedUser.featuresUsedCount} / 9 Features Used)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                  {[
                    {
                      label: 'Tasks & Alarms',
                      val: selectedUser.counts.tasksTotal,
                      sub: `${selectedUser.counts.tasksCompleted} done • ${selectedUser.counts.tasksPending} pending`,
                      icon: AlarmClock,
                      cls: 'bg-teal-50 border-teal-200 text-teal-900',
                    },
                    {
                      label: 'Day Plan',
                      val: selectedUser.counts.dayPlan,
                      sub: 'Entries count',
                      icon: Sunrise,
                      cls: 'bg-amber-50 border-amber-200 text-amber-900',
                    },
                    {
                      label: 'Vision Board',
                      val: selectedUser.counts.vision,
                      sub: 'Visions count',
                      icon: Target,
                      cls: 'bg-purple-50 border-purple-200 text-purple-900',
                    },
                    {
                      label: 'Action Plan',
                      val: selectedUser.counts.actionPlan,
                      sub: 'Milestones count',
                      icon: ClipboardCheck,
                      cls: 'bg-blue-50 border-blue-200 text-blue-900',
                    },
                    {
                      label: 'Goals',
                      val: selectedUser.counts.goal,
                      sub: 'Goals count',
                      icon: Trophy,
                      cls: 'bg-yellow-50 border-yellow-200 text-yellow-900',
                    },
                    {
                      label: 'Power Words',
                      val: selectedUser.counts.word,
                      sub: 'Words count',
                      icon: BookOpen,
                      cls: 'bg-fuchsia-50 border-fuchsia-200 text-fuchsia-900',
                    },
                    {
                      label: 'Diamond People',
                      val: selectedUser.counts.diamondPerson,
                      sub: 'VIP count',
                      icon: Gem,
                      cls: 'bg-orange-50 border-orange-200 text-orange-900',
                    },
                    {
                      label: 'Events',
                      val: selectedUser.counts.event,
                      sub: 'Events count',
                      icon: Calendar,
                      cls: 'bg-indigo-50 border-indigo-200 text-indigo-900',
                    },
                    {
                      label: 'Accounts',
                      val: selectedUser.counts.accTxns + selectedUser.counts.accHoldings,
                      sub: `${selectedUser.counts.accBanks} banks • ${selectedUser.counts.accTxns} txns`,
                      icon: Wallet,
                      cls: 'bg-emerald-50 border-emerald-200 text-emerald-900',
                    },
                    {
                      label: 'Images Uploaded',
                      val: selectedUser.counts.images,
                      sub: `${selectedUser.counts.categories} categories`,
                      icon: ImageIcon,
                      cls: 'bg-rose-50 border-rose-200 text-rose-900',
                    },
                  ].map((card: any) => {
                    const CIcon = card.icon;
                    return (
                      <div key={card.label} className={`p-3 rounded-2xl border ${card.cls}`}>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold">{card.label}</span>
                          <CIcon className="w-3.5 h-3.5 opacity-80" />
                        </div>
                        <div className="text-xl font-black mt-1">{card.val}</div>
                        <div className="text-[10px] opacity-75 truncate">{card.sub}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* All Connected Devices, IP Addresses & Locations */}
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                  Registered Devices, IP Addresses &amp; Locations ({selectedUser.devices.length})
                </h3>
                {selectedUser.devices.length === 0 ? (
                  <p className="text-xs text-slate-500 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                    No device/IP telemetry recorded yet for this user (captures automatically on next open/login).
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedUser.devices.map((dev) => (
                      <div
                        key={dev.deviceId}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-extrabold text-slate-900">
                            {dev.deviceType || 'Device'}
                            {dev.deviceName ? ` • ${dev.deviceName}` : ''} • {dev.os} • {dev.browser}
                          </div>
                          <div className="text-slate-600">
                            Address: <strong>{[dev.city, dev.state, dev.country].filter(Boolean).join(', ') || '—'}</strong>
                            {dev.screen ? ` • Screen: ${dev.screen}` : ''}
                            {dev.ip ? ` • IP: ${dev.ip}` : ''}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate max-w-lg">
                            Device ID: {dev.deviceId}
                          </div>
                        </div>
                        <div className="text-right text-[11px] font-semibold text-slate-600">
                          <div>Last active: {fmtDateTime(dev.lastLoginAt)}</div>
                          <div className="text-[10px] text-slate-400">
                            First seen: {fmtDateTime(dev.createdAt)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
