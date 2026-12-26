import { NextRequest, NextResponse } from 'next/server';
import { uploadToBunnyStorage, getPublicFileUrl } from '@/lib/bunny-storage';
import { buildLifePlannerPath } from '@/lib/lifePlannerImageUpload';
import { verifyToken } from '@/lib/auth';
import { getAuthedPlannerUser } from '@/lib/plannerAuth';
import { resolvePlannerOwnerId } from '@/lib/bunnyNotesRepository';

export const dynamic = 'force-dynamic';

const TENANT_HEADER = 'x-tenant-id';
const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|avif|heic|heif|bmp)$/i;

function resolveUploadUserId(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization');
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookieToken =
    request.cookies.get('token')?.value ||
    request.cookies.get('lifePlannerToken')?.value ||
    request.cookies.get('lp_token')?.value ||
    '';
  const token = bearer || cookieToken;
  if (token) {
    try {
      const decoded = verifyToken(token);
      const owner = resolvePlannerOwnerId(decoded);
      if (owner) return owner;
    } catch {
      // fall through to standalone planner auth check
    }
  }
  const plannerAuthed = getAuthedPlannerUser(request);
  return plannerAuthed?.userId || null;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const rawFile = formData.get('file') ?? formData.get('image');
    const file = rawFile instanceof File ? rawFile : null;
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

    const mime = (file.type || '').toLowerCase().trim();
    const looksLikeImage = mime.startsWith('image/') || IMAGE_EXT_REGEX.test(file.name || '');
    if (!looksLikeImage && mime && mime !== 'application/octet-stream') {
      return NextResponse.json({ error: 'Invalid file type. Only images are allowed.' }, { status: 400 });
    }

    const maxSize = 15 * 1024 * 1024;
    if (file.size <= 0 || file.size > maxSize) {
      return NextResponse.json(
        { error: `File size exceeds ${maxSize / (1024 * 1024)}MB limit` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = (file.name || 'planner-image').includes('.') ? file.name : `${file.name || 'planner-image'}.jpg`;
    const bunnyPath = buildLifePlannerPath(authedUserId, safeName, false, effectiveTenantId);

    const uploaded = await uploadToBunnyStorage(buffer, safeName, {
      contentType: file.type || 'image/jpeg',
      customPath: bunnyPath,
    } as any);

    // uploadToBunnyStorage already returns a full HTTPS URL; do not wrap it twice!
    const publicUrl = uploaded.startsWith('http://') || uploaded.startsWith('https://')
      ? uploaded
      : getPublicFileUrl(uploaded);

    return NextResponse.json({
      success: true,
      url: publicUrl,
      storageKey: uploaded,
    });
  } catch (error) {
    console.error('Life Planner image upload error:', error);
    return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
  }
}
