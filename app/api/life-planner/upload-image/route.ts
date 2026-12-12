import { NextRequest, NextResponse } from 'next/server';
import { uploadToBunnyStorage, getPublicFileUrl } from '@/lib/bunny-storage';
import { buildLifePlannerPath } from '@/lib/lifePlannerImageUpload';
import { verifyToken } from '@/lib/auth';
import { resolvePlannerOwnerId } from '@/lib/bunnyNotesRepository';

export const dynamic = 'force-dynamic';

const TENANT_HEADER = 'x-tenant-id';

function resolveUploadUserId(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization');
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookieToken = request.cookies.get('token')?.value || request.cookies.get('lifePlannerToken')?.value || '';
  const token = bearer || cookieToken;
  if (!token) return null;
  const decoded = verifyToken(token);
  return resolvePlannerOwnerId(decoded);
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const urlInput = formData.get('url') as string | null;

    const authedUserId = resolveUploadUserId(request);
    const tenantId = request.headers.get(TENANT_HEADER);
    const effectiveTenantId = tenantId || 'default';

    // Handle URL input
    if (urlInput && !file) {
      try {
        new URL(urlInput);
        return NextResponse.json({ url: urlInput });
      } catch {
        return NextResponse.json({ error: 'Invalid URL format' }, { status: 400 });
      }
    }

    if (!authedUserId) {
      return NextResponse.json({ error: 'Unauthorized: please sign in to upload images.' }, { status: 401 });
    }

    if (!file) {
      return NextResponse.json({ error: 'No file or URL provided' }, { status: 400 });
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'Invalid file type. Only images are allowed.' }, { status: 400 });
    }

    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: `File size exceeds ${maxSize / (1024 * 1024)}MB limit` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const bunnyPath = buildLifePlannerPath(authedUserId, file.name, false, effectiveTenantId);

    const storageKey = await uploadToBunnyStorage(buffer, file.name, {
      customPath: bunnyPath,
    } as any);

    const publicUrl = getPublicFileUrl(storageKey);

    return NextResponse.json({
      url: publicUrl,
      storageKey,
    });
  } catch (error) {
    console.error('Life Planner image upload error:', error);
    return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
  }
}
