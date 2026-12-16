import { NextRequest, NextResponse } from 'next/server';
import { listKabirVerses } from '@/lib/bunnyKabirWaniRepository';
import { KABIR_BOOKS, KABIR_CATEGORIES } from '@/lib/kabirWaniConstants';

export const dynamic = 'force-dynamic';

/**
 * Public API: GET /api/kabir-wani?book=sakhi&category=body&search=...
 * Serves published Kabir Wani verses from Bunny Database.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const book = searchParams.get('book');
    const category = searchParams.get('category');
    const search = searchParams.get('search');

    const [allPublished, filtered] = await Promise.all([
      listKabirVerses({ publishedOnly: true }),
      listKabirVerses({ book, category, search, publishedOnly: true }),
    ]);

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
      categories: KABIR_CATEGORIES,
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
