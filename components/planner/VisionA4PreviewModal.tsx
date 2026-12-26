'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  Calendar,
  Check,
  Clock,
  Download,
  Flag,
  Loader2,
  MessageCircle,
  Printer,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import type {
  PlannerActionMilestone,
  PlannerItem,
  PlannerMilestoneSubItem,
  PlannerTask,
} from './types';

interface Props {
  vision?: PlannerItem;
  actionPlans: PlannerItem[];
  tasks: PlannerTask[];
  onClose: () => void;
}

const MILESTONE_PALETTES = [
  {
    card: 'border-emerald-300 bg-gradient-to-br from-emerald-50/90 to-white',
    badge: 'bg-emerald-700 text-white',
    accentText: 'text-emerald-800',
  },
  {
    card: 'border-sky-300 bg-gradient-to-br from-sky-50/90 to-white',
    badge: 'bg-sky-700 text-white',
    accentText: 'text-sky-800',
  },
  {
    card: 'border-amber-300 bg-gradient-to-br from-amber-50/90 to-white',
    badge: 'bg-amber-600 text-white',
    accentText: 'text-amber-900',
  },
  {
    card: 'border-violet-300 bg-gradient-to-br from-violet-50/90 to-white',
    badge: 'bg-violet-700 text-white',
    accentText: 'text-violet-800',
  },
  {
    card: 'border-rose-300 bg-gradient-to-br from-rose-50/90 to-white',
    badge: 'bg-rose-600 text-white',
    accentText: 'text-rose-800',
  },
  {
    card: 'border-teal-300 bg-gradient-to-br from-teal-50/90 to-white',
    badge: 'bg-teal-700 text-white',
    accentText: 'text-teal-800',
  },
];

function toSameOriginImageUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  const cdnMatch = trimmed.match(/^https?:\/\/[^/]+\.b-cdn\.net\/(.+)$/i);
  if (cdnMatch?.[1]) {
    return `/api/media/bunny/${cdnMatch[1].replace(/^\/+/, '')}`;
  }
  return trimmed;
}

export default function VisionA4PreviewModal({ vision, actionPlans, tasks, onClose }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [imgFallback, setImgFallback] = useState(false);

  const taskMap = useMemo(() => {
    const m = new Map<string, PlannerTask>();
    for (const t of tasks) m.set(t.id, t);
    return m;
  }, [tasks]);

  const isSubDone = useCallback(
    (sub: PlannerMilestoneSubItem): boolean => {
      if (sub.linkedTaskId) {
        const t = taskMap.get(sub.linkedTaskId);
        if (t) return t.status === 'completed';
      }
      return Boolean(sub.done);
    },
    [taskMap]
  );

  const stats = useMemo(() => {
    let totalMilestones = 0;
    let totalSubItems = 0;
    let completedSubItems = 0;
    for (const plan of actionPlans) {
      const msList: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
        ? plan.data.milestones
        : [];
      totalMilestones += msList.length;
      for (const ms of msList) {
        const items = ms.items || [];
        totalSubItems += items.length;
        completedSubItems += items.filter(isSubDone).length;
      }
    }
    const pct = totalSubItems > 0 ? Math.round((completedSubItems / totalSubItems) * 100) : 0;
    return {
      planCount: actionPlans.length,
      totalMilestones,
      totalSubItems,
      completedSubItems,
      pct,
    };
  }, [actionPlans, isSubDone]);

  const rawImgUrl = String(vision?.data?.imageUrl || '').trim();
  const displayImgUrl = imgFallback ? rawImgUrl : toSameOriginImageUrl(rawImgUrl);
  const titleText = vision?.title || actionPlans[0]?.title || 'Vision Blueprint';

  const handleDownloadPdf = async () => {
    const node = sheetRef.current;
    if (!node || downloading) return;
    setDownloading(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);

      const canvas = await html2canvas(node, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        logging: false,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.94);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
      const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 2) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      const safeSlug = titleText
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'vision-plan';
      pdf.save(`${safeSlug}-a4-blueprint.pdf`);
    } catch (err) {
      console.error('A4 PDF download error:', err);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex flex-col overflow-hidden">
      {/* Top Action Bar */}
      <div className="px-4 py-3 bg-gradient-to-r from-[#0f172a] via-[#0f766e] to-[#065f46] text-white flex flex-wrap items-center justify-between gap-2 shadow-md shrink-0 print:hidden">
        <div className="min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
            A4 Vision Blueprint Preview
          </div>
          <div className="text-sm font-black text-white truncate max-w-md">{titleText}</div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-60"
          >
            {downloading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{downloading ? 'Preparing PDF...' : 'Download A4 PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            title="Close Preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable A4 Canvas Area */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6 flex justify-center items-start">
        <div
          ref={sheetRef}
          className="w-full max-w-[794px] bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 print:shadow-none print:rounded-none print:border-0"
        >
          {/* Colorful Top A4 Header */}
          <div className="bg-gradient-to-r from-[#0f5132] via-[#0f766e] to-[#047857] p-5 sm:p-7 text-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  {vision?.category || 'Vision Blueprint'}
                </span>
                {(vision?.data?.startDate || vision?.data?.targetDate) && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/15 text-white text-[11px] font-bold">
                    <Calendar className="w-3.5 h-3.5 text-amber-300" />
                    {vision?.data?.startDate || 'Start'} → {vision?.data?.targetDate || 'Target'}
                  </span>
                )}
                {(vision?.data?.currentMetric || vision?.data?.targetMetric) && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-950/50 border border-emerald-300/40 text-amber-200 text-[11px] font-extrabold">
                    <Target className="w-3.5 h-3.5" />
                    {vision?.data?.currentMetric
                      ? `${vision.data.currentMetric} → ${vision.data.targetMetric || ''}`
                      : `Target: ${vision.data?.targetMetric || ''}`}
                  </span>
                )}
              </div>

              <span className="text-[11px] font-bold text-teal-100 uppercase tracking-wider">
                Swar Yoga Life Planner
              </span>
            </div>

            <h1 className="text-xl sm:text-3xl font-black leading-tight text-white">
              {titleText}
            </h1>

            {vision?.data?.notes && (
              <p className="text-xs sm:text-sm text-emerald-50 bg-white/10 rounded-2xl px-4 py-2.5 border border-white/15 leading-relaxed">
                &ldquo;{vision.data.notes}&rdquo;
              </p>
            )}
          </div>

          <div className="p-5 sm:p-7 space-y-6">
            {/* Vision Image Showcase Card */}
            {displayImgUrl && (
              <div className="rounded-2xl overflow-hidden border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 via-teal-50 to-amber-50 p-2 sm:p-3 shadow-xs">
                <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center">
                  <img
                    src={displayImgUrl}
                    alt={titleText}
                    crossOrigin="anonymous"
                    onError={() => {
                      if (!imgFallback) setImgFallback(true);
                    }}
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
            )}

            {/* Colorful Summary KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200">
                <div className="text-[10px] font-extrabold uppercase text-teal-700">Action Plans</div>
                <div className="text-2xl font-black text-teal-950 mt-0.5">{stats.planCount}</div>
              </div>
              <div className="p-3 rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50 border border-sky-200">
                <div className="text-[10px] font-extrabold uppercase text-sky-700">Milestones</div>
                <div className="text-2xl font-black text-sky-950 mt-0.5">{stats.totalMilestones}</div>
              </div>
              <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200">
                <div className="text-[10px] font-extrabold uppercase text-amber-800">Goals &amp; Tasks</div>
                <div className="text-2xl font-black text-amber-950 mt-0.5">{stats.totalSubItems}</div>
              </div>
              <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-100 to-green-50 border border-emerald-300">
                <div className="text-[10px] font-extrabold uppercase text-emerald-800">Completed</div>
                <div className="text-2xl font-black text-emerald-950 mt-0.5">
                  {stats.completedSubItems}/{stats.totalSubItems}{' '}
                  <span className="text-xs font-bold text-emerald-700">({stats.pct}%)</span>
                </div>
              </div>
            </div>

            {/* Action Plans & Milestones Section */}
            <div className="space-y-5">
              {actionPlans.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50/40 p-6 text-center text-xs font-semibold text-slate-600">
                  No Action Plans or Milestones added to this Vision yet. Click &ldquo;+ Action Plan &amp; Milestones&rdquo; to add Milestone 1, Goals, Tasks &amp; Reminders.
                </div>
              ) : (
                actionPlans.map((plan, planIdx) => {
                  const milestones: PlannerActionMilestone[] = Array.isArray(plan.data?.milestones)
                    ? plan.data.milestones
                    : [];

                  return (
                    <div
                      key={plan.id}
                      className="rounded-2xl border-2 border-teal-200 overflow-hidden bg-white shadow-xs"
                    >
                      {/* Action Plan Heading Card */}
                      <div className="px-4 py-3.5 bg-gradient-to-r from-teal-50 via-emerald-50 to-cyan-50 border-b border-teal-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-700 text-white text-[10px] font-extrabold uppercase">
                              <Flag className="w-3 h-3" />
                              Action Plan {actionPlans.length > 1 ? planIdx + 1 : ''}
                            </span>
                            {(plan.data?.startDate || plan.data?.endDate) && (
                              <span className="text-[11px] font-bold text-teal-900">
                                📅 {plan.data.startDate || '...'} → {plan.data.endDate || '...'}
                              </span>
                            )}
                            {plan.data?.preferredTime && (
                              <span className="text-[11px] font-bold text-slate-600">
                                ⏰ {plan.data.preferredTime}
                              </span>
                            )}
                          </div>
                          <h2 className="text-base sm:text-lg font-black text-slate-900">
                            {plan.title}
                          </h2>
                          {plan.data?.notes && (
                            <p className="text-xs text-slate-600">{plan.data.notes}</p>
                          )}
                        </div>
                        <div className="px-3 py-1 rounded-xl bg-white border border-teal-200 text-xs font-extrabold text-teal-800">
                          {milestones.length} Milestone{milestones.length === 1 ? '' : 's'}
                        </div>
                      </div>

                      {/* Colorful Milestone Cards */}
                      <div className="p-4 space-y-3.5">
                        {milestones.length === 0 ? (
                          <p className="text-xs text-slate-500 text-center py-3">
                            No milestones added inside this Action Plan yet.
                          </p>
                        ) : (
                          milestones.map((ms, msIdx) => {
                            const pal = MILESTONE_PALETTES[msIdx % MILESTONE_PALETTES.length];
                            const subItems = ms.items || [];
                            const doneCount = subItems.filter(isSubDone).length;
                            const msDone = Boolean(ms.done);

                            return (
                              <div
                                key={ms.id}
                                className={`rounded-2xl border-2 p-3.5 sm:p-4 space-y-2.5 ${pal.card}`}
                              >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="space-y-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span
                                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${pal.badge}`}
                                      >
                                        Milestone {msIdx + 1}
                                      </span>
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                                        <Calendar className="w-3 h-3 text-teal-700" />
                                        {ms.startDate} → {ms.endDate}
                                      </span>
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">
                                        <Clock className="w-3 h-3 text-teal-700" />
                                        {ms.time}
                                      </span>
                                      <span className={`text-[11px] font-extrabold ${pal.accentText}`}>
                                        ({doneCount}/{subItems.length} done)
                                      </span>
                                    </div>
                                    <h3 className="text-sm sm:text-base font-black text-slate-900">
                                      {ms.title}
                                    </h3>
                                    {ms.notes && (
                                      <p className="text-xs text-slate-700">{ms.notes}</p>
                                    )}
                                  </div>

                                  <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                                      msDone
                                        ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                                        : 'bg-white border-slate-300 text-slate-700'
                                    }`}
                                  >
                                    {msDone && <Check className="w-3 h-3 stroke-[3]" />}
                                    {msDone ? 'Completed' : 'Active'}
                                  </span>
                                </div>

                                {ms.imageUrl && (
                                  <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-900 flex items-center justify-center">
                                    <img
                                      src={toSameOriginImageUrl(ms.imageUrl)}
                                      alt={ms.title}
                                      crossOrigin="anonymous"
                                      className="w-full h-full object-contain"
                                    />
                                  </div>
                                )}

                                {/* Sub-Items Inside Milestone */}
                                {subItems.length > 0 && (
                                  <div className="grid grid-cols-1 gap-2 pt-1">
                                    {subItems.map((sub) => {
                                      const done = isSubDone(sub);
                                      const kindTag =
                                        sub.kind === 'goal'
                                          ? 'bg-amber-100 text-amber-900 border-amber-200'
                                          : sub.kind === 'task'
                                          ? 'bg-teal-100 text-teal-900 border-teal-200'
                                          : 'bg-rose-100 text-rose-900 border-rose-200';
                                      const kindText =
                                        sub.kind === 'goal'
                                          ? '🎯 Goal'
                                          : sub.kind === 'task'
                                          ? '✅ Task'
                                          : '⏰ Reminder';

                                      return (
                                        <div
                                          key={sub.id}
                                          className={`flex items-start justify-between gap-2.5 p-2.5 rounded-xl border ${
                                            done
                                              ? 'bg-emerald-50/70 border-emerald-300'
                                              : 'bg-white border-slate-200'
                                          }`}
                                        >
                                          <div className="flex items-start gap-2 min-w-0">
                                            <span
                                              style={{
                                                width: '18px',
                                                height: '18px',
                                                minWidth: '18px',
                                                minHeight: '18px',
                                                borderRadius: '5px',
                                                border: done
                                                  ? '2px solid #16a34a'
                                                  : '2px solid #4ade80',
                                                backgroundColor: done ? '#bbf7d0' : '#f0fdf4',
                                                color: done
                                                  ? '#15803d'
                                                  : 'rgba(22, 163, 74, 0.35)',
                                              }}
                                              className="mt-0.5 inline-flex items-center justify-center shrink-0"
                                            >
                                              <Check className="w-3 h-3 stroke-[3]" />
                                            </span>
                                            <div className="space-y-0.5 min-w-0">
                                              <div className="flex flex-wrap items-center gap-1.5">
                                                <span
                                                  className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${kindTag}`}
                                                >
                                                  {kindText}
                                                </span>
                                                <span
                                                  className={`text-xs sm:text-sm font-bold ${
                                                    done
                                                      ? 'line-through text-slate-500'
                                                      : 'text-slate-900'
                                                  }`}
                                                >
                                                  {sub.title}
                                                </span>
                                              </div>
                                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                                                <span>
                                                  📅 {sub.startDate} → {sub.endDate}
                                                </span>
                                                <span>⏰ {sub.time}</span>
                                                {sub.repeatType && sub.repeatType !== 'once' && (
                                                  <span className="text-teal-700 font-semibold">
                                                    🔁 {sub.repeatType}
                                                  </span>
                                                )}
                                                {sub.whatsappReminder && (
                                                  <span className="inline-flex items-center gap-0.5 text-emerald-700 font-semibold">
                                                    <MessageCircle className="w-3 h-3" /> WhatsApp
                                                  </span>
                                                )}
                                                {sub.alertMode && (
                                                  <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                                                    <AlarmClock className="w-3 h-3" /> {sub.alertMode}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          </div>

                                          <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                                              done
                                                ? 'bg-emerald-100 text-emerald-900'
                                                : 'bg-slate-100 text-slate-600'
                                            }`}
                                          >
                                            {done ? 'Done' : 'Pending'}
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* A4 Blueprint Footer */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
              <span>Swar Yoga Life Planner • A4 Vision Blueprint</span>
              <span>
                Printed on{' '}
                {new Date().toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
