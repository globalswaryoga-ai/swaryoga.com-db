'use client';

import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Columns,
  Download,
  FileSpreadsheet,
  Italic,
  Loader2,
  Plus,
  Printer,
  Redo2,
  Rows,
  Save,
  Sigma,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { PlannerItem, PlannerItemType } from './types';

interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  bg?: string;
  color?: string;
}

interface ExcelTabSheet {
  id: string;
  name: string;
  cols: number;
  rows: number;
  colWidths: number[];
  cells: Record<string, string>;
  styles: Record<string, CellStyle>;
}

interface ExcelWorkbookData {
  section: 'notebook';
  notebookMode: 'excel';
  date: string;
  updatedAt?: string;
  sheets: ExcelTabSheet[];
}

interface Props {
  items: PlannerItem[];
  darkMode?: boolean;
  onSaveItem: (payload: {
    id?: string;
    itemType: PlannerItemType;
    title: string;
    category?: string;
    data?: Record<string, any>;
    silent?: boolean;
  }) => Promise<PlannerItem | null>;
  onDeleteItem: (id: string) => Promise<void>;
}

const FILL_SWATCHES = [
  { label: 'None', value: '' },
  { label: 'Mint', value: '#dcfce7' },
  { label: 'Sky', value: '#e0f2fe' },
  { label: 'Amber', value: '#fef3c7' },
  { label: 'Rose', value: '#ffe4e6' },
  { label: 'Violet', value: '#f3e8ff' },
];

const TEXT_SWATCHES = [
  { label: 'Dark', value: '#0f172a' },
  { label: 'Green', value: '#047857' },
  { label: 'Blue', value: '#1d4ed8' },
  { label: 'Red', value: '#be123c' },
  { label: 'Amber', value: '#b45309' },
];

function colIndexToLetter(index: number): string {
  let n = index;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

function letterToColIndex(letters: string): number {
  let idx = 0;
  const up = letters.toUpperCase();
  for (let i = 0; i < up.length; i += 1) {
    idx = idx * 26 + (up.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function cellKey(col: number, row: number): string {
  return `${colIndexToLetter(col)}${row + 1}`;
}

function parseCellKey(key: string): { col: number; row: number } | null {
  const m = /^([A-Z]+)(\d+)$/i.exec(key.trim());
  if (!m) return null;
  return { col: letterToColIndex(m[1]), row: Math.max(0, Number(m[2]) - 1) };
}

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function createEmptySheet(name = 'Sheet 1', rows = 20, cols = 8): ExcelTabSheet {
  return {
    id: newId('sh'),
    name,
    cols,
    rows,
    colWidths: Array.from({ length: cols }, () => 118),
    cells: {},
    styles: {},
  };
}

function expandRangeKeys(rangeStr: string): string[] {
  const parts = rangeStr.split(':').map((p) => p.trim().toUpperCase());
  if (parts.length !== 2) return [parts[0]].filter(Boolean);
  const a = parseCellKey(parts[0]);
  const b = parseCellKey(parts[1]);
  if (!a || !b) return [];
  const r1 = Math.min(a.row, b.row);
  const r2 = Math.max(a.row, b.row);
  const c1 = Math.min(a.col, b.col);
  const c2 = Math.max(a.col, b.col);
  const keys: string[] = [];
  for (let r = r1; r <= r2; r += 1) {
    for (let c = c1; c <= c2; c += 1) {
      keys.push(cellKey(c, r));
    }
  }
  return keys;
}

function toNumeric(val: string | number): number | null {
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const cleaned = String(val || '').replace(/[,₹$\s]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function evaluateCell(
  key: string,
  cells: Record<string, string>,
  depth = 0
): string {
  const raw = String(cells[key] ?? '');
  if (!raw.startsWith('=')) return raw;
  if (depth > 8) return '#ERR!';

  const expr = raw.slice(1).trim();
  const fnMatch = /^(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\(([^)]+)\)$/i.exec(expr);
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase();
    const args = fnMatch[2].split(',').map((s) => s.trim());
    const nums: number[] = [];
    for (const arg of args) {
      if (arg.includes(':')) {
        for (const k of expandRangeKeys(arg)) {
          const n = toNumeric(evaluateCell(k, cells, depth + 1));
          if (n !== null) nums.push(n);
        }
      } else {
        const refVal = parseCellKey(arg) ? evaluateCell(arg.toUpperCase(), cells, depth + 1) : arg;
        const n = toNumeric(refVal);
        if (n !== null) nums.push(n);
      }
    }
    if (fn === 'COUNT') return String(nums.length);
    if (nums.length === 0) return '0';
    if (fn === 'SUM') return formatNum(nums.reduce((a, b) => a + b, 0));
    if (fn === 'AVERAGE' || fn === 'AVG') return formatNum(nums.reduce((a, b) => a + b, 0) / nums.length);
    if (fn === 'MIN') return formatNum(Math.min(...nums));
    if (fn === 'MAX') return formatNum(Math.max(...nums));
  }

  // Basic arithmetic expression with cell refs (e.g. =A1+B1*2)
  const replaced = expr.replace(/\b([A-Z]+\d+)\b/gi, (ref) => {
    const n = toNumeric(evaluateCell(ref.toUpperCase(), cells, depth + 1));
    return n !== null ? String(n) : '0';
  });

  if (/^[0-9+\-*/().\s]+$/.test(replaced)) {
    try {
      // Safe arithmetic-only evaluation
      const val = Function(`"use strict"; return (${replaced});`)();
      if (typeof val === 'number' && Number.isFinite(val)) {
        return formatNum(val);
      }
    } catch {
      return '#ERR!';
    }
  }

  return '#ERR!';
}

function formatNum(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function parseSheetArray(item: PlannerItem): ExcelTabSheet[] {
  const raw = item.data?.sheets;
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((s: any, idx: number) => ({
      id: String(s.id || newId('sh')),
      name: String(s.name || `Sheet ${idx + 1}`),
      cols: Math.max(1, Math.min(26, Number(s.cols) || 8)),
      rows: Math.max(1, Math.min(200, Number(s.rows) || 20)),
      colWidths: Array.isArray(s.colWidths)
        ? s.colWidths.map((w: any) => Math.max(70, Math.min(420, Number(w) || 118)))
        : Array.from({ length: Math.max(1, Number(s.cols) || 8) }, () => 118),
      cells: s.cells && typeof s.cells === 'object' ? { ...s.cells } : {},
      styles: s.styles && typeof s.styles === 'object' ? { ...s.styles } : {},
    }));
  }
  return [createEmptySheet('Sheet 1')];
}

export default function JournalExcelSheet({
  items,
  darkMode = false,
  onSaveItem,
  onDeleteItem,
}: Props) {
  const workbooks = useMemo(
    () =>
      items
        .filter(
          (it) =>
            it.itemType === 'journal' &&
            it.data?.section === 'notebook' &&
            it.data?.notebookMode === 'excel'
        )
        .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))),
    [items]
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [mode, setMode] = useState<'list' | 'editor'>('list');
  const [wbTitle, setWbTitle] = useState('My Excel Workbook');
  const [sheets, setSheets] = useState<ExcelTabSheet[]>([createEmptySheet('Sheet 1')]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [selectedCell, setSelectedCell] = useState<string>('A1');
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [undoStack, setUndoStack] = useState<ExcelTabSheet[][]>([]);
  const [redoStack, setRedoStack] = useState<ExcelTabSheet[][]>([]);
  const [showFillPicker, setShowFillPicker] = useState(false);
  const [showTextPicker, setShowTextPicker] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  const activeSheet = sheets[activeSheetIdx] || sheets[0];
  const selectedCellRaw = activeSheet?.cells[selectedCell] ?? '';
  const selectedCellStyle = activeSheet?.styles[selectedCell] || {};

  const pushHistory = (prevSheets: ExcelTabSheet[]) => {
    setUndoStack((h) => [...h.slice(-19), JSON.parse(JSON.stringify(prevSheets))]);
    setRedoStack([]);
  };

  const updateActiveSheet = (updater: (s: ExcelTabSheet) => ExcelTabSheet, recordUndo = true) => {
    setSheets((prev) => {
      if (recordUndo) pushHistory(prev);
      return prev.map((s, idx) => (idx === activeSheetIdx ? updater(s) : s));
    });
    setDirty(true);
  };

  const openNewWorkbook = () => {
    setEditingId(null);
    setWbTitle(`Excel Sheet ${workbooks.length + 1}`);
    setSheets([createEmptySheet('Sheet 1', 20, 8)]);
    setActiveSheetIdx(0);
    setSelectedCell('A1');
    setEditingCell(null);
    setUndoStack([]);
    setRedoStack([]);
    setDirty(true);
    setMode('editor');
  };

  const openExistingWorkbook = (item: PlannerItem) => {
    setEditingId(item.id);
    setWbTitle(item.title || 'Excel Sheet');
    setSheets(parseSheetArray(item));
    setActiveSheetIdx(0);
    setSelectedCell('A1');
    setEditingCell(null);
    setUndoStack([]);
    setRedoStack([]);
    setDirty(false);
    setMode('editor');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: ExcelWorkbookData = {
        section: 'notebook',
        notebookMode: 'excel',
        date: getTodayIso(),
        updatedAt: new Date().toISOString(),
        sheets,
      };
      const saved = await onSaveItem({
        id: editingId || undefined,
        itemType: 'journal',
        title: wbTitle.trim() || 'Untitled Excel Sheet',
        category: 'Notebook Excel',
        data: payload,
      });
      if (saved?.id) {
        setEditingId(saved.id);
        setDirty(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((h) => h.slice(0, -1));
    setRedoStack((r) => [...r, JSON.parse(JSON.stringify(sheets))]);
    setSheets(prev);
    setDirty(true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((h) => [...h, JSON.parse(JSON.stringify(sheets))]);
    setSheets(next);
    setDirty(true);
  };

  const setCellValue = (key: string, val: string) => {
    updateActiveSheet((s) => {
      const nextCells = { ...s.cells };
      if (val === '') delete nextCells[key];
      else nextCells[key] = val;
      return { ...s, cells: nextCells };
    });
  };

  const toggleStyle = (patch: Partial<CellStyle>) => {
    updateActiveSheet((s) => {
      const cur = s.styles[selectedCell] || {};
      return {
        ...s,
        styles: {
          ...s.styles,
          [selectedCell]: { ...cur, ...patch },
        },
      };
    });
  };

  const handleInsertSum = () => {
    const parsed = parseCellKey(selectedCell);
    if (!parsed) return;
    const colLetter = colIndexToLetter(parsed.col);
    const endRow = parsed.row > 0 ? parsed.row : activeSheet.rows - 1;
    if (parsed.row > 0) {
      setCellValue(selectedCell, `=SUM(${colLetter}1:${colLetter}${endRow})`);
    } else {
      const targetRow = Math.min(activeSheet.rows - 1, 1);
      const targetKey = cellKey(parsed.col, targetRow);
      setSelectedCell(targetKey);
      setCellValue(targetKey, `=SUM(${colLetter}1:${colLetter}${targetRow})`);
    }
  };

  const addRow = () => {
    updateActiveSheet((s) => ({ ...s, rows: Math.min(200, s.rows + 1) }));
  };

  const removeLastRow = () => {
    if (activeSheet.rows <= 1) return;
    updateActiveSheet((s) => ({ ...s, rows: s.rows - 1 }));
  };

  const addCol = () => {
    if (activeSheet.cols >= 26) return;
    updateActiveSheet((s) => ({
      ...s,
      cols: s.cols + 1,
      colWidths: [...s.colWidths, 118],
    }));
  };

  const removeLastCol = () => {
    if (activeSheet.cols <= 1) return;
    updateActiveSheet((s) => ({
      ...s,
      cols: s.cols - 1,
      colWidths: s.colWidths.slice(0, -1),
    }));
  };

  const addTabSheet = () => {
    const nextIdx = sheets.length;
    setSheets((prev) => [...prev, createEmptySheet(`Sheet ${nextIdx + 1}`)]);
    setActiveSheetIdx(nextIdx);
    setSelectedCell('A1');
    setDirty(true);
  };

  const buildSheetMatrix = (sh: ExcelTabSheet): (string | number)[][] => {
    const matrix: (string | number)[][] = [];
    for (let r = 0; r < sh.rows; r += 1) {
      const rowArr: (string | number)[] = [];
      for (let c = 0; c < sh.cols; c += 1) {
        const val = evaluateCell(cellKey(c, r), sh.cells);
        const num = toNumeric(val);
        rowArr.push(val !== '' && num !== null && !String(val).includes(' ') ? num : val);
      }
      matrix.push(rowArr);
    }
    return matrix;
  };

  const downloadXlsx = (title: string, targetSheets: ExcelTabSheet[]) => {
    const wb = XLSX.utils.book_new();
    for (const sh of targetSheets) {
      const matrix = buildSheetMatrix(sh);
      const ws = XLSX.utils.aoa_to_sheet(matrix);
      ws['!cols'] = sh.colWidths.map((w) => ({ wpx: w }));
      XLSX.utils.book_append_sheet(wb, ws, (sh.name || 'Sheet').slice(0, 31));
    }
    const safeName = (title || 'swaryoga-sheet').replace(/[^a-z0-9-_]+/gi, '_');
    XLSX.writeFile(wb, `${safeName}.xlsx`);
  };

  const downloadCsv = () => {
    const matrix = buildSheetMatrix(activeSheet);
    const ws = XLSX.utils.aoa_to_sheet(matrix);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(wbTitle || 'sheet').replace(/[^a-z0-9-_]+/gi, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const importedSheets: ExcelTabSheet[] = wb.SheetNames.slice(0, 10).map((name) => {
        const ws = wb.Sheets[name];
        const aoa: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        const rowCount = Math.max(15, Math.min(200, aoa.length + 5));
        const colCount = Math.max(
          6,
          Math.min(26, aoa.reduce((m, r) => Math.max(m, r.length), 0) + 1)
        );
        const cells: Record<string, string> = {};
        aoa.forEach((rowArr, r) => {
          rowArr.forEach((val, c) => {
            if (val !== undefined && val !== null && String(val) !== '') {
              cells[cellKey(c, r)] = String(val);
            }
          });
        });
        return {
          id: newId('sh'),
          name: name || 'Sheet 1',
          rows: rowCount,
          cols: colCount,
          colWidths: Array.from({ length: colCount }, () => 122),
          cells,
          styles: {},
        };
      });
      if (importedSheets.length > 0) {
        setWbTitle(file.name.replace(/\.(xlsx|xls|csv)$/i, ''));
        setSheets(importedSheets);
        setEditingId(null);
        setActiveSheetIdx(0);
        setSelectedCell('A1');
        setDirty(true);
        setMode('editor');
      }
    } finally {
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const startResizeCol = (colIdx: number, startX: number) => {
    const startW = activeSheet.colWidths[colIdx] || 118;
    const onMove = (ev: MouseEvent) => {
      const nextW = Math.max(68, Math.min(420, startW + (ev.clientX - startX)));
      setSheets((prev) =>
        prev.map((s, idx) =>
          idx === activeSheetIdx
            ? {
                ...s,
                colWidths: s.colWidths.map((w, ci) => (ci === colIdx ? nextW : w)),
              }
            : s
        )
      );
      setDirty(true);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const columnStats = useMemo(() => {
    const parsed = parseCellKey(selectedCell);
    if (!parsed) return null;
    const nums: number[] = [];
    for (let r = 0; r < activeSheet.rows; r += 1) {
      const k = cellKey(parsed.col, r);
      const v = evaluateCell(k, activeSheet.cells);
      const n = toNumeric(v);
      if (n !== null) nums.push(n);
    }
    if (nums.length === 0) return null;
    const sum = nums.reduce((a, b) => a + b, 0);
    return {
      col: colIndexToLetter(parsed.col),
      count: nums.length,
      sum: formatNum(sum),
      avg: formatNum(sum / nums.length),
      min: formatNum(Math.min(...nums)),
      max: formatNum(Math.max(...nums)),
    };
  }, [activeSheet, selectedCell]);

  const handleKeyDown = (e: React.KeyboardEvent, col: number, row: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setEditingCell(null);
      setSelectedCell(cellKey(col, Math.min(activeSheet.rows - 1, row + 1)));
    } else if (e.key === 'Tab') {
      e.preventDefault();
      setEditingCell(null);
      setSelectedCell(cellKey(Math.min(activeSheet.cols - 1, col + 1), row));
    } else if (e.key === 'Escape') {
      setEditingCell(null);
    }
  };

  const cardBg = darkMode
    ? 'bg-slate-900 border-slate-700 text-slate-100'
    : 'bg-white border-emerald-200 text-slate-900';

  if (mode === 'list') {
    return (
      <div className="space-y-4">
        <input
          ref={importInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleImportFile}
          className="hidden"
        />
        <div className="rounded-3xl border border-emerald-200 bg-gradient-to-r from-[#ECFDF5] to-[#F0FDFA] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Notebook Excel Sheets (Saved in Bunny)
              </h3>
              <p className="text-xs text-slate-600">
                Real formulas (`=SUM`, `=AVG`), resizable columns, multi-sheet tabs &amp; free `.xlsx` download.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white hover:bg-slate-50 border border-emerald-300 text-emerald-900 text-xs font-extrabold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Excel</span>
            </button>
            <button
              type="button"
              onClick={openNewWorkbook}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Excel Sheet</span>
            </button>
          </div>
        </div>

        {workbooks.length === 0 ? (
          <div className={`rounded-3xl border border-dashed p-8 text-center space-y-2 ${cardBg}`}>
            <FileSpreadsheet className="w-9 h-9 text-emerald-600 mx-auto" />
            <p className="text-sm font-bold">No Excel sheets created yet</p>
            <p className="text-xs text-slate-500">
              Tap <strong>New Excel Sheet</strong> to create a spreadsheet or <strong>Import Excel</strong> to upload `.xlsx` / `.csv`.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {workbooks.map((wb, i) => {
              const wbSheets = parseSheetArray(wb);
              const first = wbSheets[0];
              const palettes = [
                'bg-[#ECFDF5] border-[#A7F3D0]',
                'bg-[#F0F9FF] border-[#BAE6FD]',
                'bg-[#FFFBEB] border-[#FDE68A]',
                'bg-[#FAF5FF] border-[#E9D5FF]',
              ];
              return (
                <div
                  key={wb.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 shadow-2xs ${palettes[i % palettes.length]}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                        📊 {wb.title}
                      </h4>
                      <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                        {wbSheets.length} sheet{wbSheets.length > 1 ? 's' : ''} • {first.rows} rows × {first.cols} cols
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(wb.id)}
                      className="!p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-white cursor-pointer"
                      title="Delete Sheet"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openExistingWorkbook(wb)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Open Sheet</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadXlsx(wb.title, wbSheets)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-700" />
                      <span>.xlsx</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <input
        ref={importInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleImportFile}
        className="hidden"
      />

      {/* Top Workbook Action Bar */}
      <div className="rounded-2xl border border-emerald-200 bg-[#ECFDF5] p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setMode('list')}
            className="!p-2 rounded-xl bg-white border border-emerald-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            title="Back to Sheets"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={wbTitle}
            onChange={(e) => {
              setWbTitle(e.target.value);
              setDirty(true);
            }}
            className="min-w-0 flex-1 max-w-xs px-3 py-1.5 rounded-xl border border-emerald-300 bg-white text-xs sm:text-sm font-extrabold text-slate-900"
            placeholder="Workbook name..."
          />
          {dirty && (
            <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
              Unsaved
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1 !px-3 !py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => downloadXlsx(wbTitle, sheets)}
            className="inline-flex items-center gap-1 !px-2.5 !py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-xs font-extrabold cursor-pointer hover:bg-emerald-50"
            title="Download Free Excel (.xlsx)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-1 !px-2.5 !py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer hover:bg-slate-50"
          >
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="!p-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 cursor-pointer hover:bg-slate-50"
            title="Print / Save PDF"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Excel Formatting & Row/Col Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white px-2.5 py-2 flex flex-wrap items-center gap-1.5 text-xs relative">
        <button
          type="button"
          onClick={handleUndo}
          disabled={undoStack.length === 0}
          className="!p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          title="Undo"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleRedo}
          disabled={redoStack.length === 0}
          className="!p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          title="Redo"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <span className="h-5 w-px bg-slate-200 mx-0.5" />

        <button
          type="button"
          onClick={() => toggleStyle({ bold: !selectedCellStyle.bold })}
          className={`!p-1.5 rounded-lg border cursor-pointer ${
            selectedCellStyle.bold
              ? 'bg-emerald-700 text-white border-emerald-700'
              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
          title="Bold"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => toggleStyle({ italic: !selectedCellStyle.italic })}
          className={`!p-1.5 rounded-lg border cursor-pointer ${
            selectedCellStyle.italic
              ? 'bg-emerald-700 text-white border-emerald-700'
              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
          title="Italic"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        {(['left', 'center', 'right'] as const).map((al) => {
          const Icon = al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignRight;
          const active = (selectedCellStyle.align || 'left') === al;
          return (
            <button
              key={al}
              type="button"
              onClick={() => toggleStyle({ align: al })}
              className={`!p-1.5 rounded-lg border cursor-pointer ${
                active
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              title={`Align ${al}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          );
        })}

        <span className="h-5 w-px bg-slate-200 mx-0.5" />

        {/* Fill Color */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowFillPicker((v) => !v);
              setShowTextPicker(false);
            }}
            className="inline-flex items-center gap-1 !px-2 !py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold cursor-pointer"
            title="Cell Fill Color"
          >
            <span
              className="w-3 h-3 rounded border border-slate-300"
              style={{ backgroundColor: selectedCellStyle.bg || '#ffffff' }}
            />
            <span>Fill</span>
          </button>
          {showFillPicker && (
            <div className="absolute left-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl p-2 shadow-lg flex gap-1.5">
              {FILL_SWATCHES.map((sw) => (
                <button
                  key={sw.label}
                  type="button"
                  onClick={() => {
                    toggleStyle({ bg: sw.value });
                    setShowFillPicker(false);
                  }}
                  className="w-6 h-6 rounded-md border border-slate-300 cursor-pointer"
                  style={{ backgroundColor: sw.value || '#ffffff' }}
                  title={sw.label}
                />
              ))}
            </div>
          )}
        </div>

        {/* Text Color */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowTextPicker((v) => !v);
              setShowFillPicker(false);
            }}
            className="inline-flex items-center gap-1 !px-2 !py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold cursor-pointer"
            title="Text Color"
          >
            <span
              className="font-black text-xs"
              style={{ color: selectedCellStyle.color || '#0f172a' }}
            >
              A
            </span>
          </button>
          {showTextPicker && (
            <div className="absolute left-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl p-2 shadow-lg flex gap-1.5">
              {TEXT_SWATCHES.map((sw) => (
                <button
                  key={sw.label}
                  type="button"
                  onClick={() => {
                    toggleStyle({ color: sw.value });
                    setShowTextPicker(false);
                  }}
                  className="w-6 h-6 rounded-md border border-slate-300 cursor-pointer"
                  style={{ backgroundColor: sw.value }}
                  title={sw.label}
                />
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleInsertSum}
          className="inline-flex items-center gap-1 !px-2.5 !py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 text-[11px] font-extrabold cursor-pointer hover:bg-emerald-100"
          title="Auto SUM column formula"
        >
          <Sigma className="w-3.5 h-3.5" />
          <span>SUM</span>
        </button>

        <span className="h-5 w-px bg-slate-200 mx-0.5" />

        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1 !px-2 !py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold cursor-pointer hover:bg-slate-100"
        >
          <Rows className="w-3.5 h-3.5 text-teal-700" /> +Row
        </button>
        <button
          type="button"
          onClick={removeLastRow}
          className="!px-2 !py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-rose-700 cursor-pointer hover:bg-rose-50"
          title="Remove last row"
        >
          -Row
        </button>
        <button
          type="button"
          onClick={addCol}
          className="inline-flex items-center gap-1 !px-2 !py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold cursor-pointer hover:bg-slate-100"
        >
          <Columns className="w-3.5 h-3.5 text-sky-700" /> +Col
        </button>
        <button
          type="button"
          onClick={removeLastCol}
          className="!px-2 !py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-rose-700 cursor-pointer hover:bg-rose-50"
          title="Remove last column"
        >
          -Col
        </button>
      </div>

      {/* Formula Bar */}
      <div className="rounded-xl border border-slate-300 bg-white flex items-center overflow-hidden text-xs">
        <div className="px-3 py-2 bg-slate-100 border-r border-slate-300 font-black text-slate-800 w-14 text-center shrink-0">
          {selectedCell}
        </div>
        <div className="px-2.5 py-2 text-emerald-700 font-serif italic font-black border-r border-slate-200 shrink-0">
          fx
        </div>
        <input
          type="text"
          value={selectedCellRaw}
          onChange={(e) => setCellValue(selectedCell, e.target.value)}
          placeholder="Type value or formula (e.g. =SUM(A1:A5), =AVG(B1:B4), =A1+B1)"
          className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 focus:outline-none"
        />
      </div>

      {/* Resizable Excel Grid */}
      <div className="rounded-2xl border border-slate-300 bg-white overflow-auto max-h-[60vh] shadow-xs">
        <table className="border-collapse table-fixed text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100">
            <tr>
              <th className="w-10 min-w-[40px] border-b border-r border-slate-300 bg-slate-200 text-slate-500 font-bold text-[10px]" />
              {Array.from({ length: activeSheet.cols }, (_, c) => {
                const w = activeSheet.colWidths[c] || 118;
                const letter = colIndexToLetter(c);
                return (
                  <th
                    key={letter}
                    style={{ width: w, minWidth: w }}
                    className="relative border-b border-r border-slate-300 bg-slate-100 py-1.5 text-center font-extrabold text-slate-700 select-none"
                  >
                    {letter}
                    <span
                      onMouseDown={(e) => {
                        e.preventDefault();
                        startResizeCol(c, e.clientX);
                      }}
                      title="Drag to resize column"
                      className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-emerald-500/60"
                    />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: activeSheet.rows }, (_, r) => (
              <tr key={r}>
                <td className="border-b border-r border-slate-300 bg-slate-100 text-center text-[10px] font-bold text-slate-500 select-none sticky left-0">
                  {r + 1}
                </td>
                {Array.from({ length: activeSheet.cols }, (_, c) => {
                  const k = cellKey(c, r);
                  const isSel = selectedCell === k;
                  const isEd = editingCell === k;
                  const raw = activeSheet.cells[k] ?? '';
                  const display = evaluateCell(k, activeSheet.cells);
                  const st = activeSheet.styles[k] || {};
                  const w = activeSheet.colWidths[c] || 118;

                  return (
                    <td
                      key={k}
                      style={{
                        width: w,
                        minWidth: w,
                        backgroundColor: st.bg || (isSel ? '#ecfdf5' : '#ffffff'),
                        color: st.color || '#0f172a',
                      }}
                      onClick={() => setSelectedCell(k)}
                      onDoubleClick={() => {
                        setSelectedCell(k);
                        setEditingCell(k);
                      }}
                      className={`border-b border-r border-slate-200 p-0 h-8 align-middle ${
                        isSel ? 'outline outline-2 outline-emerald-600 -outline-offset-1 z-[1]' : ''
                      }`}
                    >
                      {isEd ? (
                        <input
                          type="text"
                          autoFocus
                          value={raw}
                          onChange={(e) => setCellValue(k, e.target.value)}
                          onBlur={() => setEditingCell(null)}
                          onKeyDown={(e) => handleKeyDown(e, c, r)}
                          className="w-full h-8 px-2 text-xs bg-white focus:outline-none"
                        />
                      ) : (
                        <div
                          onKeyDown={(e) => handleKeyDown(e, c, r)}
                          tabIndex={0}
                          className={`px-2 h-8 leading-8 truncate text-xs cursor-cell ${
                            st.bold ? 'font-extrabold' : 'font-normal'
                          } ${st.italic ? 'italic' : ''} ${
                            st.align === 'center'
                              ? 'text-center'
                              : st.align === 'right'
                              ? 'text-right'
                              : 'text-left'
                          }`}
                        >
                          {display}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bottom Sheet Tabs + Live Column Stats */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {sheets.map((sh, idx) => (
            <button
              key={sh.id}
              type="button"
              onClick={() => {
                setActiveSheetIdx(idx);
                setSelectedCell('A1');
                setEditingCell(null);
              }}
              className={`px-3 py-1.5 rounded-t-xl border text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                idx === activeSheetIdx
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {sh.name}
            </button>
          ))}
          <button
            type="button"
            onClick={addTabSheet}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-t-xl border border-dashed border-emerald-400 bg-emerald-50 text-emerald-800 text-xs font-bold cursor-pointer hover:bg-emerald-100"
            title="Add new sheet tab"
          >
            <Plus className="w-3 h-3" /> Sheet
          </button>
        </div>

        {columnStats && (
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-bold text-slate-700 bg-slate-100 px-3 py-1 rounded-xl border border-slate-200">
            <span>Col {columnStats.col}:</span>
            <span>Count <strong>{columnStats.count}</strong></span>
            <span>Sum <strong className="text-emerald-700">{columnStats.sum}</strong></span>
            <span>Avg <strong>{columnStats.avg}</strong></span>
            <span>Min <strong>{columnStats.min}</strong></span>
            <span>Max <strong>{columnStats.max}</strong></span>
          </div>
        )}
      </div>
    </div>
  );
}
