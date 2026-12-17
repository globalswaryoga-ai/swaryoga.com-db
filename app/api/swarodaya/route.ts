import { NextRequest, NextResponse } from 'next/server';
import { listSwarodayaCategories, listSwarodayaVerses } from '@/lib/bunnySwarodayaRepository';
import { SWARODAYA_CHAPTERS } from '@/lib/swarodayaConstants';

export const dynamic = 'force-dynamic';

/**
 * Public API: GET /api/swarodaya?chapter=swara&category=ida_chandra&search=...
 * Serves published Pavana Vijaya Swarodaya verses & dynamic life categories from Bunny Database.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const chapter = searchParams.get('chapter');
    const category = searchParams.get('category');
    const search = searchParams.get('search');

    const [allPublished, categories] = await Promise.all([
      listSwarodayaVerses({ publishedOnly: true }),
      listSwarodayaCategories(),
    ]);

    let filtered = allPublished;
    if (chapter && chapter !== 'all') {
      filtered = filtered.filter((v) => v.chapter === chapter);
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

    const countsByChapter: Record<string, number> = {};
    for (const ch of SWARODAYA_CHAPTERS) countsByChapter[ch.key] = 0;

    const countsByCategory: Record<string, number> = {};
    for (const v of allPublished) {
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
      totalPublished: allPublished.length,
      verses: filtered,
    });
  } catch (error: any) {
    console.error('[Public Swarodaya GET error]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Pavana Vijaya Swarodaya' },
      { status: 500 }
    );
  }
}
