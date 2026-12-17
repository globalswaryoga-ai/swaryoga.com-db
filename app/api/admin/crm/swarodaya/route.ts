import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/crm-handlers';
import {
  bulkImportSwarodayaVerses,
  createOrUpdateSwarodayaCategory,
  createSwarodayaVerse,
  deleteSwarodayaVerse,
  listSwarodayaCategories,
  listSwarodayaVerses,
  seedDefaultSwarodayaIfEmpty,
  updateSwarodayaVerse,
} from '@/lib/bunnySwarodayaRepository';
import {
  SWARODAYA_CHAPTERS,
  type SwarodayaCategoryKey,
  type SwarodayaChapterKey,
  type SwarodayaVerseInput,
} from '@/lib/swarodayaConstants';

export const dynamic = 'force-dynamic';

function checkCrmAdmin(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return false;
  const decoded = verifyToken(authHeader.slice(7).trim());
  if (!decoded) return false;
  return Boolean(isSuperAdmin(decoded) || decoded.isAdmin);
}

const VALID_CHAPTERS = new Set<string>(SWARODAYA_CHAPTERS.map((c) => c.key));

export async function GET(request: NextRequest) {
  try {
    if (!checkCrmAdmin(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const chapter = searchParams.get('chapter');
    const category = searchParams.get('category');
    const search = searchParams.get('search');

    const [all, categories] = await Promise.all([listSwarodayaVerses(), listSwarodayaCategories()]);

    let verses = all;
    if (chapter && chapter !== 'all') {
      verses = verses.filter((v) => v.chapter === chapter);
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

    const countsByChapter: Record<string, number> = {};
    for (const ch of SWARODAYA_CHAPTERS) countsByChapter[ch.key] = 0;

    const countsByCategory: Record<string, number> = {};
    for (const v of all) {
      countsByChapter[v.chapter] = (countsByChapter[v.chapter] || 0) + 1;
      if (!chapter || chapter === 'all' || v.chapter === chapter) {
        countsByCategory[v.category] = (countsByCategory[v.category] || 0) + 1;
      }
    }

    return NextResponse.json({
      success: true,
      chapters: SWARODAYA_CHAPTERS,
      categories,
      countsByChapter,
      countsByCategory,
      total: all.length,
      verses,
    });
  } catch (error: any) {
    console.error('[CRM Swarodaya GET error]:', error);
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
      const seeded = await seedDefaultSwarodayaIfEmpty(true);
      return NextResponse.json({ success: true, seeded });
    }

    if (body?.action === 'create_category') {
      const titleHi = String(body?.titleHi || '').trim();
      const titleEn = String(body?.titleEn || '').trim();
      if (!titleHi && !titleEn) {
        return NextResponse.json({ error: 'Category name (Hindi or English) is required' }, { status: 400 });
      }
      const category = await createOrUpdateSwarodayaCategory({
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

    const categories = await listSwarodayaCategories();
    const validCategories = new Set<string>(categories.map((c) => c.key));

    if (body?.action === 'bulk_import' && Array.isArray(body?.items)) {
      const sanitized: SwarodayaVerseInput[] = body.items
        .filter((x: any) => x && typeof x.originalText === 'string' && x.originalText.trim())
        .map((x: any) => ({
          chapter: (VALID_CHAPTERS.has(x.chapter) ? x.chapter : body.defaultChapter || 'swara') as SwarodayaChapterKey,
          shlokNumber: Number(x.shlokNumber) || 1,
          category: (validCategories.has(x.category) ? x.category : body.defaultCategory || 'daily_karma') as SwarodayaCategoryKey,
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

      const count = await bulkImportSwarodayaVerses(sanitized);
      return NextResponse.json({ success: true, imported: count }, { status: 201 });
    }

    const chapter = String(body?.chapter || '') as SwarodayaChapterKey;
    const category = String(body?.category || '').trim() as SwarodayaCategoryKey;
    if (!VALID_CHAPTERS.has(chapter)) {
      return NextResponse.json({ error: 'Valid Swarodaya chapter is required' }, { status: 400 });
    }
    if (!category || !validCategories.has(category)) {
      return NextResponse.json({ error: 'Valid category is required' }, { status: 400 });
    }
    if (!String(body?.originalText || '').trim()) {
      return NextResponse.json({ error: 'Original shlok text is required' }, { status: 400 });
    }

    const created = await createSwarodayaVerse({
      chapter,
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
    console.error('[CRM Swarodaya POST error]:', error);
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

    const categories = await listSwarodayaCategories();
    const validCategories = new Set<string>(categories.map((c) => c.key));

    if (body.chapter !== undefined && !VALID_CHAPTERS.has(body.chapter)) {
      return NextResponse.json({ error: 'Invalid chapter' }, { status: 400 });
    }
    if (body.category !== undefined && !validCategories.has(body.category)) {
      return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
    }

    const updated = await updateSwarodayaVerse(id, body);
    if (!updated) {
      return NextResponse.json({ error: 'Verse not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, verse: updated });
  } catch (error: any) {
    console.error('[CRM Swarodaya PUT error]:', error);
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

    const deleted = await deleteSwarodayaVerse(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Verse not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[CRM Swarodaya DELETE error]:', error);
    return NextResponse.json({ error: error?.message || 'Internal server error' }, { status: 500 });
  }
}
