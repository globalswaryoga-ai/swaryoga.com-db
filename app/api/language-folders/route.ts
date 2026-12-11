export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';
/**
 * Public Language Folders API (BunnyDB)
 * GET /api/language-folders - List active folders (public, no auth required)
 */

import { NextRequest, NextResponse } from 'next/server';
import { bunnyExecute } from '@/lib/bunnyDatabase';
import { listLanguageFolders } from '@/lib/bunnyCourseRepository';

let cachedFolders: any[] | null = null;
let cacheExpiresAt = 0;
const CACHE_TTL_MS = 60 * 1000;

export async function GET(_request: NextRequest) {
  try {
    const now = Date.now();
    if (cachedFolders && now < cacheExpiresAt) {
      return NextResponse.json(
        { success: true, folders: cachedFolders, cached: true },
        {
          headers: {
            'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
          },
        }
      );
    }

    let mapped: any[] = [];
    try {
      const res = await bunnyExecute(
        'SELECT id, code, name, flag, thumbnail, display_order FROM language_folders_sql WHERE is_active = 1 ORDER BY display_order ASC, name ASC'
      );
      mapped = res.rows.map((r: any) => ({
        _id: String(r.id),
        id: String(r.id),
        code: String(r.code),
        name: String(r.name),
        flag: r.flag ? String(r.flag) : '',
        thumbnail: r.thumbnail ? String(r.thumbnail) : '',
        order: Number(r.display_order) || 1,
      }));
    } catch {
      const folders = await listLanguageFolders(true);
      mapped = folders.map((f) => ({
        _id: f.id,
        id: f.id,
        code: f.code,
        name: f.name,
        flag: f.flag,
        thumbnail: f.thumbnail,
        order: f.order,
      }));
    }

    cachedFolders = mapped;
    cacheExpiresAt = now + CACHE_TTL_MS;

    return NextResponse.json(
      {
        success: true,
        folders: mapped,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
        },
      }
    );
  } catch (error) {
    console.error('[Language Folders Public API Error]:', error);
    if (cachedFolders) {
      return NextResponse.json({ success: true, folders: cachedFolders, stale: true });
    }
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
