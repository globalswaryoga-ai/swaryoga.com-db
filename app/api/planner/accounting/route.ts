import { NextRequest, NextResponse } from 'next/server';
import {
  deleteAccEntity,
  getAccountingSnapshot,
  saveAccBank,
  saveAccCategory,
  saveAccHolding,
  saveAccTransaction,
  type AccBankType,
  type AccCategoryKind,
  type AccHoldingDirection,
  type AccHoldingType,
  type AccPaymentMode,
  type AccTxnRepeatType,
  type AccTxnType,
} from '@/lib/bunnyPlannerAccountingRepo';
import { getAuthedPlannerUser } from '@/lib/plannerAuth';

export const dynamic = 'force-dynamic';

const VALID_ENTITIES = new Set(['bank', 'category', 'transaction', 'holding']);
const VALID_CAT_KINDS = new Set<AccCategoryKind>(['income', 'expense', 'investment', 'loan', 'asset']);
const VALID_TXN_TYPES = new Set<AccTxnType>(['income', 'expense', 'transfer']);
const VALID_HOLDING_TYPES = new Set<AccHoldingType>(['investment', 'loan', 'asset']);

export async function GET(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  try {
    const snapshot = await getAccountingSnapshot(authed.userId);
    return NextResponse.json({ success: true, ...snapshot });
  } catch (err: any) {
    console.error('[Planner Accounting GET]:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load accounts' }, { status: 500 });
  }
}

async function handleSave(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const entity = String(body?.entity || '').trim();
    if (!VALID_ENTITIES.has(entity)) {
      return NextResponse.json({ success: false, error: 'Invalid accounting entity' }, { status: 400 });
    }

    let id = '';

    if (entity === 'bank') {
      const bankName = String(body?.bankName || '').trim();
      if (!bankName) {
        return NextResponse.json({ success: false, error: 'Bank / account name is required.' }, { status: 400 });
      }
      id = await saveAccBank(authed.userId, {
        id: body?.id,
        bankName,
        accountLabel: body?.accountLabel,
        accountNumber: body?.accountNumber,
        accountType: (body?.accountType || 'bank') as AccBankType,
        openingBalance: Number(body?.openingBalance || 0),
        notes: body?.notes,
      });
    } else if (entity === 'category') {
      const name = String(body?.name || '').trim();
      const kind = String(body?.kind || 'expense') as AccCategoryKind;
      if (!name || !VALID_CAT_KINDS.has(kind)) {
        return NextResponse.json({ success: false, error: 'Valid category kind and name are required.' }, { status: 400 });
      }
      id = await saveAccCategory(authed.userId, {
        id: body?.id,
        kind,
        name,
        icon: body?.icon,
        color: body?.color,
      });
    } else if (entity === 'transaction') {
      const txnType = String(body?.txnType || 'expense') as AccTxnType;
      const amount = Number(body?.amount || 0);
      const date = String(body?.date || '').trim();
      if (!VALID_TXN_TYPES.has(txnType) || !(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return NextResponse.json(
          { success: false, error: 'Valid type, positive amount, and date (YYYY-MM-DD) are required.' },
          { status: 400 }
        );
      }
      id = await saveAccTransaction(authed.userId, {
        id: body?.id,
        txnType,
        amount,
        date,
        categoryId: body?.categoryId,
        categoryName: body?.categoryName,
        bankId: body?.bankId,
        bankName: body?.bankName,
        toBankId: body?.toBankId,
        toBankName: body?.toBankName,
        paymentMode: (body?.paymentMode || 'bank') as AccPaymentMode,
        partyName: body?.partyName,
        description: body?.description,
        repeatType: (body?.repeatType || 'once') as AccTxnRepeatType,
        repeatIntervalDays: body?.repeatIntervalDays,
        repeatEndDate: body?.repeatEndDate,
        paidDates: Array.isArray(body?.paidDates) ? body.paidDates : undefined,
      });
    } else if (entity === 'holding') {
      const holdingType = String(body?.holdingType || 'asset') as AccHoldingType;
      const name = String(body?.name || '').trim();
      const amount = Number(body?.amount || 0);
      if (!VALID_HOLDING_TYPES.has(holdingType) || !name || amount < 0) {
        return NextResponse.json(
          { success: false, error: 'Valid type, name, and non-negative amount are required.' },
          { status: 400 }
        );
      }
      id = await saveAccHolding(authed.userId, {
        id: body?.id,
        holdingType,
        direction: body?.direction as AccHoldingDirection | undefined,
        name,
        categoryName: body?.categoryName,
        amount,
        currentValue: body?.currentValue !== undefined ? Number(body.currentValue) : undefined,
        interestRate: Number(body?.interestRate || 0),
        emiAmount: Number(body?.emiAmount || 0),
        paidAmount: Number(body?.paidAmount || 0),
        startDate: body?.startDate,
        dueDate: body?.dueDate,
        bankId: body?.bankId,
        bankName: body?.bankName,
        status: body?.status === 'completed' ? 'completed' : 'active',
        notes: body?.notes,
      });
    }

    const snapshot = await getAccountingSnapshot(authed.userId);
    return NextResponse.json({ success: true, id, ...snapshot }, { status: body?.id ? 200 : 201 });
  } catch (err: any) {
    console.error('[Planner Accounting Save]:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Save failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  return handleSave(req);
}

export async function PUT(req: NextRequest) {
  return handleSave(req);
}

export async function DELETE(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

  const entity = (req.nextUrl.searchParams.get('entity') || '').trim() as
    | 'bank'
    | 'category'
    | 'transaction'
    | 'holding';
  const id = (req.nextUrl.searchParams.get('id') || '').trim();

  if (!VALID_ENTITIES.has(entity) || !id) {
    return NextResponse.json({ success: false, error: 'Valid entity and id are required.' }, { status: 400 });
  }

  try {
    await deleteAccEntity(authed.userId, entity, id);
    const snapshot = await getAccountingSnapshot(authed.userId);
    return NextResponse.json({ success: true, ...snapshot });
  } catch (err: any) {
    console.error('[Planner Accounting DELETE]:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Delete failed' }, { status: 500 });
  }
}
