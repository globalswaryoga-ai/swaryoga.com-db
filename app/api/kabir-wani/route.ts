import { NextRequest, NextResponse } from 'next/server';
import { listKabirCategories, listKabirVerses } from '@/lib/bunnyKabirWaniRepository';
import { KABIR_BOOKS } from '@/lib/kabirWaniConstants';

export const dynamic = 'force-dynamic';

/**
 * Public API: GET /api/kabir-wani?book=sakhi&category=body&search=...
 * Serves published Kabir Wani verses & dynamic life categories from Bunny Database.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const book = searchParams.get('book');
    const category = searchParams.get('category');
    const search = searchParams.get('search');

    const [allPublished, categories] = await Promise.all([
      listKabirVerses({ publishedOnly: true }),
      listKabirCategories(),
    ]);

    let filtered = allPublished;
    if (book && book !== 'all') {
      filtered = filtered.filter((v) => v.book === book);
    }
    if (category && category !== 'all') {
      filtered = filtered.filter((v) => v.category === category);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(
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
    for (const v of allPublished) {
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
      totalPublished: allPublished.length,
      verses: filtered,
    });
  } catch (error: any) {
    console.error('[Public KabirWani GET error]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Kabir Wani' },
      { status: 500 }
    );
  }
}
