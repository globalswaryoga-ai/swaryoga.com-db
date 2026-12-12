import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import {
  createBunnyNote,
  listBunnyNotes,
  resolvePlannerOwnerId,
} from '@/lib/bunnyNotesRepository';

export const dynamic = 'force-dynamic';

function getAuthedOwner(request: NextRequest): string | null {
  const token = request.headers.get('authorization')?.slice('Bearer '.length);
  if (!token) return null;
  const decoded = verifyToken(token);
  return resolvePlannerOwnerId(decoded);
}

// GET - Fetch user's notes with filtering (Bunny Database)
export async function GET(request: NextRequest) {
  try {
    const ownerId = getAuthedOwner(request);
    if (!ownerId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const tag = searchParams.get('tag') || '';
    const visionId = searchParams.get('visionId') || '';
    const mood = searchParams.get('mood') || '';
    const pinned = searchParams.get('pinned') === 'true';
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10) || 50, 100);
    const skip = parseInt(searchParams.get('skip') || '0', 10) || 0;

    const { notes, total } = await listBunnyNotes(ownerId, {
      search,
      tag,
      visionId,
      mood,
      pinned,
      limit,
      skip,
    });

    return NextResponse.json({
      success: true,
      data: notes,
      total,
      limit,
      skip,
    });
  } catch (error) {
    console.error('GET /api/notes Bunny error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch notes' },
      { status: 500 }
    );
  }
}

// POST - Create new note (Bunny Database)
export async function POST(request: NextRequest) {
  try {
    const ownerId = getAuthedOwner(request);
    if (!ownerId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { title, content, canvasItems } = body;

    if (!title?.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }
    const hasCanvasItems = Array.isArray(canvasItems) && canvasItems.length > 0;
    if (!content?.trim() && !hasCanvasItems) {
      return NextResponse.json({ error: 'Content is required (or add an image / YouTube item)' }, { status: 400 });
    }

    const note = await createBunnyNote(ownerId, body);
    return NextResponse.json({ success: true, data: note }, { status: 201 });
  } catch (error) {
    console.error('POST /api/notes Bunny error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create note' },
      { status: 500 }
    );
  }
}
