import { createHash } from 'crypto';

// Keep image uploads aligned with the active Bunny Storage zone and Pull Zone.
// The old swaryoga/swaryoga.b-cdn.net pair is no longer serving this media.
function getBunnyUploadConfig() {
  const zone = process.env.BUNNY_STORAGE_ZONE_NAME || process.env.BUNNY_STORAGE_ZONE || 'swaryogadb';
  const apiKey = process.env.BUNNY_STORAGE_API_KEY || process.env.BUNNY_STORAGE_KEY || '';
  const cdnUrl = process.env.BUNNY_STORAGE_CDN_HOST
    ? `https://${process.env.BUNNY_STORAGE_CDN_HOST.replace(/^https?:\/\//, '').replace(/\/$/, '')}`
    : (process.env.BUNNY_CDN_URL || 'https://swaryogacrm.b-cdn.net');
  const region = process.env.BUNNY_STORAGE_REGION || 'de';
  const hosts: Record<string, string> = {
    de: 'storage.bunnycdn.com',
    ny: 'ny.storage.bunnycdn.com',
    la: 'la.storage.bunnycdn.com',
    sg: 'sg.storage.bunnycdn.com',
    syd: 'syd.storage.bunnycdn.com',
  };
  return {
    zone,
    apiKey,
    cdnUrl,
    storageHost: hosts[region] || hosts.de,
  };
}

function detectImageTypeFromBuffer(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: '.png', mime: 'image/png' };
  }
  // GIF: GIF8
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return { ext: '.gif', mime: 'image/gif' };
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }
  // HEIC/HEIF/AVIF: ....ftyp
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
    if (brand.startsWith('avif')) return { ext: '.avif', mime: 'image/avif' };
    return { ext: '.heic', mime: 'image/heic' };
  }
  return null;
}

function mimeForExt(ext: string): string {
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.avif':
      return 'image/avif';
    case '.heic':
    case '.heif':
      return 'image/heic';
    case '.pdf':
      return 'application/pdf';
    case '.mp4':
      return 'video/mp4';
    default:
      return 'application/octet-stream';
  }
}

interface UploadResponse {
  success: boolean;
  url?: string;
  error?: string;
  bunnyId?: string;
}

/**
 * Upload file to Bunny Storage
 */
export async function uploadToBunny(
  file: Buffer | File,
  fileName: string,
  folder: string = 'ritucharya'
): Promise<UploadResponse> {
  try {
    const { zone, apiKey, cdnUrl, storageHost } = getBunnyUploadConfig();
    if (!apiKey) {
      return { success: false, error: 'Bunny API key not configured' };
    }

    // Convert File to Buffer if needed
    let fileBuffer: Buffer;
    if (file instanceof File) {
      fileBuffer = Buffer.from(await file.arrayBuffer());
    } else {
      fileBuffer = file;
    }

    const detected = detectImageTypeFromBuffer(fileBuffer);
    let extension = fileName.includes('.')
      ? `.${fileName.split('.').pop()!.toLowerCase().replace(/[^a-z0-9]/g, '')}`
      : '';
    if ((!extension || extension === '.') && detected) {
      extension = detected.ext;
    }
    const contentType = detected?.mime || mimeForExt(extension);

    const contentHash = createHash('sha256').update(fileBuffer).digest('hex');
    const uniqueFileName = `${contentHash}${extension}`;
    const filePath = `${folder}/${uniqueFileName}`;
    const storageUrl = `https://${storageHost}/${zone}/${filePath}`;

    // Avoid uploading duplicate content. Range keeps this check lightweight.
    const existing = await fetch(storageUrl, {
      method: 'GET',
      headers: { AccessKey: apiKey, Range: 'bytes=0-0' },
    }).catch(() => null);
    if (existing && (existing.ok || existing.status === 206)) {
      return {
        success: true,
        url: `${cdnUrl}/${filePath}`,
        bunnyId: uniqueFileName,
      };
    }

    // Upload to Bunny
    const response = await fetch(storageUrl, {
      method: 'PUT',
      headers: {
        AccessKey: apiKey,
        'Content-Type': contentType,
      },
      body: new Uint8Array(fileBuffer),
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `Upload failed (${response.status}): ${error}` };
    }

    return {
      success: true,
      url: `${cdnUrl}/${filePath}`,
      bunnyId: uniqueFileName,
    };
  } catch (error) {
    console.error('Bunny upload error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Upload image to Bunny
 */
export async function uploadImage(
  file: File | Buffer,
  fileName: string
): Promise<UploadResponse> {
  return uploadToBunny(file, fileName, 'ritucharya/images');
}

/**
 * Upload video to Bunny
 */
export async function uploadVideo(
  file: File | Buffer,
  fileName: string
): Promise<UploadResponse> {
  return uploadToBunny(file, fileName, 'ritucharya/videos');
}

/**
 * Upload PDF to Bunny
 */
export async function uploadPDF(
  file: File | Buffer,
  fileName: string
): Promise<UploadResponse> {
  return uploadToBunny(file, fileName, 'ritucharya/pdfs');
}

/**
 * Delete file from Bunny Storage
 */
export async function deleteFromBunny(filePath: string): Promise<UploadResponse> {
  try {
    const { zone, apiKey, storageHost } = getBunnyUploadConfig();
    if (!apiKey) {
      return { success: false, error: 'Bunny API key not configured' };
    }

    const response = await fetch(`https://${storageHost}/${zone}/${filePath}`, {
      method: 'DELETE',
      headers: {
        AccessKey: apiKey,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `Delete failed: ${error}` };
    }

    return { success: true };
  } catch (error) {
    console.error('Bunny delete error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Validate image file
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const maxSize = 5 * 1024 * 1024; // 5MB

  if (!validTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid image format. Use JPG, PNG, WebP, or GIF.' };
  }

  if (file.size > maxSize) {
    return { valid: false, error: 'Image size exceeds 5MB limit.' };
  }

  return { valid: true };
}

/**
 * Validate video file
 */
export function validateVideoFile(file: File): { valid: boolean; error?: string } {
  const validTypes = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
  const maxSize = 100 * 1024 * 1024; // 100MB

  if (!validTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid video format. Use MP4, WebM, OGG, or MOV.' };
  }

  if (file.size > maxSize) {
    return { valid: false, error: 'Video size exceeds 100MB limit.' };
  }

  return { valid: true };
}

/**
 * Validate PDF file
 */
export function validatePDFFile(file: File): { valid: boolean; error?: string } {
  const maxSize = 20 * 1024 * 1024; // 20MB

  if (file.type !== 'application/pdf') {
    return { valid: false, error: 'File must be a PDF.' };
  }

  if (file.size > maxSize) {
    return { valid: false, error: 'PDF size exceeds 20MB limit.' };
  }

  return { valid: true };
}

export const BunnyConfig = {
  get storageZone() {
    return getBunnyUploadConfig().zone;
  },
  get cdnUrl() {
    return getBunnyUploadConfig().cdnUrl;
  },
  folders: {
    images: 'ritucharya/images',
    videos: 'ritucharya/videos',
    pdfs: 'ritucharya/pdfs',
  },
};
