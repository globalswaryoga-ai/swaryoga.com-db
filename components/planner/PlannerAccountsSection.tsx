'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpDown,
  Bell,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  FolderPlus,
  Home,
  Landmark,
  Loader2,
  PieChart,
  Plus,
  Repeat,
  Scale,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  filterTransactionsByDateRange,
  getReportPeriodRange,
  type ReportPeriodKey,
} from '@/lib/accountingReportPeriod';
import { usePlannerLang } from './plannerTranslations';
import type {
  AccBankType,
  AccCategoryKind,
  AccHoldingDirection,
  AccHoldingType,
  AccPaymentMode,
  AccTxnRepeatType,
  AccTxnType,
  PlannerAccBank,
  PlannerAccCategory,
  PlannerAccHolding,
  PlannerAccTransaction,
} from '@/lib/bunnyPlannerAccountingRepo';

interface Props {
  token: string;
  openMastersKey?: number;
  openExpenseKey?: number;
  expensePrefillDate?: string;
  onShowToast?: (msg: string) => void;
  onCreateEmiReminder?: (payload: {
    title: string;
    dueDate: string;
    amount: number;
  }) => Promise<void>;
}

type AccSubTab = 'overview' | 'transactions' | 'masters' | 'holdings' | 'reports';

const CURRENCY_OPTIONS = [
  { code: 'INR', symbol: '₹', label: '₹ INR' },
  { code: 'NPR', symbol: 'रु ', label: 'रु NPR (Nepali)' },
  { code: 'USD', symbol: '$', label: '$ USD' },
  { code: 'EUR', symbol: '€', label: '€ EUR' },
  { code: 'GBP', symbol: '£', label: '£ GBP' },
  { code: 'AED', symbol: 'AED ', label: 'AED' },
];

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function getThisMonthStr(): string {
  return getTodayStr().slice(0, 7);
}

function parseYmd(dateStr: string): Date | null {
  const [y, m, d] = String(dateStr || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function addDaysYmd(dateStr: string, days: number): string {
  const dt = parseYmd(dateStr);
  if (!dt) return dateStr;
  dt.setDate(dt.getDate() + days);
  return toYmd(dt);
}

function diffDaysYmd(fromStr: string, toStr: string): number {
  const a = parseYmd(fromStr);
  const b = parseYmd(toStr);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
}

function advanceRepeatDate(
  startDateStr: string,
  stepIndex: number,
  repeatType: AccTxnRepeatType,
  customDays: number
): string {
  const base = parseYmd(startDateStr);
  if (!base || stepIndex <= 0) return startDateStr;

  if (repeatType === 'daily') {
    return toYmd(new Date(base.getFullYear(), base.getMonth(), base.getDate() + stepIndex));
  }
  if (repeatType === 'weekly') {
    return toYmd(new Date(base.getFullYear(), base.getMonth(), base.getDate() + stepIndex * 7));
  }
  if (repeatType === 'custom') {
    const step = Math.max(1, Number(customDays) || 1);
    return toYmd(new Date(base.getFullYear(), base.getMonth(), base.getDate() + stepIndex * step));
  }
  if (repeatType === 'monthly') {
    const targetMonthIndex = base.getMonth() + stepIndex;
    const targetYear = base.getFullYear() + Math.floor(targetMonthIndex / 12);
    const normMonth = ((targetMonthIndex % 12) + 12) % 12;
    const lastDay = new Date(targetYear, normMonth + 1, 0).getDate();
    return toYmd(new Date(targetYear, normMonth, Math.min(base.getDate(), lastDay)));
  }
  if (repeatType === 'yearly') {
    const targetYear = base.getFullYear() + stepIndex;
    const targetMonth = base.getMonth();
    const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
    return toYmd(new Date(targetYear, targetMonth, Math.min(base.getDate(), lastDay)));
  }
  return startDateStr;
}

const REPEAT_OPTIONS: Array<{ value: AccTxnRepeatType; label: string }> = [
  { value: 'once', label: 'Once (No Repeat)' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'custom', label: 'Custom Days' },
];

export default function PlannerAccountsSection({
  token,
  openMastersKey = 0,
  openExpenseKey = 0,
  expensePrefillDate,
  onShowToast,
  onCreateEmiReminder,
}: Props) {
  const { t } = usePlannerLang();
  const [subTab, setSubTab] = useState<AccSubTab>('overview');
  const [reportFocus, setReportFocus] = useState<'all' | 'pl' | 'bs'>('all');

  useEffect(() => {
    if (openMastersKey > 0) {
      setSubTab('masters');
    }
  }, [openMastersKey]);

  useEffect(() => {
    if (openExpenseKey > 0) {
      setSubTab('transactions');
      setEditingTxnId(null);
      setTxnType('expense');
      setTxnAmount('');
      setTxnDate(expensePrefillDate || getTodayStr());
      setTxnRepeatType('once');
      setTxnRepeatIntervalDays('7');
      setTxnRepeatEndDate('');
      setTxnPaidDates([]);
      setAddingInlineCat(false);
      setTxnModalOpen(true);
    }
  }, [openExpenseKey, expensePrefillDate]);
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [banks, setBanks] = useState<PlannerAccBank[]>([]);
  const [categories, setCategories] = useState<PlannerAccCategory[]>([]);
  const [transactions, setTransactions] = useState<PlannerAccTransaction[]>([]);
  const [holdings, setHoldings] = useState<PlannerAccHolding[]>([]);

  useEffect(() => {
    const savedCur = localStorage.getItem('lp_acc_currency');
    if (savedCur) setCurrencySymbol(savedCur);
  }, []);

  const fmt = useCallback(
    (n: number) => {
      const abs = Math.abs(Number(n || 0)).toLocaleString('en-IN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      });
      return `${n < 0 ? '-' : ''}${currencySymbol}${abs}`;
    },
    [currencySymbol]
  );

  const authHeaders = useCallback(
    (): Record<string, string> => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  const applySnapshot = (data: any) => {
    if (Array.isArray(data.banks)) setBanks(data.banks);
    if (Array.isArray(data.categories)) setCategories(data.categories);
    if (Array.isArray(data.transactions)) setTransactions(data.transactions);
    if (Array.isArray(data.holdings)) setHoldings(data.holdings);
  };

  const fetchSnapshot = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/planner/accounting', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (res.ok && json.success) {
        applySnapshot(json);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchSnapshot();
  }, [fetchSnapshot]);

  const saveEntity = async (payload: Record<string, any>, toastMsg?: string): Promise<boolean> => {
    setBusy(true);
    try {
      const res = await fetch('/api/planner/accounting', {
        method: payload.id ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        onShowToast?.(json?.error || 'Could not save entry');
        return false;
      }
      applySnapshot(json);
      if (toastMsg) onShowToast?.(toastMsg);
      return true;
    } finally {
      setBusy(false);
    }
  };

  const deleteEntity = async (
    entity: 'bank' | 'category' | 'transaction' | 'holding',
    id: string,
    label: string
  ) => {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/planner/accounting?entity=${encodeURIComponent(entity)}&id=${encodeURIComponent(id)}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        applySnapshot(json);
        onShowToast?.(`${label} deleted`);
      }
    } finally {
      setBusy(false);
    }
  };

  // ── TRANSACTION FORM STATE ──
  const [txnModalOpen, setTxnModalOpen] = useState(false);
  const [editingTxnId, setEditingTxnId] = useState<string | null>(null);
  const [txnType, setTxnType] = useState<AccTxnType>('expense');
  const [txnAmount, setTxnAmount] = useState('');
  const [txnDate, setTxnDate] = useState(getTodayStr());
  const [txnCategoryId, setTxnCategoryId] = useState('');
  const [txnCustomCategoryName, setTxnCustomCategoryName] = useState('');
  const [addingInlineCat, setAddingInlineCat] = useState(false);
  const [txnBankId, setTxnBankId] = useState('');
  const [txnToBankId, setTxnToBankId] = useState('');
  const [addingInlineBank, setAddingInlineBank] = useState(false);
  const [txnNewBankName, setTxnNewBankName] = useState('');
  const [txnNewBankType, setTxnNewBankType] = useState<AccBankType>('bank');
  const [txnNewBankOpening, setTxnNewBankOpening] = useState('0');
  const [txnLoanId, setTxnLoanId] = useState('');
  const [txnMode, setTxnMode] = useState<AccPaymentMode>('bank');
  const [txnParty, setTxnParty] = useState('');
  const [txnDesc, setTxnDesc] = useState('');
  const [txnRepeatType, setTxnRepeatType] = useState<AccTxnRepeatType>('once');
  const [txnRepeatIntervalDays, setTxnRepeatIntervalDays] = useState('7');
  const [txnRepeatEndDate, setTxnRepeatEndDate] = useState('');
  const [txnPaidDates, setTxnPaidDates] = useState<string[]>([]);
  const [remindersOpen, setRemindersOpen] = useState(false);

  // Filters
  const [txnFilterMonth, setTxnFilterMonth] = useState<string>(getThisMonthStr());
  const [txnFilterType, setTxnFilterType] = useState<'all' | AccTxnType>('all');
  const [txnFilterBankId, setTxnFilterBankId] = useState<string>('all');
  const [txnViewMode, setTxnViewMode] = useState<'tally' | 'cards'>('tally');

  const openTxnModal = (type: AccTxnType, existing?: PlannerAccTransaction) => {
    if (existing) {
      setEditingTxnId(existing.id);
      setTxnType(existing.txnType);
      setTxnAmount(String(existing.amount));
      setTxnDate(existing.date);
      setTxnCategoryId(existing.categoryId);
      setTxnCustomCategoryName('');
      setTxnBankId(existing.bankId || banks[0]?.id || '');
      setTxnToBankId(existing.toBankId || banks[1]?.id || '');
      setTxnMode(existing.paymentMode || 'bank');
      setTxnParty(existing.partyName || '');
      setTxnDesc(existing.description || '');
      setTxnRepeatType((existing.repeatType || 'once') as AccTxnRepeatType);
      setTxnRepeatIntervalDays(String(existing.repeatIntervalDays || 7));
      setTxnRepeatEndDate(existing.repeatEndDate || '');
      setTxnPaidDates(Array.isArray(existing.paidDates) ? existing.paidDates : []);
    } else {
      setEditingTxnId(null);
      setTxnType(type);
      setTxnAmount('');
      setTxnDate(getTodayStr());
      const matchingCat = categories.find((c) => c.kind === (type === 'income' ? 'income' : 'expense'));
      setTxnCategoryId(matchingCat?.id || '');
      setTxnCustomCategoryName('');
      setTxnBankId(banks[0]?.id || '');
      setTxnToBankId(banks[1]?.id || banks[0]?.id || '');
      setTxnMode(banks[0]?.accountType === 'cash' ? 'cash' : 'bank');
      setTxnParty('');
      setTxnDesc('');
      setTxnRepeatType('once');
      setTxnRepeatIntervalDays('7');
      setTxnRepeatEndDate('');
      setTxnPaidDates([]);
    }
    setAddingInlineCat(false);
    setAddingInlineBank(false);
    setTxnNewBankName('');
    setTxnNewBankType('bank');
    setTxnNewBankOpening('0');
    setTxnLoanId('');
    setTxnModalOpen(true);
  };

  const activeLiabilityLoans = useMemo(
    () =>
      holdings.filter(
        (h) => h.holdingType === 'loan' && h.direction === 'liability' && h.status === 'active'
      ),
    [holdings]
  );

  const selectedTxnCategoryName = useMemo(() => {
    if (addingInlineCat) return txnCustomCategoryName.trim().toLowerCase();
    return (categories.find((c) => c.id === txnCategoryId)?.name || '').toLowerCase();
  }, [addingInlineCat, txnCustomCategoryName, categories, txnCategoryId]);

  const isEmiCategorySelected =
    txnType === 'expense' &&
    (selectedTxnCategoryName.includes('emi') ||
      selectedTxnCategoryName.includes('loan') ||
      Boolean(txnLoanId));

  const handleSelectLoanForPayment = (loanId: string) => {
    setTxnLoanId(loanId);
    const loan = activeLiabilityLoans.find((l) => l.id === loanId);
    if (!loan) return;
    const suggestedAmt = Number(loan.emiAmount || loan.currentValue || loan.amount || 0);
    if (suggestedAmt > 0) setTxnAmount(String(suggestedAmt));
    if (loan.bankId && banks.some((b) => b.id === loan.bankId)) {
      setTxnBankId(loan.bankId);
      const bk = banks.find((b) => b.id === loan.bankId);
      if (bk) {
        setTxnMode(bk.accountType === 'cash' ? 'cash' : bk.accountType === 'upi' ? 'upi' : 'bank');
      }
    }
    setTxnParty(loan.name);
    setTxnDesc(`EMI Payment: ${loan.name}`);
  };

  const openPayLoanModal = (loan: PlannerAccHolding) => {
    setEditingTxnId(null);
    setTxnType('expense');
    const emiCat = categories.find(
      (c) =>
        c.kind === 'expense' &&
        (c.name.toLowerCase().includes('emi') || c.name.toLowerCase().includes('loan'))
    );
    setTxnCategoryId(emiCat?.id || categories.find((c) => c.kind === 'expense')?.id || '');
    setTxnCustomCategoryName('');
    setAddingInlineCat(false);
    setAddingInlineBank(false);
    setTxnNewBankName('');
    setTxnDate(getTodayStr());
    setTxnLoanId(loan.id);
    const suggestedAmt = Number(loan.emiAmount || loan.currentValue || loan.amount || 0);
    setTxnAmount(suggestedAmt > 0 ? String(suggestedAmt) : '');
    const preferredBank =
      (loan.bankId && banks.find((b) => b.id === loan.bankId)) || banks[0];
    setTxnBankId(preferredBank?.id || '');
    setTxnMode(
      preferredBank?.accountType === 'cash'
        ? 'cash'
        : preferredBank?.accountType === 'upi'
        ? 'upi'
        : 'bank'
    );
    setTxnParty(loan.name);
    setTxnDesc(`EMI Payment: ${loan.name}`);
    setTxnRepeatType('once');
    setTxnRepeatEndDate('');
    setTxnPaidDates([]);
    setTxnModalOpen(true);
  };

  const handleSaveTxn = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txnAmount);
    if (!(amt > 0)) return;

    let finalCatId = txnCategoryId;
    let finalCatName =
      categories.find((c) => c.id === txnCategoryId)?.name ||
      (txnType === 'transfer' ? 'Self Transfer' : 'General');

    // Allow creating a new custom category on the fly inside the transaction modal
    if (addingInlineCat && txnCustomCategoryName.trim() && txnType !== 'transfer') {
      const catKind: AccCategoryKind = txnType === 'income' ? 'income' : 'expense';
      const createdOk = await saveEntity({
        entity: 'category',
        kind: catKind,
        name: txnCustomCategoryName.trim(),
        icon: catKind === 'income' ? '💰' : '🧾',
        color: catKind === 'income' ? '#059669' : '#d97706',
      });
      if (createdOk) {
        finalCatName = txnCustomCategoryName.trim();
        finalCatId = '';
      }
    }

    // Allow creating a new Bank / Cash / Wallet / UPI account right inside the transaction modal
    let resolvedBankId = txnBankId;
    let resolvedBankName = banks.find((b) => b.id === txnBankId)?.bankName || '';
    if (addingInlineBank && txnNewBankName.trim()) {
      const newBankName = txnNewBankName.trim();
      const createdBankOk = await saveEntity({
        entity: 'bank',
        bankName: newBankName,
        accountLabel: '',
        accountNumber: '',
        accountType: txnNewBankType,
        openingBalance: Number(txnNewBankOpening || 0),
      });
      if (createdBankOk) {
        resolvedBankName = newBankName;
        resolvedBankId = '';
      }
    }

    const fromBank = resolvedBankId ? banks.find((b) => b.id === resolvedBankId) : undefined;
    const toBank = banks.find((b) => b.id === txnToBankId);
    const linkedLoan =
      txnType === 'expense' && txnLoanId
        ? holdings.find((h) => h.id === txnLoanId)
        : undefined;

    const ok = await saveEntity(
      {
        entity: 'transaction',
        id: editingTxnId || undefined,
        txnType,
        amount: amt,
        date: txnDate,
        categoryId: finalCatId,
        categoryName: finalCatName,
        bankId: fromBank?.id || '',
        bankName: fromBank?.bankName || resolvedBankName,
        toBankId: txnType === 'transfer' ? toBank?.id || '' : '',
        toBankName: txnType === 'transfer' ? toBank?.bankName || '' : '',
        paymentMode: txnMode,
        partyName: txnParty.trim() || linkedLoan?.name || '',
        description: txnDesc.trim() || (linkedLoan ? `EMI Payment: ${linkedLoan.name}` : ''),
        repeatType: txnType === 'expense' ? txnRepeatType : 'once',
        repeatIntervalDays: txnRepeatType === 'custom' ? Math.max(1, Number(txnRepeatIntervalDays || 1)) : 1,
        repeatEndDate: txnType === 'expense' && txnRepeatType !== 'once' ? txnRepeatEndDate.trim() : '',
        paidDates: txnPaidDates,
      },
      editingTxnId ? 'Entry updated' : 'Entry saved'
    );

    if (ok && linkedLoan && !editingTxnId) {
      const nextPaid = Number(linkedLoan.paidAmount || 0) + amt;
      const baseBal = Number(linkedLoan.currentValue || linkedLoan.amount || 0);
      const nextBal = Math.max(0, Math.round((baseBal - amt) * 100) / 100);
      let nextDue = linkedLoan.dueDate || '';
      if (nextBal > 0 && nextDue) {
        const dt = new Date(`${nextDue}T12:00:00`);
        if (!Number.isNaN(dt.getTime())) {
          dt.setMonth(dt.getMonth() + 1);
          nextDue = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
            dt.getDate()
          ).padStart(2, '0')}`;
        }
      }
      await saveEntity(
        {
          entity: 'holding',
          id: linkedLoan.id,
          holdingType: 'loan',
          direction: linkedLoan.direction,
          name: linkedLoan.name,
          categoryName: linkedLoan.categoryName,
          amount: linkedLoan.amount,
          currentValue: nextBal,
          interestRate: linkedLoan.interestRate,
          emiAmount: linkedLoan.emiAmount,
          paidAmount: nextPaid,
          startDate: linkedLoan.startDate,
          dueDate: nextDue,
          bankId: linkedLoan.bankId,
          bankName: linkedLoan.bankName,
          status: nextBal <= 0 ? 'completed' : 'active',
          notes: linkedLoan.notes,
        },
        `EMI recorded • ${linkedLoan.name} balance updated to ${fmt(nextBal)}`
      );
    }

    if (ok) {
      setTxnModalOpen(false);
      setTxnLoanId('');
      setAddingInlineBank(false);
      setTxnNewBankName('');
    }
  };

  // ── BANK & CATEGORY FORMS STATE (Button-Triggered Popups) ──
  const [bankFormOpen, setBankFormOpen] = useState(false);
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [bName, setBName] = useState('');
  const [bLabel, setBLabel] = useState('');
  const [bNumber, setBNumber] = useState('');
  const [bType, setBType] = useState<AccBankType>('bank');
  const [bOpening, setBOpening] = useState('0');

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [cKind, setCKind] = useState<AccCategoryKind>('expense');
  const [cName, setCName] = useState('');
  const [cIcon, setCIcon] = useState('📌');

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bName.trim()) return;
    const ok = await saveEntity(
      {
        entity: 'bank',
        id: editingBankId || undefined,
        bankName: bName.trim(),
        accountLabel: bLabel.trim(),
        accountNumber: bNumber.trim(),
        accountType: bType,
        openingBalance: Number(bOpening || 0),
      },
      editingBankId ? 'Bank updated' : 'Bank / Wallet added'
    );
    if (ok) {
      setEditingBankId(null);
      setBName('');
      setBLabel('');
      setBNumber('');
      setBType('bank');
      setBOpening('0');
      setBankFormOpen(false);
    }
  };

  const startEditCategory = (cat: PlannerAccCategory) => {
    setEditingCatId(cat.id);
    setCKind(cat.kind);
    setCName(cat.name);
    setCIcon(cat.icon || '📌');
    setCatFormOpen(true);
  };

  const cancelEditCategory = () => {
    setEditingCatId(null);
    setCName('');
    setCIcon('📌');
    setCatFormOpen(false);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    const ok = await saveEntity(
      {
        entity: 'category',
        id: editingCatId || undefined,
        kind: cKind,
        name: cName.trim(),
        icon: cIcon.trim() || '📌',
      },
      editingCatId ? `Category "${cName.trim()}" updated` : `Category "${cName.trim()}" added`
    );
    if (ok) {
      setEditingCatId(null);
      setCName('');
      setCIcon('📌');
      setCatFormOpen(false);
    }
  };

  // ── HOLDINGS (INVESTMENT, LOAN, ASSET) STATE ──
  const [holdingFilter, setHoldingFilter] = useState<'all' | AccHoldingType>('all');
  const [holdingModalOpen, setHoldingModalOpen] = useState(false);
  const [editingHoldingId, setEditingHoldingId] = useState<string | null>(null);
  const [hType, setHType] = useState<AccHoldingType>('investment');
  const [hDirection, setHDirection] = useState<AccHoldingDirection>('asset');
  const [hName, setHName] = useState('');
  const [hCategoryName, setHCategoryName] = useState('');
  const [hCustomCat, setHCustomCat] = useState('');
  const [hAddingCat, setHAddingCat] = useState(false);
  const [hAmount, setHAmount] = useState('');
  const [hCurrentVal, setHCurrentVal] = useState('');
  const [hInterest, setHInterest] = useState('0');
  const [hEmi, setHEmi] = useState('0');
  const [hPaid, setHPaid] = useState('0');
  const [hStartDate, setHStartDate] = useState(getTodayStr());
  const [hDueDate, setHDueDate] = useState('');
  const [hBankId, setHBankId] = useState('');
  const [hStatus, setHStatus] = useState<'active' | 'completed'>('active');
  const [hNotes, setHNotes] = useState('');

  const openHoldingModal = (type: AccHoldingType, existing?: PlannerAccHolding) => {
    if (existing) {
      setEditingHoldingId(existing.id);
      setHType(existing.holdingType);
      setHDirection(existing.direction);
      setHName(existing.name);
      setHCategoryName(existing.categoryName || '');
      setHAmount(String(existing.amount));
      setHCurrentVal(String(existing.currentValue));
      setHInterest(String(existing.interestRate || 0));
      setHEmi(String(existing.emiAmount || 0));
      setHPaid(String(existing.paidAmount || 0));
      setHStartDate(existing.startDate || getTodayStr());
      setHDueDate(existing.dueDate || '');
      setHBankId(existing.bankId || banks[0]?.id || '');
      setHStatus(existing.status);
      setHNotes(existing.notes || '');
    } else {
      setEditingHoldingId(null);
      setHType(type);
      setHDirection(type === 'loan' ? 'liability' : 'asset');
      setHName('');
      const firstCat = categories.find((c) => c.kind === type);
      setHCategoryName(firstCat?.name || '');
      setHAmount('');
      setHCurrentVal('');
      setHInterest('0');
      setHEmi('0');
      setHPaid('0');
      setHStartDate(getTodayStr());
      setHDueDate('');
      setHBankId(banks[0]?.id || '');
      setHStatus('active');
      setHNotes('');
    }
    setHAddingCat(false);
    setHCustomCat('');
    setHoldingModalOpen(true);
  };

  const handleSaveHolding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hName.trim()) return;
    let finalCat = hCategoryName;
    if (hAddingCat && hCustomCat.trim()) {
      await saveEntity({
        entity: 'category',
        kind: hType,
        name: hCustomCat.trim(),
        icon: hType === 'investment' ? '📈' : hType === 'loan' ? '💳' : '🏠',
      });
      finalCat = hCustomCat.trim();
    }
    const amt = Number(hAmount || 0);
    const curVal =
      hCurrentVal.trim() !== ''
        ? Number(hCurrentVal)
        : hType === 'loan'
        ? Math.max(0, amt - Number(hPaid || 0))
        : amt;
    const bank = banks.find((b) => b.id === hBankId);

    const ok = await saveEntity(
      {
        entity: 'holding',
        id: editingHoldingId || undefined,
        holdingType: hType,
        direction: hType === 'loan' ? hDirection : 'asset',
        name: hName.trim(),
        categoryName: finalCat,
        amount: amt,
        currentValue: curVal,
        interestRate: Number(hInterest || 0),
        emiAmount: Number(hEmi || 0),
        paidAmount: Number(hPaid || 0),
        startDate: hStartDate,
        dueDate: hDueDate,
        bankId: bank?.id || '',
        bankName: bank?.bankName || '',
        status: hStatus,
        notes: hNotes.trim(),
      },
      editingHoldingId ? 'Updated' : 'Saved'
    );
    if (ok) setHoldingModalOpen(false);
  };

  // ── REPORTS STATE (MONTHLY P&L & BALANCE SHEET) ──
  const [reportPeriod, setReportPeriod] = useState<ReportPeriodKey>('monthly');
  const [reportMonth, setReportMonth] = useState<string>(getThisMonthStr());
  const [reportYear, setReportYear] = useState<number>(new Date().getFullYear());

  const upcoming15DayDues = useMemo(() => {
    const today = getTodayStr();
    const horizon = addDaysYmd(today, 15);
    const items: Array<{
      key: string;
      kind: 'expense' | 'loan';
      dueDate: string;
      daysLeft: number;
      title: string;
      subtitle: string;
      repeatLabel: string;
      amount: number;
      sourceTxn?: PlannerAccTransaction;
      sourceHolding?: PlannerAccHolding;
    }> = [];

    for (const t of transactions) {
      if (t.txnType !== 'expense') continue;
      const rType: AccTxnRepeatType = (t.repeatType || 'once') as AccTxnRepeatType;
      if (rType === 'once') continue;
      if (!t.date) continue;

      const intervalDays = Math.max(1, Number(t.repeatIntervalDays || 1));
      const endDate = (t.repeatEndDate || '').trim();
      const paidSet = new Set(Array.isArray(t.paidDates) ? t.paidDates : []);
      const repeatLabel =
        rType === 'custom'
          ? `Every ${intervalDays}d`
          : rType.charAt(0).toUpperCase() + rType.slice(1);

      for (let step = 0; step < 600; step++) {
        const occDate = advanceRepeatDate(t.date, step, rType, intervalDays);
        if (endDate && occDate > endDate) break;
        if (occDate > horizon) break;
        // step 0 is the anchor entry already saved unless scheduled strictly in the future
        if (step === 0 && occDate <= today) continue;
        if (occDate < today) continue;
        if (paidSet.has(occDate)) continue;

        items.push({
          key: `exp_${t.id}_${occDate}`,
          kind: 'expense',
          dueDate: occDate,
          daysLeft: diffDaysYmd(today, occDate),
          title: t.categoryName || t.description || 'Repeating Expense',
          subtitle: [t.partyName, t.bankName || 'Cash', t.description].filter(Boolean).join(' • '),
          repeatLabel,
          amount: Number(t.amount || 0),
          sourceTxn: t,
        });
      }
    }

    for (const h of holdings) {
      if (h.holdingType !== 'loan' || h.status !== 'active' || !h.dueDate) continue;
      if (h.dueDate < today || h.dueDate > horizon) continue;
      const amt = Number(h.emiAmount || h.currentValue || h.amount || 0);
      if (!(amt > 0)) continue;
      items.push({
        key: `loan_${h.id}_${h.dueDate}`,
        kind: 'loan',
        dueDate: h.dueDate,
        daysLeft: diffDaysYmd(today, h.dueDate),
        title: `${h.name} (Loan EMI)`,
        subtitle: [h.categoryName, h.bankName].filter(Boolean).join(' • '),
        repeatLabel: h.direction === 'asset' ? 'Receivable' : 'EMI Due',
        amount: amt,
        sourceHolding: h,
      });
    }

    items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return items;
  }, [transactions, holdings]);

  const upcoming15DayTotal = useMemo(
    () => upcoming15DayDues.reduce((sum, item) => sum + item.amount, 0),
    [upcoming15DayDues]
  );

  const handleMarkReminderPaid = async (item: (typeof upcoming15DayDues)[number]) => {
    if (item.kind === 'expense' && item.sourceTxn) {
      const t = item.sourceTxn;
      const paidOk = await saveEntity({
        entity: 'transaction',
        txnType: 'expense',
        amount: t.amount,
        date: item.dueDate,
        categoryId: t.categoryId,
        categoryName: t.categoryName,
        bankId: t.bankId,
        bankName: t.bankName,
        paymentMode: t.paymentMode,
        partyName: t.partyName,
        description: t.description ? `${t.description} (Auto Reminder Paid)` : 'Repeating Expense Paid',
        repeatType: 'once',
      });
      if (paidOk) {
        const nextPaid = Array.from(new Set([...(t.paidDates || []), item.dueDate]));
        await saveEntity(
          {
            entity: 'transaction',
            id: t.id,
            txnType: t.txnType,
            amount: t.amount,
            date: t.date,
            categoryId: t.categoryId,
            categoryName: t.categoryName,
            bankId: t.bankId,
            bankName: t.bankName,
            paymentMode: t.paymentMode,
            partyName: t.partyName,
            description: t.description,
            repeatType: t.repeatType || 'once',
            repeatIntervalDays: t.repeatIntervalDays || 1,
            repeatEndDate: t.repeatEndDate || '',
            paidDates: nextPaid,
          },
          `Paid & recorded (${item.dueDate})`
        );
      }
      return;
    }

    if (item.kind === 'loan' && item.sourceHolding) {
      const h = item.sourceHolding;
      const nextDueDate = advanceRepeatDate(h.dueDate, 1, 'monthly', 30);
      await saveEntity(
        {
          entity: 'holding',
          id: h.id,
          holdingType: h.holdingType,
          direction: h.direction,
          name: h.name,
          categoryName: h.categoryName,
          amount: h.amount,
          currentValue: Math.max(0, Number(h.currentValue ?? h.amount) - item.amount),
          interestRate: h.interestRate,
          emiAmount: h.emiAmount,
          paidAmount: Number(h.paidAmount || 0) + item.amount,
          startDate: h.startDate,
          dueDate: nextDueDate,
          bankId: h.bankId,
          bankName: h.bankName,
          status: h.status,
          notes: h.notes,
        },
        `EMI marked paid · next due ${nextDueDate}`
      );
    }
  };

  // Core Calculations
  const thisMonthPrefix = getThisMonthStr();
  const thisMonthStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      if (!t.date.startsWith(thisMonthPrefix)) continue;
      if (t.txnType === 'income') income += t.amount;
      if (t.txnType === 'expense') expense += t.amount;
    }
    return { income, expense, profit: income - expense };
  }, [transactions, thisMonthPrefix]);

  const balanceSheetStats = useMemo(() => {
    const totalBankCash = banks.reduce((s, b) => s + Number(b.closingBalance || 0), 0);
    const activeInvestments = holdings.filter(
      (h) => h.holdingType === 'investment' && h.status === 'active'
    );
    const activeAssets = holdings.filter(
      (h) => h.holdingType === 'asset' && h.status === 'active'
    );
    const activeLoansGiven = holdings.filter(
      (h) => h.holdingType === 'loan' && h.direction === 'asset' && h.status === 'active'
    );
    const activeLoansTaken = holdings.filter(
      (h) => h.holdingType === 'loan' && h.direction === 'liability' && h.status === 'active'
    );

    const invTotal = activeInvestments.reduce((s, h) => s + Number(h.currentValue || h.amount || 0), 0);
    const assetTotal = activeAssets.reduce((s, h) => s + Number(h.currentValue || h.amount || 0), 0);
    const loanGivenTotal = activeLoansGiven.reduce(
      (s, h) => s + Math.max(0, Number(h.currentValue ?? h.amount - h.paidAmount)),
      0
    );
    const loanTakenTotal = activeLoansTaken.reduce(
      (s, h) => s + Math.max(0, Number(h.currentValue ?? h.amount - h.paidAmount)),
      0
    );

    const totalAssets = totalBankCash + invTotal + assetTotal + loanGivenTotal;
    const totalLiabilities = loanTakenTotal;
    const netWorth = totalAssets - totalLiabilities;

    let allTimeIncome = 0;
    let allTimeExpense = 0;
    for (const t of transactions) {
      if (t.txnType === 'income') allTimeIncome += t.amount;
      if (t.txnType === 'expense') allTimeExpense += t.amount;
    }
    const accumulatedSurplus = allTimeIncome - allTimeExpense;
    const capitalReserve = netWorth - accumulatedSurplus;

    return {
      totalBankCash,
      activeInvestments,
      activeAssets,
      activeLoansGiven,
      activeLoansTaken,
      invTotal,
      assetTotal,
      loanGivenTotal,
      loanTakenTotal,
      totalAssets,
      totalLiabilities,
      netWorth,
      accumulatedSurplus,
      capitalReserve,
    };
  }, [banks, holdings, transactions]);

  const plData = useMemo(() => {
    const range = getReportPeriodRange({
      period: reportPeriod,
      year: reportYear,
      monthISO: reportMonth,
    });
    const periodTxns = filterTransactionsByDateRange(transactions, range.startDate, range.endDate);
    const incomeMap = new Map<string, number>();
    const expenseMap = new Map<string, number>();
    let totalIncome = 0;
    let totalExpense = 0;

    for (const t of periodTxns) {
      const cat = t.categoryName || 'Uncategorized';
      if (t.txnType === 'income') {
        totalIncome += t.amount;
        incomeMap.set(cat, (incomeMap.get(cat) || 0) + t.amount);
      } else if (t.txnType === 'expense') {
        totalExpense += t.amount;
        expenseMap.set(cat, (expenseMap.get(cat) || 0) + t.amount);
      }
    }

    const incomeRows = Array.from(incomeMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
    const expenseRows = Array.from(expenseMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);

    // 12-Month Breakdown for reportYear
    const monthlyRows = MONTH_NAMES.map((label, idx) => {
      const ym = `${reportYear}-${String(idx + 1).padStart(2, '0')}`;
      let inc = 0;
      let exp = 0;
      for (const t of transactions) {
        if (!t.date.startsWith(ym)) continue;
        if (t.txnType === 'income') inc += t.amount;
        if (t.txnType === 'expense') exp += t.amount;
      }
      return { ym, label: `${label} ${reportYear}`, income: inc, expense: exp, profit: inc - exp };
    });

    return {
      range,
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
      incomeRows,
      expenseRows,
      monthlyRows,
    };
  }, [transactions, reportPeriod, reportYear, reportMonth]);

  const filteredTxns = useMemo(() => {
    return transactions.filter((t) => {
      if (txnFilterMonth && txnFilterMonth !== 'all' && !t.date.startsWith(txnFilterMonth)) {
        return false;
      }
      if (txnFilterType !== 'all' && t.txnType !== txnFilterType) return false;
      if (txnFilterBankId !== 'all' && t.bankId !== txnFilterBankId && t.toBankId !== txnFilterBankId) {
        return false;
      }
      return true;
    });
  }, [transactions, txnFilterMonth, txnFilterType, txnFilterBankId]);

  const filteredHoldings = useMemo(() => {
    if (holdingFilter === 'all') return holdings;
    return holdings.filter((h) => h.holdingType === holdingFilter);
  }, [holdings, holdingFilter]);

  const downloadStatementHtml = () => {
    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Life Planner Financial Statement — ${plData.range.label}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 28px; }
  h1, h2 { margin: 0 0 8px 0; }
  .muted { color: #64748b; font-size: 13px; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 28px; }
  .box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 7px 6px; border-bottom: 1px solid #e2e8f0; text-align: left; }
  th:last-child, td:last-child { text-align: right; }
  .total { font-weight: 800; background: #f8fafc; }
</style>
</head>
<body>
  <h1>Life Planner — Financial Statement</h1>
  <div class="muted">Period: ${plData.range.label} (${plData.range.startDate} to ${plData.range.endDate})</div>

  <h2>Profit &amp; Loss Account</h2>
  <div class="grid">
    <div class="box">
      <table>
        <thead><tr><th>Expenses (Dr.)</th><th>Amount</th></tr></thead>
        <tbody>
          ${plData.expenseRows.map((r) => `<tr><td>${r.name}</td><td>${fmt(r.amount)}</td></tr>`).join('')}
          ${
            plData.netProfit >= 0
              ? `<tr class="total"><td>Net Profit (Surplus)</td><td>${fmt(plData.netProfit)}</td></tr>`
              : ''
          }
          <tr class="total"><td>Total</td><td>${fmt(Math.max(plData.totalIncome, plData.totalExpense))}</td></tr>
        </tbody>
      </table>
    </div>
    <div class="box">
      <table>
        <thead><tr><th>Income (Cr.)</th><th>Amount</th></tr></thead>
        <tbody>
          ${plData.incomeRows.map((r) => `<tr><td>${r.name}</td><td>${fmt(r.amount)}</td></tr>`).join('')}
          ${
            plData.netProfit < 0
              ? `<tr class="total"><td>Net Loss (Deficit)</td><td>${fmt(Math.abs(plData.netProfit))}</td></tr>`
              : ''
          }
          <tr class="total"><td>Total</td><td>${fmt(Math.max(plData.totalIncome, plData.totalExpense))}</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <h2>Balance Sheet (As on ${getTodayStr()})</h2>
  <div class="grid">
    <div class="box">
      <table>
        <thead><tr><th>Liabilities &amp; Capital</th><th>Amount</th></tr></thead>
        <tbody>
          ${balanceSheetStats.activeLoansTaken
            .map((l) => `<tr><td>Loan: ${l.name}</td><td>${fmt(Math.max(0, l.currentValue ?? l.amount - l.paidAmount))}</td></tr>`)
            .join('')}
          <tr><td>Opening Capital &amp; Asset Base</td><td>${fmt(balanceSheetStats.capitalReserve)}</td></tr>
          <tr><td>Accumulated Net Surplus (P&amp;L)</td><td>${fmt(balanceSheetStats.accumulatedSurplus)}</td></tr>
          <tr class="total"><td>Total Liabilities &amp; Net Worth</td><td>${fmt(balanceSheetStats.totalAssets)}</td></tr>
        </tbody>
      </table>
    </div>
    <div class="box">
      <table>
        <thead><tr><th>Assets</th><th>Amount</th></tr></thead>
        <tbody>
          ${banks.map((b) => `<tr><td>${b.bankName}</td><td>${fmt(b.closingBalance)}</td></tr>`).join('')}
          ${balanceSheetStats.activeInvestments
            .map((i) => `<tr><td>Investment: ${i.name}</td><td>${fmt(i.currentValue || i.amount)}</td></tr>`)
            .join('')}
          ${balanceSheetStats.activeAssets
            .map((a) => `<tr><td>Asset: ${a.name}</td><td>${fmt(a.currentValue || a.amount)}</td></tr>`)
            .join('')}
          ${balanceSheetStats.activeLoansGiven
            .map((l) => `<tr><td>Receivable: ${l.name}</td><td>${fmt(Math.max(0, l.currentValue ?? l.amount - l.paidAmount))}</td></tr>`)
            .join('')}
          <tr class="total"><td>Total Assets</td><td>${fmt(balanceSheetStats.totalAssets)}</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `life-planner-statement-${plData.range.fileTag}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && banks.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-2">
        <Loader2 className="w-7 h-7 animate-spin text-teal-700 mx-auto" />
        <p className="text-xs font-bold text-slate-600">Loading your Accounts Book...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Unified Header Row: Title/Back + Currency + + Entry Button */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {subTab !== 'overview' && (
            <button
              type="button"
              onClick={() => setSubTab('overview')}
              className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              title="Back to Accounts Dashboard"
              aria-label="Back to Accounts Dashboard"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
              {subTab === 'overview'
                ? t('acc.title')
                : subTab === 'transactions'
                ? t('acc.incomeExpense')
                : subTab === 'masters'
                ? 'Banks & Categories'
                : subTab === 'holdings'
                ? 'Assets & Loans'
                : 'P&L & Balance Sheet'}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 truncate">
              Net Worth: <strong>{fmt(balanceSheetStats.netWorth)}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={currencySymbol}
            onChange={(e) => {
              setCurrencySymbol(e.target.value);
              localStorage.setItem('lp_acc_currency', e.target.value);
            }}
            className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-slate-800 shadow-2xs"
            aria-label="Currency"
          >
            {CURRENCY_OPTIONS.map((c) => (
              <option key={c.code} value={c.symbol}>
                {c.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => openTxnModal('expense')}
            className="inline-flex items-center gap-1 px-3 sm:px-3.5 py-2 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('acc.entryBtn')}</span>
          </button>
        </div>
      </div>

      {/* Header Reminder Payments Row (Next 15 Days Only — Expand & Minimize) */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/75 overflow-hidden shadow-2xs">
        <button
          type="button"
          onClick={() => setRemindersOpen((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-amber-100/50 transition cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
              <Bell className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 flex flex-wrap items-center gap-1.5">
                <span>{t('acc.reminders15')}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                    upcoming15DayDues.length > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {upcoming15DayDues.length} due
                </span>
              </div>
              <div className="text-[11px] text-slate-600 truncate">
                {upcoming15DayDues.length > 0
                  ? `Total due in 15 days: ${fmt(upcoming15DayTotal)} • Tap to ${remindersOpen ? 'minimize' : 'open'}`
                  : 'No repeating bills or EMIs due in the next 15 days'}
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-amber-200 text-[11px] font-extrabold text-amber-900 shrink-0">
            <span>{remindersOpen ? t('common.minimize') : t('common.open')}</span>
            {remindersOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </span>
        </button>

        {remindersOpen && (
          <div className="border-t border-amber-200/80 bg-white px-3.5 py-3 space-y-2">
            {upcoming15DayDues.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 py-1">
                <p className="text-xs text-slate-500">
                  Add a repeating expense (Daily, Weekly, Monthly, Yearly, or Custom) to see the next 15 days of dues here.
                </p>
                <button
                  type="button"
                  onClick={() => openTxnModal('expense')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Repeating Expense
                </button>
              </div>
            ) : (
              upcoming15DayDues.map((d) => (
                <div
                  key={d.key}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50/70"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          d.daysLeft < 0
                            ? 'bg-rose-700 text-white'
                            : d.daysLeft === 0
                            ? 'bg-rose-600 text-white'
                            : d.daysLeft <= 3
                            ? 'bg-amber-200 text-amber-950'
                            : 'bg-sky-100 text-sky-900'
                        }`}
                      >
                        {d.daysLeft < 0
                          ? `Overdue ${Math.abs(d.daysLeft)}d`
                          : d.daysLeft === 0
                          ? 'Due Today'
                          : `In ${d.daysLeft} day${d.daysLeft > 1 ? 's' : ''}`}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-100 text-violet-900 text-[10px] font-bold">
                        <Repeat className="w-2.5 h-2.5" /> {d.repeatLabel}
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                        {d.title}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      Due: <strong className="text-slate-700">{d.dueDate}</strong>
                      {d.subtitle ? ` • ${d.subtitle}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs sm:text-sm font-black text-rose-700">
                      {fmt(d.amount)}
                    </span>
                    {d.kind === 'loan' && d.sourceHolding && d.sourceHolding.direction === 'liability' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openPayLoanModal(d.sourceHolding!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        title="Pay this EMI from Axis Bank / Cash / any account"
                      >
                        Pay EMI
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleMarkReminderPaid(d)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      title="Mark this payment as paid"
                    >
                      <Check className="w-3 h-3" /> {t('acc.paid')}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Desktop Sub-Tabs */}
      <div className="hidden sm:flex flex-wrap gap-1.5">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Wallet },
            { id: 'transactions', label: 'Income & Expense', icon: ArrowUpDown },
            { id: 'masters', label: 'Banks & Categories', icon: Building2 },
            { id: 'holdings', label: 'Investments, Loans & Assets', icon: Home },
            { id: 'reports', label: 'Monthly P&L & Balance Sheet', icon: Scale },
          ] as Array<{ id: AccSubTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold border transition cursor-pointer ${
                active
                  ? 'bg-teal-700 text-white border-teal-700 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ═════════════════════════════════════════════ */}
      {/* TAB 1: ACCOUNTS OVERVIEW (PASTEL DASHBOARD HUB) */}
      {/* ═════════════════════════════════════════════ */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          {/* 6 Pastel Module Cards (Matches Mobile Home Dashboard — 2x3 Mobile, 3x2 Desktop!) */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setSubTab('transactions')}
              className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-md cursor-pointer flex flex-col justify-between gap-2.5 bg-gradient-to-br from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 border-rose-500 text-white"
            >
              <div className="flex items-center justify-between gap-2">
                <ArrowUpDown className="w-5 h-5 !text-white shrink-0" />
                <span className="px-2 py-0.5 rounded-full bg-white/20 !text-white text-[10px] font-extrabold shrink-0">
                  + Entry
                </span>
              </div>
              <div>
                <div className="text-lg sm:text-xl font-black !text-white leading-tight">
                  {transactions.length} txns
                </div>
                <div className="text-xs font-extrabold !text-white mt-0.5">Income &amp; Expense</div>
                <div className="text-[11px] font-medium !text-rose-100 truncate">
                  +{fmt(thisMonthStats.income)} / -{fmt(thisMonthStats.expense)}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('masters')}
              className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2.5 bg-[#DCFCE7]/85 hover:bg-[#BBF7D0]/75 border-[#86EFAC]"
            >
              <Wallet className="w-5 h-5 text-emerald-800" />
              <div>
                <div className="text-lg sm:text-xl font-black text-slate-900 leading-tight truncate">
                  {fmt(balanceSheetStats.totalBankCash)}
                </div>
                <div className="text-xs font-extrabold text-slate-900 mt-0.5">Net Balance</div>
                <div className="text-[11px] font-medium text-slate-600 truncate">
                  {banks.length} bank account{banks.length === 1 ? '' : 's'}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('masters')}
              className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2.5 bg-[#EEF2FF] hover:bg-[#E0E7FF]/80 border-[#C7D2FE]"
            >
              <Building2 className="w-5 h-5 text-indigo-700" />
              <div>
                <div className="text-lg sm:text-xl font-black text-slate-900 leading-tight">
                  {banks.length} Banks
                </div>
                <div className="text-xs font-extrabold text-slate-900 mt-0.5">Banks &amp; Categories</div>
                <div className="text-[11px] font-medium text-slate-600 truncate">
                  {categories.length} categories ready
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('holdings')}
              className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2.5 bg-[#FEF3C7]/80 hover:bg-[#FDE68A]/70 border-[#FDE68A]"
            >
              <Home className="w-5 h-5 text-amber-700" />
              <div>
                <div className="text-lg sm:text-xl font-black text-slate-900 leading-tight">
                  {holdings.length} Items
                </div>
                <div className="text-xs font-extrabold text-slate-900 mt-0.5">Assets &amp; Loans</div>
                <div className="text-[11px] font-medium text-slate-600 truncate">
                  EMI &amp; investments
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setReportFocus('pl');
                setSubTab('reports');
              }}
              className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2.5 bg-[#FAF5FF] hover:bg-[#F3E8FF]/80 border-[#E9D5FF]"
            >
              <TrendingUp className="w-5 h-5 text-purple-700" />
              <div>
                <div className="text-lg sm:text-xl font-black text-slate-900 leading-tight truncate">
                  {fmt(thisMonthStats.income - thisMonthStats.expense)}
                </div>
                <div className="text-xs font-extrabold text-slate-900 mt-0.5">P&amp;L Account</div>
                <div className="text-[11px] font-medium text-slate-600 truncate">
                  Monthly Profit &amp; Loss
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setReportFocus('bs');
                setSubTab('reports');
              }}
              className="rounded-3xl border p-4 text-left transition active:scale-[0.98] shadow-2xs cursor-pointer flex flex-col justify-between gap-2.5 bg-[#ECFEFF] hover:bg-[#CFFAFE]/75 border-[#A5F3FC]"
            >
              <Scale className="w-5 h-5 text-cyan-700" />
              <div>
                <div className="text-lg sm:text-xl font-black text-slate-900 leading-tight truncate">
                  {fmt(balanceSheetStats.netWorth)}
                </div>
                <div className="text-xs font-extrabold text-slate-900 mt-0.5">Balance Sheet</div>
                <div className="text-[11px] font-medium text-slate-600 truncate">
                  Assets, loans &amp; Net Worth
                </div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════ */}
      {/* TAB 2: INCOME & EXPENSE BOOK */}
      {/* ═════════════════════════════════════════════ */}
      {subTab === 'transactions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openTxnModal('income')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Income
              </button>
              <button
                type="button"
                onClick={() => openTxnModal('expense')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Expense
              </button>
              <button
                type="button"
                onClick={() => openTxnModal('transfer')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" /> Transfer
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={txnFilterMonth === 'all' ? '' : txnFilterMonth}
                onChange={(e) => setTxnFilterMonth(e.target.value || 'all')}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              />
              <button
                type="button"
                onClick={() => setTxnFilterMonth(txnFilterMonth === 'all' ? getThisMonthStr() : 'all')}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer"
              >
                {txnFilterMonth === 'all' ? 'This Month' : 'All Dates'}
              </button>
              <select
                value={txnFilterType}
                onChange={(e) => setTxnFilterType(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="all">All Types</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
                <option value="transfer">Transfer</option>
              </select>
              <select
                value={txnFilterBankId}
                onChange={(e) => setTxnFilterBankId(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="all">All Banks</option>
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bankName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tally Totals Strip (Total Debit, Total Credit, Net Balance) */}
          {(() => {
            const totalDr = filteredTxns
              .filter((t) => t.txnType === 'expense')
              .reduce((s, t) => s + Number(t.amount || 0), 0);
            const totalCr = filteredTxns
              .filter((t) => t.txnType === 'income')
              .reduce((s, t) => s + Number(t.amount || 0), 0);
            const netBal = totalCr - totalDr;
            return (
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="rounded-2xl border border-rose-200 bg-[#FFF1F2] px-3 py-2.5">
                  <div className="text-[10px] font-extrabold uppercase text-rose-800">
                    Total Debit (Dr)
                  </div>
                  <div className="text-sm sm:text-base font-black text-rose-700 truncate">
                    {fmt(totalDr)}
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-[#ECFDF5] px-3 py-2.5">
                  <div className="text-[10px] font-extrabold uppercase text-emerald-800">
                    Total Credit (Cr)
                  </div>
                  <div className="text-sm sm:text-base font-black text-emerald-700 truncate">
                    {fmt(totalCr)}
                  </div>
                </div>
                <div className="rounded-2xl border border-teal-200 bg-[#F0FDFA] px-3 py-2.5">
                  <div className="text-[10px] font-extrabold uppercase text-teal-800">
                    Net Balance
                  </div>
                  <div
                    className={`text-sm sm:text-base font-black truncate ${
                      netBal >= 0 ? 'text-emerald-800' : 'text-rose-700'
                    }`}
                  >
                    {fmt(Math.abs(netBal))} {netBal >= 0 ? 'Cr' : 'Dr'}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* View Mode Toggle: Tally Sheet (Dr/Cr) vs Cards */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-600">
              Day Book ({filteredTxns.length} {filteredTxns.length === 1 ? 'entry' : 'entries'})
            </span>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-[11px] font-extrabold">
              <button
                type="button"
                onClick={() => setTxnViewMode('tally')}
                className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                  txnViewMode === 'tally'
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tally Sheet (Dr / Cr)
              </button>
              <button
                type="button"
                onClick={() => setTxnViewMode('cards')}
                className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                  txnViewMode === 'cards'
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cards
              </button>
            </div>
          </div>

          {txnViewMode === 'tally' ? (
            <div className="bg-white rounded-3xl border border-slate-300 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[660px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0f766e] text-white text-[11px] uppercase tracking-wide">
                      <th className="px-3 py-2.5 font-extrabold border-r border-teal-600/50 w-24">Date</th>
                      <th className="px-3 py-2.5 font-extrabold border-r border-teal-600/50">Particulars / Account</th>
                      <th className="px-3 py-2.5 font-extrabold border-r border-teal-600/50 w-24 text-center">Vch Type</th>
                      <th className="px-3 py-2.5 font-extrabold border-r border-teal-600/50 w-28 text-right">Debit (Dr)</th>
                      <th className="px-3 py-2.5 font-extrabold border-r border-teal-600/50 w-28 text-right">Credit (Cr)</th>
                      <th className="px-2.5 py-2.5 font-extrabold w-16 text-center">Act</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredTxns.map((t, i) => {
                      const isDr = t.txnType === 'expense';
                      const isCr = t.txnType === 'income';
                      const vchLabel = isCr ? 'Receipt' : isDr ? 'Payment' : 'Contra';
                      return (
                        <tr
                          key={t.id}
                          className={`${
                            i % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'
                          } hover:bg-amber-50/50 transition`}
                        >
                          <td className="px-3 py-2.5 font-semibold text-slate-700 whitespace-nowrap border-r border-slate-200">
                            {t.date}
                          </td>
                          <td className="px-3 py-2.5 border-r border-slate-200">
                            <div className="font-extrabold text-slate-900">
                              {t.categoryName || 'General'}
                              {t.partyName ? ` — ${t.partyName}` : ''}
                            </div>
                            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5">
                              <span>
                                {t.bankName || 'Cash'}
                                {t.txnType === 'transfer' && t.toBankName ? ` → ${t.toBankName}` : ''}
                              </span>
                              <span>• {t.paymentMode.toUpperCase()}</span>
                              {t.description && <span>• {t.description}</span>}
                            </div>
                          </td>
                          <td className="px-2.5 py-2.5 text-center border-r border-slate-200">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                isCr
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : isDr
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {vchLabel}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right font-extrabold text-rose-700 whitespace-nowrap border-r border-slate-200">
                            {isDr || t.txnType === 'transfer' ? fmt(t.amount) : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-right font-extrabold text-emerald-700 whitespace-nowrap border-r border-slate-200">
                            {isCr || t.txnType === 'transfer' ? fmt(t.amount) : '—'}
                          </td>
                          <td className="px-2 py-2.5 text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => openTxnModal(t.txnType, t)}
                                className="!p-1 rounded-lg text-slate-400 hover:text-teal-700 cursor-pointer"
                                title="Edit"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteEntity('transaction', t.id, 'Entry')}
                                className="!p-1 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredTxns.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                          No entries for this filter yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {filteredTxns.length > 0 && (() => {
                    const sumDr = filteredTxns
                      .filter((t) => t.txnType === 'expense' || t.txnType === 'transfer')
                      .reduce((s, t) => s + Number(t.amount || 0), 0);
                    const sumCr = filteredTxns
                      .filter((t) => t.txnType === 'income' || t.txnType === 'transfer')
                      .reduce((s, t) => s + Number(t.amount || 0), 0);
                    return (
                      <tfoot>
                        <tr className="bg-amber-50 border-t-2 border-slate-300 text-xs font-black">
                          <td colSpan={3} className="px-3 py-2.5 text-right text-slate-800 uppercase border-r border-slate-200">
                            Grand Total
                          </td>
                          <td className="px-3 py-2.5 text-right text-rose-800 whitespace-nowrap border-r border-slate-200">
                            {fmt(sumDr)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-emerald-800 whitespace-nowrap border-r border-slate-200">
                            {fmt(sumCr)}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    );
                  })()}
                </table>
              </div>
            </div>
          ) : (
          <div className="space-y-2.5">
            {filteredTxns.map((t) => (
              <div
                key={t.id}
                className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        t.txnType === 'income'
                          ? 'bg-emerald-100 text-emerald-800'
                          : t.txnType === 'expense'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {t.txnType === 'income' ? 'Cr • Receipt' : t.txnType === 'expense' ? 'Dr • Payment' : 'Contra'}
                    </span>
                    <span className="text-sm font-extrabold text-slate-900">
                      {t.categoryName || 'General'}
                    </span>
                    {t.txnType === 'expense' && t.repeatType && t.repeatType !== 'once' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-100 text-violet-900 text-[10px] font-bold">
                        <Repeat className="w-2.5 h-2.5" />
                        {t.repeatType === 'custom'
                          ? `Every ${t.repeatIntervalDays || 1}d`
                          : t.repeatType}
                        {t.repeatEndDate ? ` → ${t.repeatEndDate}` : ''}
                      </span>
                    )}
                    {t.partyName && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {t.partyName}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">
                    📅 {t.date} • 🏦 {t.bankName || 'Cash'}
                    {t.txnType === 'transfer' && t.toBankName ? ` → ${t.toBankName}` : ''} • Mode:{' '}
                    {t.paymentMode.toUpperCase()}
                    {t.description ? ` — ${t.description}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-sm sm:text-base font-extrabold ${
                      t.txnType === 'income'
                        ? 'text-emerald-700'
                        : t.txnType === 'expense'
                        ? 'text-rose-700'
                        : 'text-blue-700'
                    }`}
                  >
                    {fmt(t.amount)}{' '}
                    <span className="text-[11px] font-black">
                      {t.txnType === 'income' ? 'Cr' : t.txnType === 'expense' ? 'Dr' : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => openTxnModal(t.txnType, t)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteEntity('transaction', t.id, 'Entry')}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {filteredTxns.length === 0 && (
              <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                No entries for this filter yet.
              </div>
            )}
          </div>
          )}
        </div>
      )}

      {/* ═════════════════════════════════════════════ */}
      {/* TAB 3: BANKS & CUSTOM CATEGORIES (BUTTON-TRIGGERED FORMS) */}
      {/* ═════════════════════════════════════════════ */}
      {subTab === 'masters' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Banks / Cash / Wallet List */}
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-teal-700" />
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Banks &amp; Wallets ({banks.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingBankId(null);
                  setBName('');
                  setBLabel('');
                  setBNumber('');
                  setBOpening('0');
                  setBankFormOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Bank
              </button>
            </div>

            {bankFormOpen && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
                <form
                  onSubmit={handleSaveBank}
                  className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-teal-200 p-5 shadow-2xl space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-extrabold text-slate-900">
                      {editingBankId ? 'Edit Bank / Wallet' : 'Add Bank Name / Cash / UPI Wallet'}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setBankFormOpen(false)}
                      className="p-1.5 rounded-full bg-slate-100 text-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={bName}
                      onChange={(e) => setBName(e.target.value)}
                      placeholder="Bank Name (e.g., SBI, HDFC, Cash)"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                    <input
                      type="text"
                      value={bLabel}
                      onChange={(e) => setBLabel(e.target.value)}
                      placeholder="Account Label (e.g., Savings / Business)"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <select
                      value={bType}
                      onChange={(e) => setBType(e.target.value as AccBankType)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold"
                    >
                      <option value="bank">Bank Account</option>
                      <option value="cash">Cash in Hand</option>
                      <option value="upi">UPI Wallet</option>
                      <option value="wallet">Other Wallet</option>
                    </select>
                    <input
                      type="text"
                      value={bNumber}
                      onChange={(e) => setBNumber(e.target.value)}
                      placeholder="Last 4 digits"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={bOpening}
                      onChange={(e) => setBOpening(e.target.value)}
                      placeholder="Opening Balance"
                      className="col-span-2 sm:col-span-1 px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBankId(null);
                        setBankFormOpen(false);
                      }}
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{editingBankId ? 'Update Bank' : 'Add Bank Name'}</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="space-y-2">
              {banks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                      {b.bankName} {b.accountNumber ? `(${b.accountNumber})` : ''}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Opening: {fmt(b.openingBalance)} • Current: <strong>{fmt(b.closingBalance)}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBankId(b.id);
                        setBName(b.bankName);
                        setBLabel(b.accountLabel);
                        setBNumber(b.accountNumber);
                        setBType(b.accountType);
                        setBOpening(String(b.openingBalance));
                        setBankFormOpen(true);
                      }}
                      className="p-1.5 text-slate-400 hover:text-teal-700 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteEntity('bank', b.id, 'Bank')}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Custom Categories List */}
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-teal-700" />
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Categories ({categories.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingCatId(null);
                  setCName('');
                  setCIcon('📌');
                  setCatFormOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Category
              </button>
            </div>

            {catFormOpen && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
                <form
                  onSubmit={handleSaveCategory}
                  className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-teal-200 p-5 shadow-2xl space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-extrabold text-slate-900">
                      {editingCatId ? 'Edit Category' : 'Add Category (Any Section)'}
                    </h4>
                    <button
                      type="button"
                      onClick={cancelEditCategory}
                      className="p-1.5 rounded-full bg-slate-100 text-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select
                      value={cKind}
                      onChange={(e) => setCKind(e.target.value as AccCategoryKind)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    >
                      <option value="income">Income Category</option>
                      <option value="expense">Expense Category</option>
                      <option value="investment">Investment Category</option>
                      <option value="loan">Loan Category</option>
                      <option value="asset">Asset Category</option>
                    </select>
                    <input
                      type="text"
                      value={cIcon}
                      onChange={(e) => setCIcon(e.target.value)}
                      placeholder="Icon (e.g. 🏠)"
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs text-center"
                    />
                    <input
                      type="text"
                      required
                      value={cName}
                      onChange={(e) => setCName(e.target.value)}
                      placeholder="Category name..."
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={cancelEditCategory}
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <FolderPlus className="w-3.5 h-3.5" /> {editingCatId ? 'Update' : 'Add'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="space-y-3 pt-2 max-h-96 overflow-y-auto">
              {(['income', 'expense', 'investment', 'loan', 'asset'] as AccCategoryKind[]).map((kind) => {
                const list = categories.filter((c) => c.kind === kind);
                return (
                  <div key={kind} className="space-y-1.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      {kind} Categories ({list.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {list.map((c) => (
                        <span
                          key={c.id}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold ${
                            editingCatId === c.id
                              ? 'bg-amber-50 border-amber-300 text-amber-950'
                              : 'bg-slate-100 border-slate-200 text-slate-800'
                          }`}
                        >
                          <span>{c.icon}</span>
                          <span>{c.name}</span>
                          <button
                            type="button"
                            onClick={() => startEditCategory(c)}
                            className="text-slate-400 hover:text-teal-700 cursor-pointer"
                            title="Edit Category"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteEntity('category', c.id, 'Category')}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Delete Category"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════ */}
      {/* TAB 4: INVESTMENTS, LOANS & ASSETS */}
      {/* ═════════════════════════════════════════════ */}
      {subTab === 'holdings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openHoldingModal('investment')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Investment
              </button>
              <button
                type="button"
                onClick={() => openHoldingModal('loan')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Loan
              </button>
              <button
                type="button"
                onClick={() => openHoldingModal('asset')}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Asset
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['all', 'investment', 'loan', 'asset'] as Array<'all' | AccHoldingType>).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setHoldingFilter(f)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border capitalize cursor-pointer ${
                    holdingFilter === f
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {f === 'all' ? `All (${holdings.length})` : `${f}s`}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredHoldings.map((h) => {
              const isLiability = h.holdingType === 'loan' && h.direction === 'liability';
              const displayVal = h.currentValue || h.amount;
              return (
                <div
                  key={h.id}
                  className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-2.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            h.holdingType === 'investment'
                              ? 'bg-blue-100 text-blue-900'
                              : h.holdingType === 'loan'
                              ? isLiability
                                ? 'bg-rose-100 text-rose-900'
                                : 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-900'
                          }`}
                        >
                          {h.holdingType === 'loan'
                            ? isLiability
                              ? 'Loan Taken (Liability)'
                              : 'Loan Given (Asset)'
                            : h.holdingType}
                        </span>
                        {h.categoryName && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                            {h.categoryName}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900">{h.name}</h4>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openHoldingModal(h.holdingType, h)}
                        className="p-1.5 text-slate-400 hover:text-teal-700 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteEntity('holding', h.id, h.holdingType)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-2xl">
                    <div>
                      <span className="text-slate-500">
                        {h.holdingType === 'loan' ? 'Principal' : 'Cost / Invested'}
                      </span>
                      <div className="font-bold text-slate-900">{fmt(h.amount)}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">
                        {h.holdingType === 'loan' ? 'Remaining Balance' : 'Current Value'}
                      </span>
                      <div
                        className={`font-extrabold ${
                          isLiability ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {fmt(displayVal)}
                      </div>
                    </div>
                    {h.interestRate > 0 && (
                      <div>
                        <span className="text-slate-500">Rate:</span>{' '}
                        <strong>{h.interestRate}%</strong>
                      </div>
                    )}
                    {h.emiAmount > 0 && (
                      <div>
                        <span className="text-slate-500">EMI:</span>{' '}
                        <strong>{fmt(h.emiAmount)}</strong>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      {h.startDate ? `Start: ${h.startDate}` : ''}
                      {h.dueDate ? ` • Due: ${h.dueDate}` : ''}
                      {h.bankName ? ` • ${h.bankName}` : ''}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {h.holdingType === 'loan' && h.direction === 'liability' && h.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => openPayLoanModal(h)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer shadow-2xs"
                        >
                          Pay EMI
                        </button>
                      )}
                      {h.holdingType === 'loan' && h.dueDate && onCreateEmiReminder && (
                        <button
                          type="button"
                          onClick={() =>
                            onCreateEmiReminder({
                              title: `EMI Due: ${h.name} (${fmt(h.emiAmount || displayVal)})`,
                              dueDate: h.dueDate,
                              amount: h.emiAmount || displayVal,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-bold cursor-pointer"
                        >
                          <AlarmClock className="w-3 h-3" /> Set EMI Alarm
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredHoldings.length === 0 && (
              <div className="md:col-span-2 bg-white rounded-3xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                Add your Investments (FD, Mutual Funds, Gold), Loans, and Assets above to populate your Balance Sheet!
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═════════════════════════════════════════════ */}
      {/* TAB 5: MONTHLY P&L & BALANCE SHEET */}
      {/* ═════════════════════════════════════════════ */}
      {subTab === 'reports' && (
        <div className="space-y-6">
          {/* Controls */}
          <div className="bg-white rounded-3xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={reportPeriod}
                onChange={(e) => setReportPeriod(e.target.value as ReportPeriodKey)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              >
                <option value="monthly">Monthly P&amp;L</option>
                <option value="3month">Last 3 Months</option>
                <option value="6month">Last 6 Months</option>
                <option value="yearly">Full Year P&amp;L</option>
              </select>

              {reportPeriod === 'monthly' && (
                <input
                  type="month"
                  value={reportMonth}
                  onChange={(e) => setReportMonth(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                />
              )}

              <input
                type="number"
                value={reportYear}
                onChange={(e) => setReportYear(Number(e.target.value) || new Date().getFullYear())}
                className="w-24 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
                {(
                  [
                    { k: 'all', l: 'Both' },
                    { k: 'pl', l: 'P&L' },
                    { k: 'bs', l: 'Balance Sheet' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.k}
                    type="button"
                    onClick={() => setReportFocus(item.k)}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                      reportFocus === item.k
                        ? 'bg-teal-700 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.l}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={downloadStatementHtml}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Download P&amp;L &amp; Balance Sheet
              </button>
            </div>
          </div>

          {/* 1. MONTHLY PROFIT & LOSS ACCOUNT (TALLY-STYLE) */}
          {reportFocus !== 'bs' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  {plData.netProfit >= 0 ? (
                    <TrendingUp className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <TrendingDown className="w-5 h-5 text-rose-600" />
                  )}
                  <span>Profit &amp; Loss Account — {plData.range.label}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  {plData.range.startDate} to {plData.range.endDate}
                </p>
              </div>
              <div
                className={`px-3.5 py-1.5 rounded-2xl text-xs sm:text-sm font-extrabold ${
                  plData.netProfit >= 0
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-rose-100 text-rose-900'
                }`}
              >
                {plData.netProfit >= 0 ? 'Net Profit: ' : 'Net Loss: '}
                {fmt(Math.abs(plData.netProfit))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Debit: Expenses */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="bg-rose-50 px-4 py-2.5 text-xs font-extrabold text-rose-900 flex justify-between">
                  <span>Expenses (Debit)</span>
                  <span>Amount</span>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {plData.expenseRows.map((r) => (
                    <div key={r.name} className="px-4 py-2.5 flex justify-between">
                      <span className="font-semibold text-slate-700">{r.name}</span>
                      <span className="font-bold text-slate-900">{fmt(r.amount)}</span>
                    </div>
                  ))}
                  {plData.expenseRows.length === 0 && (
                    <div className="px-4 py-3 text-slate-400">No expenses in this period</div>
                  )}
                  {plData.netProfit >= 0 && (
                    <div className="px-4 py-2.5 flex justify-between bg-emerald-50/70 text-emerald-900 font-extrabold">
                      <span>Net Profit (Surplus)</span>
                      <span>{fmt(plData.netProfit)}</span>
                    </div>
                  )}
                  <div className="px-4 py-2.5 flex justify-between bg-slate-100 font-extrabold text-slate-900">
                    <span>Total</span>
                    <span>{fmt(Math.max(plData.totalIncome, plData.totalExpense))}</span>
                  </div>
                </div>
              </div>

              {/* Credit: Income */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-900 flex justify-between">
                  <span>Income (Credit)</span>
                  <span>Amount</span>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {plData.incomeRows.map((r) => (
                    <div key={r.name} className="px-4 py-2.5 flex justify-between">
                      <span className="font-semibold text-slate-700">{r.name}</span>
                      <span className="font-bold text-slate-900">{fmt(r.amount)}</span>
                    </div>
                  ))}
                  {plData.incomeRows.length === 0 && (
                    <div className="px-4 py-3 text-slate-400">No income in this period</div>
                  )}
                  {plData.netProfit < 0 && (
                    <div className="px-4 py-2.5 flex justify-between bg-rose-50/70 text-rose-900 font-extrabold">
                      <span>Net Loss (Deficit)</span>
                      <span>{fmt(Math.abs(plData.netProfit))}</span>
                    </div>
                  )}
                  <div className="px-4 py-2.5 flex justify-between bg-slate-100 font-extrabold text-slate-900">
                    <span>Total</span>
                    <span>{fmt(Math.max(plData.totalIncome, plData.totalExpense))}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 12-Month Breakdown Table */}
            <div className="pt-2 space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Month-by-Month Profit &amp; Loss ({reportYear})
              </h4>
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-bold">
                    <tr>
                      <th className="px-3 py-2">Month</th>
                      <th className="px-3 py-2 text-right">Income</th>
                      <th className="px-3 py-2 text-right">Expense</th>
                      <th className="px-3 py-2 text-right">Net Profit / Loss</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {plData.monthlyRows.map((m) => (
                      <tr key={m.ym} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2 font-semibold text-slate-800">{m.label}</td>
                        <td className="px-3 py-2 text-right text-emerald-700 font-bold">
                          {fmt(m.income)}
                        </td>
                        <td className="px-3 py-2 text-right text-rose-700 font-bold">
                          {fmt(m.expense)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-extrabold ${
                            m.profit >= 0 ? 'text-emerald-800' : 'text-rose-800'
                          }`}
                        >
                          {fmt(m.profit)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          )}

          {/* 2. BALANCE SHEET (TALLY-STYLE) */}
          {reportFocus !== 'pl' && (
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <PieChart className="w-5 h-5 text-teal-700" />
                  <span>Balance Sheet (As on {getTodayStr()})</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Live snapshot across Cash/Banks, Investments, Assets &amp; Loans
                </p>
              </div>
              <div className="px-3.5 py-1.5 rounded-2xl bg-teal-100 text-teal-950 text-xs sm:text-sm font-extrabold">
                Net Worth: {fmt(balanceSheetStats.netWorth)}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Liabilities & Capital */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 text-white px-4 py-2.5 text-xs font-extrabold flex justify-between">
                  <span>Liabilities &amp; Net Worth</span>
                  <span>Amount</span>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {balanceSheetStats.activeLoansTaken.map((l) => (
                    <div key={l.id} className="px-4 py-2.5 flex justify-between">
                      <span className="font-semibold text-rose-800">Loan Payable: {l.name}</span>
                      <span className="font-bold text-rose-800">
                        {fmt(Math.max(0, l.currentValue ?? l.amount - l.paidAmount))}
                      </span>
                    </div>
                  ))}
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="font-semibold text-slate-700">Opening Capital &amp; Asset Reserve</span>
                    <span className="font-bold text-slate-900">
                      {fmt(balanceSheetStats.capitalReserve)}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="font-semibold text-slate-700">Accumulated Net Surplus (P&amp;L)</span>
                    <span className="font-bold text-emerald-700">
                      {fmt(balanceSheetStats.accumulatedSurplus)}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between bg-slate-100 font-extrabold text-slate-900">
                    <span>Total Liabilities &amp; Net Worth</span>
                    <span>{fmt(balanceSheetStats.totalAssets)}</span>
                  </div>
                </div>
              </div>

              {/* Assets */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="bg-teal-800 text-white px-4 py-2.5 text-xs font-extrabold flex justify-between">
                  <span>Assets (Cash, Banks, Investments &amp; Property)</span>
                  <span>Amount</span>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {banks.map((b) => (
                    <div key={b.id} className="px-4 py-2.5 flex justify-between">
                      <span className="font-semibold text-slate-700">Bank/Cash: {b.bankName}</span>
                      <span className="font-bold text-slate-900">{fmt(b.closingBalance)}</span>
                    </div>
                  ))}
                  {balanceSheetStats.activeInvestments.map((i) => (
                    <div key={i.id} className="px-4 py-2.5 flex justify-between">
                      <span className="font-semibold text-blue-800">Investment: {i.name}</span>
                      <span className="font-bold text-blue-900">
                        {fmt(i.currentValue || i.amount)}
                      </span>
                    </div>
                  ))}
                  {balanceSheetStats.activeAssets.map((a) => (
                    <div key={a.id} className="px-4 py-2.5 flex justify-between">
                      <span className="font-semibold text-emerald-800">Asset: {a.name}</span>
                      <span className="font-bold text-emerald-900">
                        {fmt(a.currentValue || a.amount)}
                      </span>
                    </div>
                  ))}
                  {balanceSheetStats.activeLoansGiven.map((l) => (
                    <div key={l.id} className="px-4 py-2.5 flex justify-between">
                      <span className="font-semibold text-amber-800">Loan Receivable: {l.name}</span>
                      <span className="font-bold text-amber-900">
                        {fmt(Math.max(0, l.currentValue ?? l.amount - l.paidAmount))}
                      </span>
                    </div>
                  ))}
                  <div className="px-4 py-2.5 flex justify-between bg-slate-100 font-extrabold text-slate-900">
                    <span>Total Assets</span>
                    <span>{fmt(balanceSheetStats.totalAssets)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          )}
        </div>
      )}

      {/* ═════════════════════════════════════════════ */}
      {/* MODAL: ADD / EDIT INCOME, EXPENSE OR TRANSFER */}
      {/* ═════════════════════════════════════════════ */}
      {txnModalOpen && (
        <div className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-xs flex items-start sm:items-center justify-center pt-14 sm:pt-6 pb-6 px-3 sm:px-4 overflow-y-auto">
          <form
            onSubmit={handleSaveTxn}
            className="w-full max-w-lg bg-white rounded-3xl px-4 sm:px-6 pb-5 pt-0 space-y-4 shadow-2xl max-h-[84vh] sm:max-h-[88vh] overflow-y-auto"
          >
            <div className="sticky top-0 z-10 bg-white pt-4 pb-3 -mx-4 sm:-mx-6 px-4 sm:px-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingTxnId ? 'Edit Accounting Entry' : 'New Accounting Entry'}
              </h3>
              <button
                type="button"
                onClick={() => setTxnModalOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['income', 'expense', 'transfer'] as AccTxnType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTxnType(t)}
                  className={`py-2 rounded-xl text-xs font-bold capitalize border cursor-pointer ${
                    txnType === t
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Amount ({currencySymbol}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={txnAmount}
                  onChange={(e) => setTxnAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={txnDate}
                  onChange={(e) => setTxnDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            {txnType !== 'transfer' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-700">Category *</label>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAddingInlineCat((v) => !v)}
                      className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                    >
                      {addingInlineCat ? 'Choose Existing' : '+ Add New'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTxnModalOpen(false);
                        setSubTab('masters');
                      }}
                      className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
                    >
                      Edit / Delete
                    </button>
                  </div>
                </div>
                {addingInlineCat ? (
                  <input
                    type="text"
                    required
                    value={txnCustomCategoryName}
                    onChange={(e) => setTxnCustomCategoryName(e.target.value)}
                    placeholder="Type new custom category name..."
                    className="w-full px-3 py-2.5 rounded-xl border border-teal-400 text-sm"
                  />
                ) : (
                  <select
                    value={txnCategoryId}
                    onChange={(e) => setTxnCategoryId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    <option value="">-- Select Category --</option>
                    {categories
                      .filter((c) => c.kind === (txnType === 'income' ? 'income' : 'expense'))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.icon} {c.name}
                        </option>
                      ))}
                  </select>
                )}
              </div>
            )}

            {txnType === 'expense' && activeLiabilityLoans.length > 0 && (
              <div
                className={`rounded-2xl border p-3 space-y-2 ${
                  isEmiCategorySelected
                    ? 'border-amber-300 bg-amber-50/90'
                    : 'border-slate-200 bg-slate-50/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-amber-950">
                    🏦 Pay Loan / EMI ({activeLiabilityLoans.length} Active Loans)
                  </label>
                  {txnLoanId && (
                    <button
                      type="button"
                      onClick={() => setTxnLoanId('')}
                      className="text-[11px] font-bold text-rose-700 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <select
                  value={txnLoanId}
                  onChange={(e) => handleSelectLoanForPayment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs sm:text-sm font-semibold text-slate-900"
                >
                  <option value="">-- Select Loan to Pay &amp; Auto-Deduct Balance (Optional) --</option>
                  {activeLiabilityLoans.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} • EMI {fmt(l.emiAmount || l.currentValue || 0)} • Bal {fmt(l.currentValue || l.amount || 0)}
                      {l.dueDate ? ` • Due ${l.dueDate}` : ''}
                    </option>
                  ))}
                </select>
                {txnLoanId && (
                  <p className="text-[11px] font-semibold text-emerald-800">
                    ✓ Saving will deduct this payment from the loan balance and advance the next due date by 1 month.
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    {txnType === 'transfer' ? 'From Bank / Cash' : 'Bank / Cash Account'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setAddingInlineBank((v) => !v)}
                    className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    {addingInlineBank ? 'Choose Existing' : '+ Add New'}
                  </button>
                </div>
                {addingInlineBank ? (
                  <div className="space-y-1.5 rounded-xl border border-teal-300 bg-teal-50/50 p-2">
                    <input
                      type="text"
                      required
                      value={txnNewBankName}
                      onChange={(e) => setTxnNewBankName(e.target.value)}
                      placeholder="Account name (e.g., Axis Bank, Cash)"
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={txnNewBankType}
                        onChange={(e) => {
                          const nextType = e.target.value as AccBankType;
                          setTxnNewBankType(nextType);
                          setTxnMode(nextType === 'cash' ? 'cash' : nextType === 'upi' ? 'upi' : 'bank');
                        }}
                        className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                      >
                        <option value="bank">Bank</option>
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                        <option value="wallet">Wallet</option>
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        value={txnNewBankOpening}
                        onChange={(e) => setTxnNewBankOpening(e.target.value)}
                        placeholder="Opening Bal"
                        className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                      />
                    </div>
                  </div>
                ) : (
                  <select
                    value={txnBankId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setTxnBankId(nextId);
                      const picked = banks.find((b) => b.id === nextId);
                      if (picked) {
                        setTxnMode(
                          picked.accountType === 'cash'
                            ? 'cash'
                            : picked.accountType === 'upi'
                            ? 'upi'
                            : 'bank'
                        );
                      }
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    {banks.length === 0 && <option value="">-- No accounts yet (click + Add New) --</option>}
                    {banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        [{b.accountType.toUpperCase()}] {b.bankName} ({fmt(b.closingBalance)})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {txnType === 'transfer' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">To Bank / Cash</label>
                  <select
                    value={txnToBankId}
                    onChange={(e) => setTxnToBankId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    {banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bankName}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={txnMode}
                    onChange={(e) => setTxnMode(e.target.value as AccPaymentMode)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
                  >
                    <option value="bank">Bank Transfer</option>
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="online">Online</option>
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={txnParty}
                onChange={(e) => setTxnParty(e.target.value)}
                placeholder="Party / Person (Optional)"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
              />
              <input
                type="text"
                value={txnDesc}
                onChange={(e) => setTxnDesc(e.target.value)}
                placeholder="Description / Notes (Optional)"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
              />
            </div>

            {txnType === 'expense' && (
              <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-3 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-violet-900">
                  <Repeat className="w-3.5 h-3.5" />
                  <span>Repeat Schedule &amp; Payment Reminder</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {t('acc.repeatFreq')}
                    </label>
                    <select
                      value={txnRepeatType}
                      onChange={(e) => setTxnRepeatType(e.target.value as AccTxnRepeatType)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                    >
                      {REPEAT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {txnRepeatType !== 'once' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {t('acc.repeatEnd')}
                      </label>
                      <input
                        type="date"
                        min={txnDate || undefined}
                        value={txnRepeatEndDate}
                        onChange={(e) => setTxnRepeatEndDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                      />
                    </div>
                  )}
                </div>

                {txnRepeatType === 'custom' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Repeat Every N Days
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={txnRepeatIntervalDays}
                      onChange={(e) => setTxnRepeatIntervalDays(e.target.value)}
                      className="w-full sm:w-40 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTxnModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                {busy ? t('common.saving') : t('acc.saveEntry')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ═════════════════════════════════════════════ */}
      {/* MODAL: ADD / EDIT INVESTMENT, LOAN, ASSET */}
      {/* ═════════════════════════════════════════════ */}
      {holdingModalOpen && (
        <div className="fixed inset-0 z-[70] bg-slate-950/60 backdrop-blur-xs flex items-start sm:items-center justify-center pt-14 sm:pt-6 pb-6 px-3 sm:px-4 overflow-y-auto">
          <form
            onSubmit={handleSaveHolding}
            className="w-full max-w-lg bg-white rounded-3xl px-4 sm:px-6 pb-5 pt-0 space-y-4 shadow-2xl max-h-[84vh] sm:max-h-[88vh] overflow-y-auto"
          >
            <div className="sticky top-0 z-10 bg-white pt-4 pb-3 -mx-4 sm:-mx-6 px-4 sm:px-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 capitalize">
                {editingHoldingId ? `Edit ${hType}` : `Add ${hType}`}
              </h3>
              <button
                type="button"
                onClick={() => setHoldingModalOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['investment', 'loan', 'asset'] as AccHoldingType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setHType(t);
                    setHDirection(t === 'loan' ? 'liability' : 'asset');
                  }}
                  className={`py-2 rounded-xl text-xs font-bold capitalize border cursor-pointer ${
                    hType === t
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {hType === 'loan' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHDirection('liability')}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    hDirection === 'liability'
                      ? 'bg-rose-700 text-white border-rose-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  Loan Taken (I Owe)
                </button>
                <button
                  type="button"
                  onClick={() => setHDirection('asset')}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    hDirection === 'asset'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  Loan Given (Receivable)
                </button>
              </div>
            )}

            <input
              type="text"
              required
              value={hName}
              onChange={(e) => setHName(e.target.value)}
              placeholder={
                hType === 'investment'
                  ? 'Investment Name (e.g., SBI Mutual Fund / FD)'
                  : hType === 'loan'
                  ? 'Loan Name (e.g., Home Loan / Personal Loan)'
                  : 'Asset Name (e.g., Residential Flat / Gold / Car)'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-700">Category</label>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setHAddingCat((v) => !v)}
                    className="text-[11px] font-bold text-teal-700 hover:underline cursor-pointer"
                  >
                    {hAddingCat ? 'Choose Existing' : '+ Add Custom'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHoldingModalOpen(false);
                      setSubTab('masters');
                    }}
                    className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
                  >
                    Edit / Delete
                  </button>
                </div>
              </div>
              {hAddingCat ? (
                <input
                  type="text"
                  value={hCustomCat}
                  onChange={(e) => setHCustomCat(e.target.value)}
                  placeholder="Type custom category..."
                  className="w-full px-3 py-2 rounded-xl border border-teal-400 text-sm"
                />
              ) : (
                <select
                  value={hCategoryName}
                  onChange={(e) => setHCategoryName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
                >
                  <option value="">-- Select Category --</option>
                  {categories
                    .filter((c) => c.kind === hType)
                    .map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {hType === 'loan' ? 'Total Loan Amount' : 'Invested / Purchase Cost'} *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={hAmount}
                  onChange={(e) => setHAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {hType === 'loan' ? 'Remaining Balance' : 'Current Market Value'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={hCurrentVal}
                  onChange={(e) => setHCurrentVal(e.target.value)}
                  placeholder="Auto if blank"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            {hType !== 'asset' && (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Rate %</label>
                  <input
                    type="number"
                    step="0.01"
                    value={hInterest}
                    onChange={(e) => setHInterest(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                    {hType === 'loan' ? 'Monthly EMI' : 'SIP / Return'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={hEmi}
                    onChange={(e) => setHEmi(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Paid So Far</label>
                  <input
                    type="number"
                    step="0.01"
                    value={hPaid}
                    onChange={(e) => setHPaid(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-0.5">Start / Buy Date</label>
                <input
                  type="date"
                  value={hStartDate}
                  onChange={(e) => setHStartDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                  {hType === 'loan' ? 'Next EMI / End Date' : 'Maturity Date'}
                </label>
                <input
                  type="date"
                  value={hDueDate}
                  onChange={(e) => setHDueDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select
                value={hBankId}
                onChange={(e) => setHBankId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
              >
                <option value="">-- Linked Bank (Optional) --</option>
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bankName}
                  </option>
                ))}
              </select>
              <select
                value={hStatus}
                onChange={(e) => setHStatus(e.target.value as 'active' | 'completed')}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
              >
                <option value="active">Active (Include in Balance Sheet)</option>
                <option value="completed">Closed / Sold</option>
              </select>
            </div>

            <input
              type="text"
              value={hNotes}
              onChange={(e) => setHNotes(e.target.value)}
              placeholder="Notes (Optional)"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setHoldingModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
