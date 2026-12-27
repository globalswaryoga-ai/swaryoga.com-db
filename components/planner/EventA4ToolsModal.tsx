'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Columns,
  Download,
  Eye,
  FileSpreadsheet,
  Loader2,
  Plus,
  Printer,
  Rows,
  Save,
  Settings2,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import type { PlannerEventSubtype, PlannerItem, PlannerItemType } from './types';
import { usePlannerLang } from './plannerTranslations';

export type A4Orientation = 'portrait' | 'landscape';
export type A4AccentKey = 'teal' | 'indigo' | 'rose' | 'amber' | 'slate';

export interface EventToolSheetData {
  subtype: 'tool_sheet';
  eventType?: PlannerEventSubtype;
  linkedEventId?: string;
  linkedEventTitle?: string;
  heading1: string;
  heading2: string;
  orientation: A4Orientation;
  showSrNo: boolean;
  accent: A4AccentKey;
  columns: string[];
  columnWidths?: number[];
  rows: string[][];
  updatedAt?: string;
}

interface Props {
  initialSheet?: PlannerItem | null;
  initialMode?: 'edit' | 'preview';
  events?: PlannerItem[];
  onClose: () => void;
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
  }) => Promise<PlannerItem | null>;
}

const ACCENT_THEMES: Record<
  A4AccentKey,
  {
    label: string;
    dot: string;
    headerBg: string;
    border: string;
    thead: string;
    stripe: string;
    headingText: string;
  }
> = {
  teal: {
    label: 'Teal',
    dot: 'bg-teal-700',
    headerBg: 'bg-gradient-to-r from-[#0f766e] to-[#065f46] text-white',
    border: 'border-teal-700',
    thead: 'bg-teal-700 text-white',
    stripe: 'even:bg-teal-50/45',
    headingText: 'text-teal-900',
  },
  indigo: {
    label: 'Royal Blue',
    dot: 'bg-indigo-700',
    headerBg: 'bg-gradient-to-r from-indigo-700 to-blue-800 text-white',
    border: 'border-indigo-700',
    thead: 'bg-indigo-700 text-white',
    stripe: 'even:bg-indigo-50/45',
    headingText: 'text-indigo-950',
  },
  rose: {
    label: 'Rose',
    dot: 'bg-rose-600',
    headerBg: 'bg-gradient-to-r from-rose-600 to-pink-700 text-white',
    border: 'border-rose-600',
    thead: 'bg-rose-600 text-white',
    stripe: 'even:bg-rose-50/45',
    headingText: 'text-rose-950',
  },
  amber: {
    label: 'Gold',
    dot: 'bg-amber-600',
    headerBg: 'bg-gradient-to-r from-amber-600 to-orange-600 text-white',
    border: 'border-amber-600',
    thead: 'bg-amber-600 text-white',
    stripe: 'even:bg-amber-50/45',
    headingText: 'text-amber-950',
  },
  slate: {
    label: 'Classic Dark',
    dot: 'bg-slate-800',
    headerBg: 'bg-slate-900 text-white',
    border: 'border-slate-800',
    thead: 'bg-slate-800 text-white',
    stripe: 'even:bg-slate-50',
    headingText: 'text-slate-900',
  },
};

const COLUMN_PRESETS: Array<{ label: string; cols: string[]; h1: string; h2: string }> = [
  {
    label: 'Name, Mobile, Email, Remark',
    cols: ['Name', 'Mobile', 'Email', 'Remark'],
    h1: 'Event Guest & Contact List',
    h2: 'Participants • Mobile, Email & Remarks',
  },
  {
    label: 'Attendance (Name, Mobile, Batch, Sign, Remark)',
    cols: ['Name', 'Mobile', 'Batch', 'Sign', 'Remark'],
    h1: 'Event Attendance Sheet',
    h2: 'Session Registration & Sign-In Table',
  },
  {
    label: 'Fee Register (Name, Mobile, City, Amount, Status)',
    cols: ['Name', 'Mobile', 'City', 'Amount', 'Status'],
    h1: 'Registration & Collection List',
    h2: 'Fees, City & Confirmation Status',
  },
];

function csvEscapeCell(val: string): string {
  const s = String(val ?? '');
  if (s.includes('"') || s.includes(',') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function EventA4ToolsModal({
  initialSheet,
  initialMode = 'edit',
  events = [],
  onClose,
  onSaveItem,
}: Props) {
  const { t } = usePlannerLang();
  const existingData = (initialSheet?.data || {}) as Partial<EventToolSheetData>;

  const [viewMode, setViewMode] = useState<'edit' | 'preview'>(initialMode);
  const [eventType, setEventType] = useState<PlannerEventSubtype>(
    existingData.eventType === 'meeting' || existingData.eventType === 'birthday'
      ? existingData.eventType
      : 'event'
  );
  const [linkedEventId, setLinkedEventId] = useState<string>(existingData.linkedEventId || '');
  const [heading1, setHeading1] = useState<string>(
    existingData.heading1 || initialSheet?.title || 'Event Guest & Contact List'
  );
  const [heading2, setHeading2] = useState<string>(
    existingData.heading2 || 'Name, Mobile, Email & Remark Sheet'
  );
  const [orientation, setOrientation] = useState<A4Orientation>(
    existingData.orientation === 'landscape' ? 'landscape' : 'portrait'
  );
  const [showSrNo, setShowSrNo] = useState<boolean>(existingData.showSrNo !== false);
  const [accent, setAccent] = useState<A4AccentKey>(
    existingData.accent && ACCENT_THEMES[existingData.accent] ? existingData.accent : 'teal'
  );

  const initialCols =
    Array.isArray(existingData.columns) && existingData.columns.length > 0
      ? existingData.columns.map(String)
      : ['Name', 'Mobile', 'Email', 'Remark'];

  const [columns, setColumns] = useState<string[]>(initialCols);
  const [columnWidths, setColumnWidths] = useState<number[]>(() =>
    initialCols.map((c, idx) => {
      const savedW = Array.isArray(existingData.columnWidths) ? Number(existingData.columnWidths[idx]) : 0;
      if (Number.isFinite(savedW) && savedW >= 70) return Math.min(540, Math.round(savedW));
      const lc = c.toLowerCase();
      if (lc.includes('mobile') || lc.includes('phone')) return 135;
      if (lc.includes('email')) return 195;
      if (lc.includes('remark') || lc.includes('note')) return 220;
      return 175;
    })
  );
  const [rows, setRows] = useState<string[][]>(() => {
    if (Array.isArray(existingData.rows) && existingData.rows.length > 0) {
      return existingData.rows.map((r) =>
        initialCols.map((_, idx) => String(Array.isArray(r) && r[idx] !== undefined ? r[idx] : ''))
      );
    }
    return [
      initialCols.map(() => ''),
      initialCols.map(() => ''),
      initialCols.map(() => ''),
    ];
  });

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const a4SheetRef = useRef<HTMLDivElement>(null);

  const theme = ACCENT_THEMES[accent];

  const matchingEvents = useMemo(() => {
    const sorted = [...events].sort((a, b) =>
      String(a.data?.startDate || '').localeCompare(String(b.data?.startDate || ''))
    );
    return sorted;
  }, [events]);

  const linkedEvent = useMemo(
    () => matchingEvents.find((ev) => ev.id === linkedEventId) || null,
    [matchingEvents, linkedEventId]
  );

  const totalTablePx = useMemo(
    () => (showSrNo ? 48 : 0) + columnWidths.reduce((s, w) => s + w, 0) + 52,
    [showSrNo, columnWidths]
  );

  const totalColWidthSum = useMemo(
    () => Math.max(1, columnWidths.reduce((s, w) => s + w, 0)),
    [columnWidths]
  );

  const startResizeColumn = (colIdx: number, startClientX: number) => {
    const startW = columnWidths[colIdx] || 160;
    const onMove = (clientX: number) => {
      const nextW = Math.max(70, Math.min(540, Math.round(startW + (clientX - startClientX))));
      setColumnWidths((prev) => prev.map((w, i) => (i === colIdx ? nextW : w)));
    };
    const handleMouseMove = (ev: MouseEvent) => onMove(ev.clientX);
    const handleTouchMove = (ev: TouchEvent) => {
      if (ev.touches[0]) onMove(ev.touches[0].clientX);
    };
    const cleanup = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', cleanup);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', cleanup);
    };
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', cleanup);
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', cleanup);
  };

  const adjustColumnWidth = (colIdx: number, delta: number) => {
    setColumnWidths((prev) =>
      prev.map((w, i) => (i === colIdx ? Math.max(70, Math.min(540, w + delta)) : w))
    );
  };

  const nonEmptyRowsCount = useMemo(
    () => rows.filter((r) => r.some((cell) => cell.trim() !== '')).length,
    [rows]
  );

  const handleRenameColumn = (colIdx: number, val: string) => {
    setColumns((prev) => prev.map((c, idx) => (idx === colIdx ? val : c)));
  };

  const handleAddColumn = () => {
    const nextNum = columns.length + 1;
    setColumns((prev) => [...prev, `Column ${nextNum}`]);
    setColumnWidths((prev) => [...prev, 160]);
    setRows((prev) => prev.map((r) => [...r, '']));
  };

  const handleRemoveColumn = (colIdx: number) => {
    if (columns.length <= 1) return;
    setColumns((prev) => prev.filter((_, idx) => idx !== colIdx));
    setColumnWidths((prev) => prev.filter((_, idx) => idx !== colIdx));
    setRows((prev) => prev.map((r) => r.filter((_, idx) => idx !== colIdx)));
  };

  const handleCellChange = (rowIdx: number, colIdx: number, value: string) => {
    setRows((prev) =>
      prev.map((row, rIdx) =>
        rIdx === rowIdx ? row.map((cell, cIdx) => (cIdx === colIdx ? value : cell)) : row
      )
    );
  };

  const handleAddRows = (count = 1) => {
    setRows((prev) => [
      ...prev,
      ...Array.from({ length: count }, () => columns.map(() => '')),
    ]);
  };

  const handleRemoveRow = (rowIdx: number) => {
    setRows((prev) => (prev.length <= 1 ? [columns.map(() => '')] : prev.filter((_, i) => i !== rowIdx)));
  };

  const applyPreset = (preset: (typeof COLUMN_PRESETS)[number]) => {
    setColumns([...preset.cols]);
    setColumnWidths(
      preset.cols.map((c) => {
        const lc = c.toLowerCase();
        if (lc.includes('mobile') || lc.includes('phone')) return 135;
        if (lc.includes('email')) return 195;
        if (lc.includes('remark') || lc.includes('note')) return 220;
        return 170;
      })
    );
    setRows((prev) =>
      prev.map((r) => preset.cols.map((_, idx) => String(r[idx] ?? '')))
    );
    if (!initialSheet) {
      setHeading1(preset.h1);
      setHeading2(preset.h2);
    }
  };

  const handleSelectLinkedEvent = (evId: string) => {
    setLinkedEventId(evId);
    const chosen = matchingEvents.find((e) => e.id === evId);
    if (!chosen) return;
    const st = (chosen.data?.subtype as PlannerEventSubtype) || 'event';
    setEventType(st);
    setHeading1(chosen.title);
    const parts = [
      st === 'meeting' ? 'Meeting' : st === 'birthday' ? 'Birthday' : 'Event',
      chosen.data?.startDate ? String(chosen.data.startDate) : '',
      chosen.data?.startTime ? String(chosen.data.startTime) : '',
    ].filter(Boolean);
    setHeading2(parts.join(' • '));
  };

  const handleSave = async () => {
    const cleanH1 = heading1.trim() || 'Event List Sheet';
    setSaving(true);
    try {
      const normalizedRows = rows.map((r) => columns.map((_, idx) => String(r[idx] ?? '')));
      const saved = await onSaveItem({
        id: initialSheet?.id,
        itemType: 'event',
        title: cleanH1,
        category: 'Event Tools',
        data: {
          subtype: 'tool_sheet',
          eventType,
          linkedEventId: linkedEventId || undefined,
          linkedEventTitle: linkedEvent?.title || undefined,
          heading1: cleanH1,
          heading2: heading2.trim(),
          orientation,
          showSrNo,
          accent,
          columns: columns.map((c, idx) => c.trim() || `Column ${idx + 1}`),
          columnWidths,
          rows: normalizedRows,
          updatedAt: new Date().toISOString(),
        },
      });
      if (saved) {
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2200);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadCsv = () => {
    const cleanCols = columns.map((c, idx) => c.trim() || `Column ${idx + 1}`);
    const header = showSrNo ? ['Sr.', ...cleanCols] : cleanCols;
    const filledRows = rows.filter((r) => r.some((cell) => cell.trim() !== ''));
    const exportRows = (filledRows.length > 0 ? filledRows : rows).map((r, idx) => {
      const cells = cleanCols.map((_, cIdx) => csvEscapeCell(r[cIdx] || ''));
      return showSrNo ? [String(idx + 1), ...cells] : cells;
    });

    const lines = [
      header.map(csvEscapeCell).join(','),
      ...exportRows.map((row) => row.join(',')),
    ];
    // UTF-8 BOM so Hindi/Marathi/Unicode names open cleanly in Excel
    const csvBlob = new Blob(['\uFEFF' + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(csvBlob);
    const a = document.createElement('a');
    const slug =
      heading1
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || 'event-list';
    a.href = url;
    a.download = `${slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadA4Pdf = async () => {
    setViewMode('preview');
    await new Promise((resolve) => setTimeout(resolve, 120));
    const node = a4SheetRef.current;
    if (!node || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      const canvas = await html2canvas(node, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format: 'a4',
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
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

      const slug =
        heading1
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 44) || 'event-a4-report';
      pdf.save(`${slug}-a4.pdf`);
    } catch (err) {
      console.error('Event A4 PDF error:', err);
      window.print();
    } finally {
      setDownloadingPdf(false);
    }
  };

  const displayRows = useMemo(() => {
    const filled = rows.filter((r) => r.some((cell) => cell.trim() !== ''));
    return filled.length > 0 ? filled : rows;
  }, [rows]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex flex-col overflow-hidden">
      {/* Top Studio Bar */}
      <div className="px-3 sm:px-5 py-3 bg-gradient-to-r from-[#0f172a] via-[#0f766e] to-[#065f46] text-white flex flex-wrap items-center justify-between gap-2 shadow-md shrink-0 print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Table2 className="w-4 h-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
              Event Tools • A4 Table &amp; List Report
            </div>
            <div className="text-xs sm:text-sm font-black text-white truncate max-w-xs sm:max-w-md">
              {heading1 || 'Untitled A4 Sheet'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="inline-flex rounded-xl bg-white/15 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                viewMode === 'edit' ? 'bg-white text-slate-900 shadow-xs' : 'text-white hover:bg-white/10'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>{t('ev.editSheet')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                viewMode === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-white hover:bg-white/10'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{t('ev.a4Preview')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : savedNotice ? (
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{savedNotice ? t('common.done') : t('common.save')}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadA4Pdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-60"
          >
            {downloadingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{t('ev.downloadPdf')}</span>
            <span className="sm:hidden">PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
            title={t('ev.downloadCsv')}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('ev.downloadCsv')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode('preview');
              setTimeout(() => window.print(), 120);
            }}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
            title={t('ev.print')}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('ev.print')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            aria-label="Close Event Tools"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto bg-slate-200/85 p-3 sm:p-6">
        {viewMode === 'edit' ? (
          <div className="max-w-5xl mx-auto space-y-4">
            {/* A4 Size Settings ONLY (Heading 1, Heading 2, Page Setup, Table Preset) */}
            <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    A4 Report Settings (Heading 1, Heading 2 &amp; Page Layout)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Designed strictly for crisp A4 print &amp; PDF output ({nonEmptyRowsCount} filled row{nonEmptyRowsCount === 1 ? '' : 's'}).
                  </p>
                </div>

                {/* Page Orientation & Color */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                    {(['portrait', 'landscape'] as A4Orientation[]).map((ori) => (
                      <button
                        key={ori}
                        type="button"
                        onClick={() => setOrientation(ori)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold capitalize cursor-pointer ${
                          orientation === ori ? 'bg-teal-700 text-white' : 'text-slate-600'
                        }`}
                      >
                        A4 {ori}
                      </button>
                    ))}
                  </div>

                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showSrNo}
                      onChange={(e) => setShowSrNo(e.target.checked)}
                      className="accent-teal-700"
                    />
                    <span>Sr. No.</span>
                  </label>
                </div>
              </div>

              {/* Select Type (Event / Meeting / Birthday) & Link Existing Item */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-700 mb-1.5">
                    Select Type (Event / Meeting / Birthday)
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'event', label: 'Event' },
                        { id: 'meeting', label: 'Meeting' },
                        { id: 'birthday', label: 'Birthday' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setEventType(opt.id)}
                        className={`py-2 px-2.5 rounded-xl border text-xs font-extrabold cursor-pointer transition ${
                          eventType === opt.id
                            ? 'bg-teal-700 text-white border-teal-700 shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-slate-700 mb-1.5">
                    Link to Saved Event / Meeting / Birthday (Optional)
                  </label>
                  <select
                    value={linkedEventId}
                    onChange={(e) => handleSelectLinkedEvent(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800"
                  >
                    <option value="">-- Custom / Standalone Sheet --</option>
                    {matchingEvents.map((ev) => {
                      const st = String(ev.data?.subtype || 'event');
                      const tag = st === 'meeting' ? 'Meeting' : st === 'birthday' ? 'Birthday' : 'Event';
                      return (
                        <option key={ev.id} value={ev.id}>
                          [{tag}] {ev.title}
                          {ev.data?.startDate ? ` (${ev.data.startDate})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    {t('ev.heading1')}
                  </label>
                  <input
                    type="text"
                    value={heading1}
                    onChange={(e) => setHeading1(e.target.value)}
                    placeholder="e.g., Swar Yoga Retreat — Participant List"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    {t('ev.heading2')}
                  </label>
                  <input
                    type="text"
                    value={heading2}
                    onChange={(e) => setHeading2(e.target.value)}
                    placeholder="e.g., Date: 28 Dec 2026 • Pune Center"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
                  />
                </div>
              </div>

              {/* Quick Template & Accent Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-slate-500 mr-1">
                    Quick Columns:
                  </span>
                  {COLUMN_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-teal-50 hover:text-teal-900 border border-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer transition"
                    >
                      {p.cols.join(' • ')}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-extrabold text-slate-500">Theme:</span>
                  {(Object.keys(ACCENT_THEMES) as A4AccentKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAccent(key)}
                      title={ACCENT_THEMES[key].label}
                      className={`w-6 h-6 rounded-full ${ACCENT_THEMES[key].dot} cursor-pointer transition ${
                        accent === key ? 'ring-2 ring-offset-2 ring-slate-900 scale-110' : 'opacity-75 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Excel-like Rows & Columns Editor */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                  <FileSpreadsheet className="w-4 h-4 text-teal-700" />
                  <span>
                    Table Sheet ({rows.length} rows × {columns.length} columns)
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddColumn}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold cursor-pointer"
                  >
                    <Columns className="w-3.5 h-3.5" />
                    <span>+ Column</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddRows(1)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-extrabold cursor-pointer"
                  >
                    <Rows className="w-3.5 h-3.5" />
                    <span>+ Row</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddRows(5)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+5 Rows</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table
                  className="border-collapse table-fixed"
                  style={{ width: `${Math.max(580, totalTablePx)}px` }}
                >
                  <thead>
                    <tr className={theme.thead}>
                      {showSrNo && (
                        <th
                          style={{ width: '48px' }}
                          className="px-2 py-2.5 text-center text-[11px] font-extrabold border-r border-white/20"
                        >
                          Sr.
                        </th>
                      )}
                      {columns.map((colName, cIdx) => {
                        const colW = columnWidths[cIdx] || 170;
                        return (
                          <th
                            key={cIdx}
                            style={{ width: `${colW}px` }}
                            className="relative p-1.5 pr-3 border-r border-white/20 text-left align-top select-none"
                          >
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={colName}
                                onChange={(e) => handleRenameColumn(cIdx, e.target.value)}
                                placeholder={`Column ${cIdx + 1}`}
                                className="w-full min-w-0 px-2 py-1 rounded-lg bg-white/15 focus:bg-white focus:text-slate-900 text-white placeholder-white/70 text-xs font-extrabold outline-none"
                              />
                              {columns.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveColumn(cIdx)}
                                  className="p-1 rounded-lg hover:bg-white/20 text-white/80 hover:text-white cursor-pointer shrink-0"
                                  title="Remove column"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>

                            {/* Quick Width Controls (- / +) for Mobile & Touch + Width Display */}
                            <div className="flex items-center justify-between gap-1 mt-1 px-0.5 text-[10px] text-white/85">
                              <button
                                type="button"
                                onClick={() => adjustColumnWidth(cIdx, -25)}
                                className="px-1.5 py-0.2 rounded bg-white/15 hover:bg-white/30 font-extrabold cursor-pointer"
                                title="Narrow column"
                              >
                                −
                              </button>
                              <span className="font-mono text-[9px] opacity-85">{colW}px</span>
                              <button
                                type="button"
                                onClick={() => adjustColumnWidth(cIdx, 25)}
                                className="px-1.5 py-0.2 rounded bg-white/15 hover:bg-white/30 font-extrabold cursor-pointer"
                                title="Widen column"
                              >
                                +
                              </button>
                            </div>

                            {/* Drag-to-Resize Column Handle on Right Border */}
                            <div
                              role="separator"
                              aria-orientation="vertical"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                startResizeColumn(cIdx, e.clientX);
                              }}
                              onTouchStart={(e) => {
                                if (e.touches[0]) startResizeColumn(cIdx, e.touches[0].clientX);
                              }}
                              title="Drag left or right to resize column width"
                              className="absolute top-0 right-0 bottom-0 w-2.5 cursor-col-resize hover:bg-amber-300/75 active:bg-amber-400 transition"
                            />
                          </th>
                        );
                      })}
                      <th
                        style={{ width: '52px' }}
                        className="px-2 py-2.5 text-center text-[11px] font-extrabold"
                      >
                        Del
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {rows.map((row, rIdx) => (
                      <tr key={rIdx} className={theme.stripe}>
                        {showSrNo && (
                          <td className="px-2 py-1.5 text-center text-xs font-extrabold text-slate-500 border-r border-slate-200 bg-slate-50/70">
                            {rIdx + 1}
                          </td>
                        )}
                        {columns.map((_, cIdx) => (
                          <td key={cIdx} className="p-1 border-r border-slate-200">
                            <input
                              type="text"
                              value={row[cIdx] ?? ''}
                              onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                              placeholder={`Enter ${columns[cIdx] || 'value'}...`}
                              className="w-full px-2.5 py-2 rounded-lg text-xs sm:text-sm text-slate-900 focus:bg-teal-50/50 focus:ring-1 focus:ring-teal-500 outline-none bg-transparent"
                            />
                          </td>
                        ))}
                        <td className="px-1.5 py-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(rIdx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500">
                  Tip: Drag any column edge (or use − / +) to resize width, then click <strong>A4 Preview</strong> or <strong>Download A4 PDF</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setViewMode('preview')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview A4 Sheet →</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* A4 Size Print & PDF Preview Sheet */
          <div className="w-full overflow-x-auto pb-8">
            <div
              ref={a4SheetRef}
              className={`mx-auto bg-white shadow-2xl border border-slate-300 overflow-hidden print:shadow-none print:border-0 ${
                orientation === 'landscape' ? 'w-[1060px] min-h-[740px]' : 'w-[794px] min-h-[1122px]'
              } flex flex-col justify-between p-8 sm:p-10 space-y-6`}
            >
              <div className="space-y-5">
                {/* Heading 1 & Heading 2 A4 Banner */}
                <div className={`rounded-2xl p-5 sm:p-6 ${theme.headerBg} shadow-xs`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-white/80">
                        {eventType === 'meeting'
                          ? 'Meeting Sheet'
                          : eventType === 'birthday'
                          ? 'Birthday List'
                          : 'Event Sheet'}
                      </div>
                      <h1 className="text-xl sm:text-2xl font-black tracking-tight break-words">
                        {heading1.trim() || 'Event List Report'}
                      </h1>
                      {heading2.trim() && (
                        <h2 className="text-xs sm:text-sm font-semibold text-white/90 break-words">
                          {heading2.trim()}
                        </h2>
                      )}
                    </div>
                    <div className="text-right text-[11px] font-bold text-white/85 shrink-0">
                      <div>A4 {orientation === 'landscape' ? 'Landscape' : 'Portrait'}</div>
                      <div>
                        Total Rows: {displayRows.length}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Clean A4 Data Table (Respects Resized Column Proportions) */}
                <div className={`rounded-xl border ${theme.border} overflow-hidden`}>
                  <table className="w-full border-collapse text-left table-fixed">
                    <thead>
                      <tr className={theme.thead}>
                        {showSrNo && (
                          <th
                            style={{ width: '44px' }}
                            className="px-2 py-2.5 text-center text-xs font-extrabold border-r border-white/25"
                          >
                            Sr.
                          </th>
                        )}
                        {columns.map((colName, cIdx) => {
                          const wPct = ((columnWidths[cIdx] || 170) / totalColWidthSum) * 100;
                          return (
                            <th
                              key={cIdx}
                              style={{ width: `${wPct.toFixed(2)}%` }}
                              className="px-3 py-2.5 text-xs font-extrabold border-r last:border-r-0 border-white/25 break-words"
                            >
                              {colName.trim() || `Column ${cIdx + 1}`}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {displayRows.map((row, rIdx) => (
                        <tr key={rIdx} className={theme.stripe}>
                          {showSrNo && (
                            <td className="px-3 py-2 text-center text-xs font-bold text-slate-600 border-r border-slate-200">
                              {rIdx + 1}
                            </td>
                          )}
                          {columns.map((_, cIdx) => (
                            <td
                              key={cIdx}
                              className="px-3 py-2 text-xs font-medium text-slate-900 border-r last:border-r-0 border-slate-200 break-words"
                            >
                              {row[cIdx] || ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* A4 Sheet Footer */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>Swar Yoga Life Planner • Event A4 Sheet</span>
                <span>
                  Date:{' '}
                  {new Date().toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
