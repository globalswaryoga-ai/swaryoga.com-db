'use client';

import React, { useRef, useState } from 'react';
import { Download, Loader2, ShieldCheck, X } from 'lucide-react';
import type { MyGrowthSnapshot } from '@/lib/plannerGrowthEngine';

export interface WheelAreaDef {
  key: 'physical' | 'mental' | 'spiritual' | 'financial' | 'career' | 'family' | 'learning' | 'recreation';
  label: string;
}

export const WHEEL_AREAS: WheelAreaDef[] = [
  { key: 'physical', label: 'Physical Health' },
  { key: 'mental', label: 'Mental & Emotional Well-being' },
  { key: 'spiritual', label: 'Spirituality' },
  { key: 'financial', label: 'Financial Growth' },
  { key: 'career', label: 'Career & Business' },
  { key: 'family', label: 'Family & Relationships' },
  { key: 'learning', label: 'Knowledge & Learning' },
  { key: 'recreation', label: 'Recreation & Personal Time' },
];

interface Props {
  open: boolean;
  userName: string;
  currency: string;
  snapshot: MyGrowthSnapshot;
  wheelScores: Record<string, number>;
  prevWheelScores: Record<string, number> | null;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}

function fmtDur(sec: number): string {
  const mins = Math.round(sec / 60);
  if (mins < 60) return `${mins} min`;
  return `${(sec / 3600).toFixed(1)} hrs`;
}

export default function GrowthReportModal({
  open,
  userName,
  currency,
  snapshot,
  wheelScores,
  prevWheelScores,
  onClose,
  onShowToast,
}: Props) {
  const [incWheel, setIncWheel] = useState(true);
  const [incFinance, setIncFinance] = useState(false);
  const [incJournal, setIncJournal] = useState(false);
  const [incWords, setIncWords] = useState(true);
  const [incAchievements, setIncAchievements] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  if (!open) return null;

  const handleDownloadPdf = async () => {
    if (!reportRef.current || downloading) return;
    setDownloading(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
      });
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      const imgData = canvas.toDataURL('image/png');
      const ratio = Math.min((pdfW - 16) / canvas.width, (pdfH - 16) / canvas.height);
      const w = canvas.width * ratio;
      const h = canvas.height * ratio;
      pdf.addImage(imgData, 'PNG', (pdfW - w) / 2, 8, w, h);
      pdf.save(`Swar-Yoga-My-Growth-${snapshot.range.key}-${snapshot.range.end}.pdf`);
      onShowToast?.('Growth Report PDF downloaded!');
    } catch (err) {
      console.error('Growth PDF error:', err);
      onShowToast?.('Could not generate PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-3xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0f766e] to-[#065f46] text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-base font-extrabold !text-white">Download Growth Report PDF</h3>
            <p className="text-[11px] text-teal-100">
              Exclude private sections before downloading or sharing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            aria-label="Close Growth Report"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 bg-slate-50">
          {/* Privacy Filter Checkboxes */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2">
            <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-700" />
              <span>Privacy Controls — Sections Included in PDF</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { label: 'Wheel of Life', val: incWheel, set: setIncWheel },
                  { label: 'Words & Commitments', val: incWords, set: setIncWords },
                  { label: 'Achievements', val: incAchievements, set: setIncAchievements },
                  { label: 'Financial Summary (Private)', val: incFinance, set: setIncFinance },
                  { label: 'Journal Activity (Private)', val: incJournal, set: setIncJournal },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.label}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    opt.val
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={opt.val}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="accent-teal-700"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Printable A4 Report Preview */}
          <div
            ref={reportRef}
            className="bg-white rounded-2xl border border-slate-300 p-5 sm:p-6 space-y-4 text-slate-900"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-teal-700">
                  Swar Yoga Life Planner • Personal Growth Report
                </div>
                <h4 className="text-lg font-black text-slate-900 mt-0.5">{userName || 'Friend'}</h4>
                <div className="text-xs text-slate-600">
                  Period: <strong>{snapshot.range.label}</strong> ({snapshot.range.start} to{' '}
                  {snapshot.range.end})
                </div>
              </div>
              <div className="px-4 py-2 rounded-2xl bg-teal-50 border border-teal-200 text-center">
                <div className="text-[10px] font-extrabold uppercase text-teal-800">Life Score</div>
                <div className="text-2xl font-black text-teal-900">{snapshot.lifeScore.score}/100</div>
              </div>
            </div>

            {/* Core Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                <div className="font-extrabold text-slate-700">Tasks Completion</div>
                <div className="text-sm font-black mt-0.5">
                  {snapshot.tasks.completed}/{snapshot.tasks.total} ({snapshot.tasks.pct}%)
                </div>
              </div>
              <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                <div className="font-extrabold text-slate-700">Habit Progress</div>
                <div className="text-sm font-black mt-0.5">
                  {snapshot.habits.dailyCompletionPct}% • {snapshot.habits.currentStreak}d streak
                </div>
              </div>
              <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                <div className="font-extrabold text-slate-700">Vision &amp; Goals</div>
                <div className="text-sm font-black mt-0.5">
                  {snapshot.visionPlansGoals.achievedVisions}/{snapshot.visionPlansGoals.totalVisions} Visions •{' '}
                  {snapshot.visionPlansGoals.achievedGoals}/{snapshot.visionPlansGoals.totalGoals} Goals
                </div>
              </div>
              <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                <div className="font-extrabold text-slate-700">Sadhana Practice</div>
                <div className="text-sm font-black mt-0.5">
                  {snapshot.sadhana.pranayamaSessions + snapshot.sadhana.meditationSessions} sessions •{' '}
                  {fmtDur(snapshot.sadhana.totalDurationSec)}
                </div>
              </div>
              {incWords && (
                <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="font-extrabold text-slate-700">Power Words</div>
                  <div className="text-sm font-black mt-0.5">
                    {snapshot.words.fulfilled}/{snapshot.words.total} ({snapshot.words.pct}%)
                  </div>
                </div>
              )}
              {incJournal && (
                <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="font-extrabold text-slate-700">Journal &amp; Ideas</div>
                  <div className="text-sm font-black mt-0.5">
                    {snapshot.journal.thoughts} Thoughts • {snapshot.journal.ideas} Ideas •{' '}
                    {snapshot.journal.notebook} Notes
                  </div>
                </div>
              )}
            </div>

            {incFinance && (
              <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 text-xs">
                <div className="font-extrabold text-emerald-900 mb-1">Financial Summary</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>Income: <strong>{currency}{snapshot.finance.income.toLocaleString()}</strong></div>
                  <div>Expenses: <strong>{currency}{snapshot.finance.expenses.toLocaleString()}</strong></div>
                  <div>Savings: <strong>{currency}{snapshot.finance.savings.toLocaleString()}</strong></div>
                  <div>Net Worth: <strong>{currency}{snapshot.finance.netWorth.toLocaleString()}</strong></div>
                </div>
              </div>
            )}

            {incWheel && (
              <div className="p-3 rounded-xl border border-slate-200">
                <div className="text-xs font-extrabold text-slate-900 mb-2">
                  Wheel of Life Assessment (1–10)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                  {WHEEL_AREAS.map((a) => (
                    <div key={a.key} className="px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 flex justify-between">
                      <span className="truncate">{a.label}</span>
                      <strong>
                        {wheelScores[a.key] ?? 5}/10
                        {prevWheelScores && prevWheelScores[a.key] !== undefined ? ` (${prevWheelScores[a.key]})` : ''}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {incAchievements && snapshot.achievements.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-slate-900">Top Achievements</div>
                <div className="space-y-1 text-[11px]">
                  {snapshot.achievements.slice(0, 6).map((a) => (
                    <div key={a.id} className="px-2.5 py-1.5 rounded-lg bg-amber-50/60 border border-amber-200 flex justify-between gap-2">
                      <span className="font-bold truncate">{a.title}</span>
                      <span className="text-slate-500 shrink-0">{a.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {snapshot.nextActions.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-extrabold text-slate-900">Areas Requiring Improvement</div>
                <ul className="list-disc pl-5 text-[11px] text-slate-700 space-y-0.5">
                  {snapshot.nextActions.map((na) => (
                    <li key={na.id}>
                      <strong>{na.title}:</strong> {na.detail}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-extrabold cursor-pointer"
          >
            {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>{downloading ? 'Generating PDF...' : 'Download A4 PDF'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
