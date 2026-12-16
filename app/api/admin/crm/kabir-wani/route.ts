import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/crm-handlers';
import {
  bulkImportKabirVerses,
  createKabirVerse,
  createOrUpdateCustomCategory,
  deleteKabirVerse,
  listKabirCategories,
  listKabirVerses,
  seedDefaultKabirWaniIfEmpty,
  updateKabirVerse,
} from '@/lib/bunnyKabirWaniRepository';
import {
  KABIR_BOOKS,
  type KabirBookKey,
  type KabirCategoryKey,
  type KabirVerseInput,
} from '@/lib/kabirWaniConstants';

export const dynamic = 'force-dynamic';

function checkCrmAdmin(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return false;
  const decoded = verifyToken(authHeader.slice(7).trim());
  if (!decoded) return false;
  return Boolean(isSuperAdmin(decoded) || decoded.isAdmin);
}

const VALID_BOOKS = new Set<string>(['sakhi', 'ramaini', 'shabad']);

export async function GET(request: NextRequest) {
  try {
    if (!checkCrmAdmin(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const book = searchParams.get('book');
    const category = searchParams.get('category');
    const search = searchParams.get('search');

    const [all, categories] = await Promise.all([listKabirVerses(), listKabirCategories()]);

    let verses = all;
    if (book && book !== 'all') {
      verses = verses.filter((v) => v.book === book);
    }
    if (category && category !== 'all') {
      verses = verses.filter((v) => v.category === category);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      verses = verses.filter(
        (x) =>
          x.originalText.toLowerCase().includes(q) ||
          x.headingHi.toLowerCase().includes(q) ||
          x.headingEn.toLowerCase().includes(q) ||
          x.meaningHi.toLowerCase().includes(q) ||
          x.meaningEn.toLowerCase().includes(q) ||
          (x.reference || '').toLowerCase().includes(q) ||
          String(x.shlokNumber).includes(q)
      );
    }

    const countsByBook: Record<string, number> = { sakhi: 0, ramaini: 0, shabad: 0 };
    const countsByCategory: Record<string, number> = {};
    for (const v of all) {
      countsByBook[v.book] = (countsByBook[v.book] || 0) + 1;
      if (!book || book === 'all' || v.book === book) {
        countsByCategory[v.category] = (countsByCategory[v.category] || 0) + 1;
      }
    }

    return NextResponse.json({
      success: true,
      books: KABIR_BOOKS,
      categories,
      countsByBook,
      countsByCategory,
      total: all.length,
      verses,
    });
  } catch (error: any) {
    console.error('[CRM KabirWani GET error]:', error);
    return NextResponse.json({ error: error?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!checkCrmAdmin(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    if (body?.action === 'seed_defaults') {
      const seeded = await seedDefaultKabirWaniIfEmpty(true);
      return NextResponse.json({ success: true, seeded });
    }

    if (body?.action === 'create_category') {
      const titleHi = String(body?.titleHi || '').trim();
      const titleEn = String(body?.titleEn || '').trim();
      if (!titleHi && !titleEn) {
        return NextResponse.json({ error: 'Category name (Hindi or English) is required' }, { status: 400 });
      }
      const category = await createOrUpdateCustomCategory({
        key: body?.key,
        titleHi: titleHi || titleEn,
        titleEn: titleEn || titleHi,
        descriptionHi: body?.descriptionHi,
        descriptionEn: body?.descriptionEn,
        doSummaryHi: body?.doSummaryHi,
        doSummaryEn: body?.doSummaryEn,
        dontSummaryHi: body?.dontSummaryHi,
        dontSummaryEn: body?.dontSummaryEn,
      });
      return NextResponse.json({ success: true, category }, { status: 201 });
    }

    const categories = await listKabirCategories();
    const validCategories = new Set<string>(categories.map((c) => c.key));

    if (body?.action === 'bulk_import' && Array.isArray(body?.items)) {
      const sanitized: KabirVerseInput[] = body.items
        .filter((x: any) => x && typeof x.originalText === 'string' && x.originalText.trim())
        .map((x: any) => ({
          book: (VALID_BOOKS.has(x.book) ? x.book : body.defaultBook || 'sakhi') as KabirBookKey,
          shlokNumber: Number(x.shlokNumber) || 1,
          category: (validCategories.has(x.category) ? x.category : body.defaultCategory || 'living') as KabirCategoryKey,
          headingHi: String(x.headingHi || '').trim(),
          headingEn: String(x.headingEn || '').trim(),
          reference: String(x.reference || ''),
          originalText: String(x.originalText || '').trim(),
          meaningHi: String(x.meaningHi || '').trim(),
          meaningEn: String(x.meaningEn || '').trim(),
          doHi: String(x.doHi || ''),
          dontHi: String(x.dontHi || ''),
          doEn: String(x.doEn || ''),
          dontEn: String(x.dontEn || ''),
          isPublished: x.isPublished !== false,
        }));

      const count = await bulkImportKabirVerses(sanitized);
      return NextResponse.json({ success: true, imported: count }, { status: 201 });
    }

    const book = String(body?.book || '') as KabirBookKey;
    const category = String(body?.category || '').trim() as KabirCategoryKey;
    if (!VALID_BOOKS.has(book)) {
      return NextResponse.json({ error: 'Valid book (sakhi, ramaini, shabad) is required' }, { status: 400 });
    }
    if (!category || !validCategories.has(category)) {
      return NextResponse.json({ error: 'Valid category is required' }, { status: 400 });
    }
    if (!String(body?.originalText || '').trim()) {
      return NextResponse.json({ error: 'Original verse/doha text is required' }, { status: 400 });
    }

    const created = await createKabirVerse({
      book,
      shlokNumber: Number(body?.shlokNumber) || 1,
      category,
      headingHi: String(body?.headingHi || '').trim(),
      headingEn: String(body?.headingEn || '').trim(),
      reference: body?.reference || '',
      originalText: String(body.originalText).trim(),
      meaningHi: String(body?.meaningHi || '').trim(),
      meaningEn: String(body?.meaningEn || '').trim(),
      doHi: String(body?.doHi || ''),
      dontHi: String(body?.dontHi || ''),
      doEn: String(body?.doEn || ''),
      dontEn: String(body?.dontEn || ''),
      isPublished: body?.isPublished !== false,
    });

    return NextResponse.json({ success: true, verse: created }, { status: 201 });
  } catch (error: any) {
    console.error('[CRM KabirWani POST error]:', error);
    return NextResponse.json({ error: error?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    if (!checkCrmAdmin(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const id = String(body?.id || body?._id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Verse ID is required' }, { status: 400 });
    }

    const categories = await listKabirCategories();
    const validCategories = new Set<string>(categories.map((c) => c.key));

    if (body.book !== undefined && !VALID_BOOKS.has(body.book)) {
      return NextResponse.json({ error: 'Invalid book' }, { status: 400 });
    }
    if (body.category !== undefined && !validCategories.has(body.category)) {
      return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
    }

    const updated = await updateKabirVerse(id, body);
    if (!updated) {
      return NextResponse.json({ error: 'Verse not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, verse: updated });
  } catch (error: any) {
    console.error('[CRM KabirWani PUT error]:', error);
    return NextResponse.json({ error: error?.message || 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!checkCrmAdmin(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Verse id query param required' }, { status: 400 });
    }

    const deleted = await deleteKabirVerse(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Verse not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[CRM KabirWani DELETE error]:', error);
    return NextResponse.json({ error: error?.message || 'Internal server error' }, { status: 500 });
  }
}
