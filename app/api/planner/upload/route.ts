import { NextRequest, NextResponse } from 'next/server';
import { getAuthedPlannerUser } from '@/lib/plannerAuth';
import { uploadToBunny } from '@/lib/bunny/bunnyUpload';

export const dynamic = 'force-dynamic';

const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|avif|heic|heif|bmp)$/i;

function isAcceptedImage(file: File): boolean {
  const mime = (file.type || '').toLowerCase().trim();
  if (mime.startsWith('image/')) return true;
  if ((!mime || mime === 'application/octet-stream') && IMAGE_EXT_REGEX.test(file.name || '')) {
    return true;
  }
  return false;
}

function resolveSafeFileName(file: File): string {
  const base = (file.name || 'planner-image').replace(/[^a-zA-Z0-9._-]/g, '_');
  if (base.includes('.')) return base;
  const mime = (file.type || '').toLowerCase();
  if (mime.includes('webp')) return `${base}.webp`;
  if (mime.includes('png')) return `${base}.png`;
  if (mime.includes('gif')) return `${base}.gif`;
  if (mime.includes('avif')) return `${base}.avif`;
  if (mime.includes('heic')) return `${base}.heic`;
  return `${base}.jpg`;
}

function hasImageMagicBytes(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true; // JPEG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true; // PNG
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return true; // GIF
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') return true; // HEIC/HEIF/AVIF
  return false;
}

export async function POST(req: NextRequest) {
  const authed = getAuthedPlannerUser(req);
  if (!authed) {
    return NextResponse.json({ success: false, error: 'Unauthorized — please log in again.' }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const rawFile = formData.get('file') ?? formData.get('image');
    if (!(rawFile instanceof File)) {
      return NextResponse.json({ success: false, error: 'Image file is required.' }, { status: 400 });
    }
    const file = rawFile;

    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Image must be under 15 MB.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!isAcceptedImage(file) && !hasImageMagicBytes(buffer)) {
      return NextResponse.json(
        { success: false, error: 'Please choose an image file (JPG, PNG, WebP, HEIC, or GIF).' },
        { status: 400 }
      );
    }

    const requestedFolder = String(formData.get('folder') || '').trim();
    const allowedFolders = new Set([
      'planner-visions',
      'planner-milestones',
      'planner-people',
      'planner-dayplan',
      'planner-events',
      'planner-journal',
    ]);
    const safeFolder = allowedFolders.has(requestedFolder) ? requestedFolder : 'planner-visions';
    const safeName = resolveSafeFileName(file);
    const result = await uploadToBunny(buffer, safeName, safeFolder);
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
