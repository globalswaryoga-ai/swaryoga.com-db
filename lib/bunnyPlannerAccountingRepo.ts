import crypto from 'crypto';
import type { InStatement } from '@libsql/client';
import { bunnyBatch, bunnyExecute } from '@/lib/bunnyDatabase';

export type AccBankType = 'bank' | 'cash' | 'wallet' | 'upi';
export type AccCategoryKind = 'income' | 'expense' | 'investment' | 'loan' | 'asset';
export type AccTxnType = 'income' | 'expense' | 'transfer';
export type AccTxnRepeatType = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
export type AccPaymentMode = 'bank' | 'cash' | 'upi' | 'card' | 'online';
export type AccHoldingType = 'investment' | 'loan' | 'asset';
export type AccHoldingDirection = 'asset' | 'liability';

export interface PlannerAccBank {
  id: string;
  userId: string;
  bankName: string;
  accountLabel: string;
  accountNumber: string;
  accountType: AccBankType;
  openingBalance: number;
  closingBalance: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlannerAccCategory {
  id: string;
  userId: string;
  kind: AccCategoryKind;
  name: string;
  icon: string;
  color: string;
  createdAt: string;
}

export interface PlannerAccTransaction {
  id: string;
  userId: string;
  txnType: AccTxnType;
  amount: number;
  date: string; // YYYY-MM-DD
  categoryId: string;
  categoryName: string;
  bankId: string;
  bankName: string;
  toBankId: string;
  toBankName: string;
  paymentMode: AccPaymentMode;
  partyName: string;
  description: string;
  repeatType?: AccTxnRepeatType;
  repeatIntervalDays?: number;
  repeatEndDate?: string;
  paidDates?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PlannerAccHolding {
  id: string;
  userId: string;
  holdingType: AccHoldingType;
  direction: AccHoldingDirection; // 'asset' for investment/asset/loan_given; 'liability' for loan_taken
  name: string;
  categoryName: string;
  amount: number; // Principal / purchase cost / loan total
  currentValue: number; // Current valuation or remaining loan balance
  interestRate: number;
  emiAmount: number;
  paidAmount: number;
  startDate: string;
  dueDate: string;
  bankId: string;
  bankName: string;
  status: 'active' | 'completed';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_STARTER_CATEGORIES: Array<{
  kind: AccCategoryKind;
  name: string;
  icon: string;
  color: string;
}> = [
  // Income
  { kind: 'income', name: 'Salary / Business', icon: '💼', color: '#059669' },
  { kind: 'income', name: 'Workshop / Consulting', icon: '🧘', color: '#0f766e' },
  { kind: 'income', name: 'Rent / Dividend / Interest', icon: '📈', color: '#2563eb' },
  { kind: 'income', name: 'Other Income', icon: '✨', color: '#10b981' },
  // Expense
  { kind: 'expense', name: 'Home & Groceries', icon: '🛒', color: '#ea580c' },
  { kind: 'expense', name: 'Rent & Electricity Bills', icon: '💡', color: '#d97706' },
  { kind: 'expense', name: 'Health & Medical', icon: '🏥', color: '#dc2626' },
  { kind: 'expense', name: 'Travel & Fuel', icon: '🚗', color: '#7c3aed' },
  { kind: 'expense', name: 'Family & Education', icon: '👨‍👩‍👧', color: '#db2777' },
  { kind: 'expense', name: 'EMI & Interest', icon: '💳', color: '#b91c1c' },
  { kind: 'expense', name: 'Other Expense', icon: '🧾', color: '#64748b' },
  // Investment
  { kind: 'investment', name: 'Fixed Deposit (FD)', icon: '🏦', color: '#0284c7' },
  { kind: 'investment', name: 'Mutual Funds / SIP', icon: '📊', color: '#059669' },
  { kind: 'investment', name: 'Gold / Bonds', icon: '🪙', color: '#ca8a04' },
  // Loan
  { kind: 'loan', name: 'Home / Property Loan', icon: '🏠', color: '#b91c1c' },
  { kind: 'loan', name: 'Vehicle / Personal Loan', icon: '🚘', color: '#ea580c' },
  { kind: 'loan', name: 'Friend / Family Loan', icon: '🤝', color: '#7c3aed' },
  // Asset
  { kind: 'asset', name: 'Property / Land / Home', icon: '🏡', color: '#0f766e' },
  { kind: 'asset', name: 'Vehicle / Machinery', icon: '🚙', color: '#2563eb' },
  { kind: 'asset', name: 'Gold / Electronics / Other', icon: '💎', color: '#d97706' },
];

let schemaReadyPromise: Promise<void> | null = null;

export async function ensureAccountingTables(): Promise<void> {
  if (schemaReadyPromise) return schemaReadyPromise;

  schemaReadyPromise = (async () => {
    const stmts: InStatement[] = [
      `CREATE TABLE IF NOT EXISTS lp_acc_banks_sql (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        bank_name TEXT NOT NULL,
        account_label TEXT NOT NULL DEFAULT '',
        account_number TEXT NOT NULL DEFAULT '',
        account_type TEXT NOT NULL DEFAULT 'bank',
        opening_balance REAL NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_lp_acc_banks_user ON lp_acc_banks_sql(user_id)`,

      `CREATE TABLE IF NOT EXISTS lp_acc_categories_sql (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        name TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT '📌',
        color TEXT NOT NULL DEFAULT '#0f766e',
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_lp_acc_cats_user ON lp_acc_categories_sql(user_id, kind)`,

      `CREATE TABLE IF NOT EXISTS lp_acc_txns_sql (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        txn_type TEXT NOT NULL,
        amount REAL NOT NULL,
        date TEXT NOT NULL,
        category_id TEXT NOT NULL DEFAULT '',
        category_name TEXT NOT NULL DEFAULT '',
        bank_id TEXT NOT NULL DEFAULT '',
        bank_name TEXT NOT NULL DEFAULT '',
        to_bank_id TEXT NOT NULL DEFAULT '',
        to_bank_name TEXT NOT NULL DEFAULT '',
        payment_mode TEXT NOT NULL DEFAULT 'bank',
        party_name TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        repeat_type TEXT NOT NULL DEFAULT 'once',
        repeat_interval_days INTEGER NOT NULL DEFAULT 1,
        repeat_end_date TEXT NOT NULL DEFAULT '',
        paid_dates_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_lp_acc_txns_user_date ON lp_acc_txns_sql(user_id, date)`,

      `CREATE TABLE IF NOT EXISTS lp_acc_holdings_sql (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        holding_type TEXT NOT NULL,
        direction TEXT NOT NULL DEFAULT 'asset',
        name TEXT NOT NULL,
        category_name TEXT NOT NULL DEFAULT '',
        amount REAL NOT NULL DEFAULT 0,
        current_value REAL NOT NULL DEFAULT 0,
        interest_rate REAL NOT NULL DEFAULT 0,
        emi_amount REAL NOT NULL DEFAULT 0,
        paid_amount REAL NOT NULL DEFAULT 0,
        start_date TEXT NOT NULL DEFAULT '',
        due_date TEXT NOT NULL DEFAULT '',
        bank_id TEXT NOT NULL DEFAULT '',
        bank_name TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_lp_acc_holdings_user ON lp_acc_holdings_sql(user_id, holding_type)`,

      `CREATE TABLE IF NOT EXISTS lp_acc_seed_flags_sql (
        user_id TEXT PRIMARY KEY,
        seeded_at TEXT NOT NULL
      )`,
    ];

    await bunnyBatch(stmts);

    const migrationCols = [
      `ALTER TABLE lp_acc_txns_sql ADD COLUMN repeat_type TEXT NOT NULL DEFAULT 'once'`,
      `ALTER TABLE lp_acc_txns_sql ADD COLUMN repeat_interval_days INTEGER NOT NULL DEFAULT 1`,
      `ALTER TABLE lp_acc_txns_sql ADD COLUMN repeat_end_date TEXT NOT NULL DEFAULT ''`,
      `ALTER TABLE lp_acc_txns_sql ADD COLUMN paid_dates_json TEXT NOT NULL DEFAULT '[]'`,
    ];
    for (const sql of migrationCols) {
      try {
        await bunnyExecute({ sql, args: [] });
      } catch {
        // Column already exists on upgraded databases
      }
    }
  })().catch((err) => {
    schemaReadyPromise = null;
    throw err;
  });

  return schemaReadyPromise;
}

async function seedStarterDefaultsIfEmpty(userId: string): Promise<void> {
  const [seedFlagRes, catCountRes, bankCountRes] = await Promise.all([
    bunnyExecute({
      sql: `SELECT user_id FROM lp_acc_seed_flags_sql WHERE user_id = ? LIMIT 1`,
      args: [userId],
    }),
    bunnyExecute({
      sql: `SELECT COUNT(*) AS cnt FROM lp_acc_categories_sql WHERE user_id = ?`,
      args: [userId],
    }),
    bunnyExecute({
      sql: `SELECT COUNT(*) AS cnt FROM lp_acc_banks_sql WHERE user_id = ?`,
      args: [userId],
    }),
  ]);

  const now = new Date().toISOString();
  const stmts: InStatement[] = [];
  const alreadySeeded = Boolean(seedFlagRes.rows?.[0]);

  if (!alreadySeeded && Number(catCountRes.rows?.[0]?.cnt || 0) === 0) {
    for (const c of DEFAULT_STARTER_CATEGORIES) {
      stmts.push({
        sql: `INSERT INTO lp_acc_categories_sql (id, user_id, kind, name, icon, color, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [`lpcat_${crypto.randomUUID()}`, userId, c.kind, c.name, c.icon, c.color, now],
      });
    }
  }
  if (!alreadySeeded) {
    stmts.push({
      sql: `INSERT OR IGNORE INTO lp_acc_seed_flags_sql (user_id, seeded_at) VALUES (?, ?)`,
      args: [userId, now],
    });
  }

  if (Number(bankCountRes.rows?.[0]?.cnt || 0) === 0) {
    stmts.push({
      sql: `INSERT INTO lp_acc_banks_sql (id, user_id, bank_name, account_label, account_number, account_type, opening_balance, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        `lpbnk_${crypto.randomUUID()}`,
        userId,
        'Cash in Hand',
        'Personal Wallet / Cash',
        '',
        'cash',
        0,
        'Default cash wallet',
        now,
        now,
      ],
    });
  }

  if (stmts.length > 0) {
    await bunnyBatch(stmts);
  }
}

export async function getAccountingSnapshot(userId: string): Promise<{
  banks: PlannerAccBank[];
  categories: PlannerAccCategory[];
  transactions: PlannerAccTransaction[];
  holdings: PlannerAccHolding[];
}> {
  await ensureAccountingTables();
  await seedStarterDefaultsIfEmpty(userId);

  const [banksRes, catsRes, txnsRes, holdingsRes] = await Promise.all([
    bunnyExecute({
      sql: `SELECT * FROM lp_acc_banks_sql WHERE user_id = ? ORDER BY created_at ASC`,
      args: [userId],
    }),
    bunnyExecute({
      sql: `SELECT * FROM lp_acc_categories_sql WHERE user_id = ? ORDER BY kind ASC, created_at ASC`,
      args: [userId],
    }),
    bunnyExecute({
      sql: `SELECT * FROM lp_acc_txns_sql WHERE user_id = ? ORDER BY date DESC, created_at DESC`,
      args: [userId],
    }),
    bunnyExecute({
      sql: `SELECT * FROM lp_acc_holdings_sql WHERE user_id = ? ORDER BY created_at DESC`,
      args: [userId],
    }),
  ]);

  const transactions: PlannerAccTransaction[] = (txnsRes.rows || []).map((r: any) => {
    let parsedPaidDates: string[] = [];
    if (r.paid_dates_json) {
      try {
        const parsed = JSON.parse(String(r.paid_dates_json));
        if (Array.isArray(parsed)) parsedPaidDates = parsed.map(String);
      } catch {}
    }
    return {
      id: String(r.id),
      userId: String(r.user_id),
      txnType: (r.txn_type || 'expense') as AccTxnType,
      amount: Number(r.amount || 0),
      date: String(r.date || ''),
      categoryId: String(r.category_id || ''),
      categoryName: String(r.category_name || ''),
      bankId: String(r.bank_id || ''),
      bankName: String(r.bank_name || ''),
      toBankId: String(r.to_bank_id || ''),
      toBankName: String(r.to_bank_name || ''),
      paymentMode: (r.payment_mode || 'bank') as AccPaymentMode,
      partyName: String(r.party_name || ''),
      description: String(r.description || ''),
      repeatType: (r.repeat_type || 'once') as AccTxnRepeatType,
      repeatIntervalDays: Math.max(1, Number(r.repeat_interval_days || 1)),
      repeatEndDate: String(r.repeat_end_date || ''),
      paidDates: parsedPaidDates,
      createdAt: String(r.created_at || ''),
      updatedAt: String(r.updated_at || ''),
    };
  });

  // Compute live closing balances from opening balance + transactions
  const deltaByBank = new Map<string, number>();
  for (const t of transactions) {
    if (t.txnType === 'income' && t.bankId) {
      deltaByBank.set(t.bankId, (deltaByBank.get(t.bankId) || 0) + t.amount);
    } else if (t.txnType === 'expense' && t.bankId) {
      deltaByBank.set(t.bankId, (deltaByBank.get(t.bankId) || 0) - t.amount);
    } else if (t.txnType === 'transfer') {
      if (t.bankId) deltaByBank.set(t.bankId, (deltaByBank.get(t.bankId) || 0) - t.amount);
      if (t.toBankId) deltaByBank.set(t.toBankId, (deltaByBank.get(t.toBankId) || 0) + t.amount);
    }
  }

  const banks: PlannerAccBank[] = (banksRes.rows || []).map((r: any) => {
    const id = String(r.id);
    const opening = Number(r.opening_balance || 0);
    const closing = opening + (deltaByBank.get(id) || 0);
    return {
      id,
      userId: String(r.user_id),
      bankName: String(r.bank_name || ''),
      accountLabel: String(r.account_label || ''),
      accountNumber: String(r.account_number || ''),
      accountType: (r.account_type || 'bank') as AccBankType,
      openingBalance: opening,
      closingBalance: closing,
      notes: String(r.notes || ''),
      createdAt: String(r.created_at || ''),
      updatedAt: String(r.updated_at || ''),
    };
  });

  const categories: PlannerAccCategory[] = (catsRes.rows || []).map((r: any) => ({
    id: String(r.id),
    userId: String(r.user_id),
    kind: (r.kind || 'expense') as AccCategoryKind,
    name: String(r.name || ''),
    icon: String(r.icon || '📌'),
    color: String(r.color || '#0f766e'),
    createdAt: String(r.created_at || ''),
  }));

  const holdings: PlannerAccHolding[] = (holdingsRes.rows || []).map((r: any) => ({
    id: String(r.id),
    userId: String(r.user_id),
    holdingType: (r.holding_type || 'asset') as AccHoldingType,
    direction: (r.direction || 'asset') as AccHoldingDirection,
    name: String(r.name || ''),
    categoryName: String(r.category_name || ''),
    amount: Number(r.amount || 0),
    currentValue: Number(r.current_value || 0),
    interestRate: Number(r.interest_rate || 0),
    emiAmount: Number(r.emi_amount || 0),
    paidAmount: Number(r.paid_amount || 0),
    startDate: String(r.start_date || ''),
    dueDate: String(r.due_date || ''),
    bankId: String(r.bank_id || ''),
    bankName: String(r.bank_name || ''),
    status: r.status === 'completed' ? 'completed' : 'active',
    notes: String(r.notes || ''),
    createdAt: String(r.created_at || ''),
    updatedAt: String(r.updated_at || ''),
  }));

  return { banks, categories, transactions, holdings };
}

export async function saveAccBank(
  userId: string,
  input: {
    id?: string;
    bankName: string;
    accountLabel?: string;
    accountNumber?: string;
    accountType?: AccBankType;
    openingBalance?: number;
    notes?: string;
  }
): Promise<string> {
  await ensureAccountingTables();
  const now = new Date().toISOString();
  const id = input.id?.trim() || `lpbnk_${crypto.randomUUID()}`;

  if (input.id?.trim()) {
    await bunnyExecute({
      sql: `UPDATE lp_acc_banks_sql
            SET bank_name = ?, account_label = ?, account_number = ?, account_type = ?, opening_balance = ?, notes = ?, updated_at = ?
            WHERE id = ? AND user_id = ?`,
      args: [
        input.bankName.trim(),
        (input.accountLabel || '').trim(),
        (input.accountNumber || '').trim(),
        input.accountType || 'bank',
        Number(input.openingBalance || 0),
        (input.notes || '').trim(),
        now,
        id,
        userId,
      ],
    });
  } else {
    await bunnyExecute({
      sql: `INSERT INTO lp_acc_banks_sql (id, user_id, bank_name, account_label, account_number, account_type, opening_balance, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        userId,
        input.bankName.trim(),
        (input.accountLabel || '').trim(),
        (input.accountNumber || '').trim(),
        input.accountType || 'bank',
        Number(input.openingBalance || 0),
        (input.notes || '').trim(),
        now,
        now,
      ],
    });
  }
  return id;
}

export async function saveAccCategory(
  userId: string,
  input: { id?: string; kind: AccCategoryKind; name: string; icon?: string; color?: string }
): Promise<string> {
  await ensureAccountingTables();
  const now = new Date().toISOString();
  const id = input.id?.trim() || `lpcat_${crypto.randomUUID()}`;

  if (input.id?.trim()) {
    await bunnyExecute({
      sql: `UPDATE lp_acc_categories_sql SET kind = ?, name = ?, icon = ?, color = ? WHERE id = ? AND user_id = ?`,
      args: [
        input.kind,
        input.name.trim(),
        (input.icon || '📌').trim(),
        (input.color || '#0f766e').trim(),
        id,
        userId,
      ],
    });
  } else {
    await bunnyExecute({
      sql: `INSERT INTO lp_acc_categories_sql (id, user_id, kind, name, icon, color, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        userId,
        input.kind,
        input.name.trim(),
        (input.icon || '📌').trim(),
        (input.color || '#0f766e').trim(),
        now,
      ],
    });
  }
  return id;
}

export async function saveAccTransaction(
  userId: string,
  input: {
    id?: string;
    txnType: AccTxnType;
    amount: number;
    date: string;
    categoryId?: string;
    categoryName?: string;
    bankId?: string;
    bankName?: string;
    toBankId?: string;
    toBankName?: string;
    paymentMode?: AccPaymentMode;
    partyName?: string;
    description?: string;
    repeatType?: AccTxnRepeatType;
    repeatIntervalDays?: number;
    repeatEndDate?: string;
    paidDates?: string[];
  }
): Promise<string> {
  await ensureAccountingTables();
  const now = new Date().toISOString();
  const id = input.id?.trim() || `lptxn_${crypto.randomUUID()}`;
  const repeatType: AccTxnRepeatType = input.txnType === 'expense' ? input.repeatType || 'once' : 'once';
  const repeatIntervalDays = Math.max(1, Number(input.repeatIntervalDays || 1));
  const repeatEndDate = input.txnType === 'expense' && repeatType !== 'once' ? (input.repeatEndDate || '').trim() : '';
  const paidDatesJson = JSON.stringify(Array.isArray(input.paidDates) ? input.paidDates : []);

  if (input.id?.trim()) {
    await bunnyExecute({
      sql: `UPDATE lp_acc_txns_sql
            SET txn_type = ?, amount = ?, date = ?, category_id = ?, category_name = ?, bank_id = ?, bank_name = ?, to_bank_id = ?, to_bank_name = ?, payment_mode = ?, party_name = ?, description = ?, repeat_type = ?, repeat_interval_days = ?, repeat_end_date = ?, paid_dates_json = ?, updated_at = ?
            WHERE id = ? AND user_id = ?`,
      args: [
        input.txnType,
        Number(input.amount || 0),
        input.date,
        (input.categoryId || '').trim(),
        (input.categoryName || '').trim(),
        (input.bankId || '').trim(),
        (input.bankName || '').trim(),
        (input.toBankId || '').trim(),
        (input.toBankName || '').trim(),
        input.paymentMode || 'bank',
        (input.partyName || '').trim(),
        (input.description || '').trim(),
        repeatType,
        repeatIntervalDays,
        repeatEndDate,
        paidDatesJson,
        now,
        id,
        userId,
      ],
    });
  } else {
    await bunnyExecute({
      sql: `INSERT INTO lp_acc_txns_sql (id, user_id, txn_type, amount, date, category_id, category_name, bank_id, bank_name, to_bank_id, to_bank_name, payment_mode, party_name, description, repeat_type, repeat_interval_days, repeat_end_date, paid_dates_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        userId,
        input.txnType,
        Number(input.amount || 0),
        input.date,
        (input.categoryId || '').trim(),
        (input.categoryName || '').trim(),
        (input.bankId || '').trim(),
        (input.bankName || '').trim(),
        (input.toBankId || '').trim(),
        (input.toBankName || '').trim(),
        input.paymentMode || 'bank',
        (input.partyName || '').trim(),
        (input.description || '').trim(),
        repeatType,
        repeatIntervalDays,
        repeatEndDate,
        paidDatesJson,
        now,
        now,
      ],
    });
  }
  return id;
}

export async function saveAccHolding(
  userId: string,
  input: {
    id?: string;
    holdingType: AccHoldingType;
    direction?: AccHoldingDirection;
    name: string;
    categoryName?: string;
    amount: number;
    currentValue?: number;
    interestRate?: number;
    emiAmount?: number;
    paidAmount?: number;
    startDate?: string;
    dueDate?: string;
    bankId?: string;
    bankName?: string;
    status?: 'active' | 'completed';
    notes?: string;
  }
): Promise<string> {
  await ensureAccountingTables();
  const now = new Date().toISOString();
  const id = input.id?.trim() || `lphld_${crypto.randomUUID()}`;
  const direction: AccHoldingDirection =
    input.direction || (input.holdingType === 'loan' ? 'liability' : 'asset');
  const currentVal =
    input.currentValue !== undefined ? Number(input.currentValue) : Number(input.amount || 0);

  if (input.id?.trim()) {
    await bunnyExecute({
      sql: `UPDATE lp_acc_holdings_sql
            SET holding_type = ?, direction = ?, name = ?, category_name = ?, amount = ?, current_value = ?, interest_rate = ?, emi_amount = ?, paid_amount = ?, start_date = ?, due_date = ?, bank_id = ?, bank_name = ?, status = ?, notes = ?, updated_at = ?
            WHERE id = ? AND user_id = ?`,
      args: [
        input.holdingType,
        direction,
        input.name.trim(),
        (input.categoryName || '').trim(),
        Number(input.amount || 0),
        currentVal,
        Number(input.interestRate || 0),
        Number(input.emiAmount || 0),
        Number(input.paidAmount || 0),
        (input.startDate || '').trim(),
        (input.dueDate || '').trim(),
        (input.bankId || '').trim(),
        (input.bankName || '').trim(),
        input.status === 'completed' ? 'completed' : 'active',
        (input.notes || '').trim(),
        now,
        id,
        userId,
      ],
    });
  } else {
    await bunnyExecute({
      sql: `INSERT INTO lp_acc_holdings_sql (id, user_id, holding_type, direction, name, category_name, amount, current_value, interest_rate, emi_amount, paid_amount, start_date, due_date, bank_id, bank_name, status, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        userId,
        input.holdingType,
        direction,
        input.name.trim(),
        (input.categoryName || '').trim(),
        Number(input.amount || 0),
        currentVal,
        Number(input.interestRate || 0),
        Number(input.emiAmount || 0),
        Number(input.paidAmount || 0),
        (input.startDate || '').trim(),
        (input.dueDate || '').trim(),
        (input.bankId || '').trim(),
        (input.bankName || '').trim(),
        input.status === 'completed' ? 'completed' : 'active',
        (input.notes || '').trim(),
        now,
        now,
      ],
    });
  }
  return id;
}

export async function deleteAccEntity(
  userId: string,
  entity: 'bank' | 'category' | 'transaction' | 'holding',
  id: string
): Promise<boolean> {
  await ensureAccountingTables();
  const tableMap: Record<string, string> = {
    bank: 'lp_acc_banks_sql',
    category: 'lp_acc_categories_sql',
    transaction: 'lp_acc_txns_sql',
    holding: 'lp_acc_holdings_sql',
  };
  const table = tableMap[entity];
  if (!table) return false;
  await bunnyExecute({
    sql: `DELETE FROM ${table} WHERE id = ? AND user_id = ?`,
    args: [id, userId],
  });
  return true;
}
