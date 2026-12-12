import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import {
  deleteBunnyNote,
  resolvePlannerOwnerId,
  updateBunnyNote,
} from '@/lib/bunnyNotesRepository';

export const dynamic = 'force-dynamic';

function getAuthedOwner(request: NextRequest): string | null {
  const token = request.headers.get('authorization')?.slice('Bearer '.length);
  if (!token) return null;
  const decoded = verifyToken(token);
  return resolvePlannerOwnerId(decoded);
}

// PUT - Update note (Bunny Database)
export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ownerId = getAuthedOwner(request);
    if (!ownerId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = params;
    if (!id) {
      return NextResponse.json({ error: 'Invalid note ID' }, { status: 400 });
    }

    const body = await request.json();
    const note = await updateBunnyNote(ownerId, id, body);
    if (!note) {
      return NextResponse.json({ error: 'Note not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: note });
  } catch (error) {
    console.error('PUT /api/notes/[id] Bunny error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update note' },
      { status: 500 }
    );
  }
}

// DELETE - Remove note (Bunny Database)
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ownerId = getAuthedOwner(request);
    if (!ownerId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = params;
    if (!id) {
      return NextResponse.json({ error: 'Invalid note ID' }, { status: 400 });
    }

    const deleted = await deleteBunnyNote(ownerId, id);
    if (!deleted) {
      return NextResponse.json({ error: 'Note not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Note deleted' });
  } catch (error) {
    console.error('DELETE /api/notes/[id] Bunny error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete note' },
      { status: 500 }
    );
  }
}
