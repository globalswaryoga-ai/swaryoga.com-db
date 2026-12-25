import { NextRequest, NextResponse } from 'next/server';
import { getAuthedPlannerUser } from '@/lib/plannerAuth';
import { uploadToBunny } from '@/lib/bunny/bunnyUpload';

export const dynamic = 'force-dynamic';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_PREFIXES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

export async function POST(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: 'Image file is required.' }, { status: 400 });
    }

    if (!ALLOWED_MIME_PREFIXES.includes((file.type || '').toLowerCase())) {
      return NextResponse.json(
        { success: false, error: 'Only JPG, PNG, WebP, GIF, or AVIF images are allowed.' },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Image must be under 5 MB.' },
        { status: 400 }
      );
    }

    const requestedFolder = String(formData.get('folder') || '').trim();
    const allowedFolders = new Set([
      'planner-visions',
      'planner-people',
      'planner-dayplan',
      'planner-events',
    ]);
    const safeFolder = allowedFolders.has(requestedFolder) ? requestedFolder : 'planner-visions';
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const result = await uploadToBunny(file, safeName, safeFolder);
    if (!result.success || !result.url) {
      return NextResponse.json(
        { success: false, error: result.error || 'Failed to upload image.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, url: result.url });
  } catch (err: any) {
    console.error('[Planner Upload Error]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Image upload failed' },
      { status: 500 }
    );
  }
}
