import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { getViewerUserId, isSuperAdmin } from '@/lib/crm-handlers';
import { enqueueCourseDubbingJobs, listCourseDubStatus } from '@/lib/elearningDubQueue';
import { ELEARNING_LANGUAGES } from '@/lib/elearningLanguages';
import { buildKaggleWorkerNotebookJson } from '@/lib/kaggleNotebookBuilder';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

function requireSuperAdmin(req: NextRequest) {
  const auth = req.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  const decoded = verifyToken(auth.slice(7).trim());
  if (!decoded || !isSuperAdmin(decoded)) return null;
  return decoded;
}

export async function GET(req: NextRequest) {
  const decoded = requireSuperAdmin(req);
  if (!decoded) {
    return NextResponse.json({ success: false, error: 'Super admin access required' }, { status: 403 });
  }

  const download = req.nextUrl.searchParams.get('download');
  if (download === 'kaggle_notebook') {
    const ipynbJson = buildKaggleWorkerNotebookJson({
      swarApiBaseUrl: 'https://swaryoga.com',
      workerToken: (process.env.AVATAR_WORKER_TOKEN || '').trim(),
      inferenceToken: (process.env.AVATAR_INFERENCE_TOKEN || '').trim(),
      bunnyStorageApiKey: (process.env.BUNNY_STORAGE_API_KEY || process.env.BUNNY_STORAGE_KEY || '').trim(),
      bunnyStorageZone: (process.env.BUNNY_STORAGE_ZONE_NAME || process.env.BUNNY_STORAGE_ZONE || 'swaryogadb').trim(),
      bunnyStorageCdnHost: (process.env.BUNNY_STORAGE_CDN_HOST || 'swaryogacrm.b-cdn.net').trim(),
    });
    return new NextResponse(ipynbJson, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ipynb+json',
        'Content-Disposition': 'attachment; filename="Swar_Yoga_Kaggle_Free_GPU_Worker.ipynb"',
        'Cache-Control': 'no-store',
      },
    });
  }

  const sourceCourseId = req.nextUrl.searchParams.get('sourceCourseId') || '';
  if (!sourceCourseId) {
    return NextResponse.json({ success: true, languages: ELEARNING_LANGUAGES, jobs: [] });
  }
  const jobs = await listCourseDubStatus(sourceCourseId);
  return NextResponse.json({ success: true, languages: ELEARNING_LANGUAGES, jobs });
}

export async function POST(req: NextRequest) {
  const decoded = requireSuperAdmin(req);
  if (!decoded) {
    return NextResponse.json({ success: false, error: 'Super admin access required' }, { status: 403 });
  }
  const requesterId = getViewerUserId(decoded) || 'admincrm';

  try {
    const body = await req.json();
    const sourceCourseId = String(body?.sourceCourseId || '').trim();
    const rawLangs: string[] =
      body?.targetLanguages === 'all'
        ? ELEARNING_LANGUAGES.map((l) => l.code)
        : Array.isArray(body?.targetLanguages)
        ? body.targetLanguages.map((l: any) => String(l).trim())
        : [];

    if (!sourceCourseId || rawLangs.length === 0) {
      return NextResponse.json(
        { success: false, error: 'sourceCourseId and at least one target language are required.' },
        { status: 400 }
      );
    }

    const result = await enqueueCourseDubbingJobs({
      sourceCourseId,
      targetLanguages: rawLangs,
      requesterId,
      videoIds: Array.isArray(body?.videoIds) ? body.videoIds : undefined,
      referenceVoiceUrl:
        typeof body?.referenceVoiceUrl === 'string' ? body.referenceVoiceUrl : undefined,
    });

    return NextResponse.json(
      {
        success: true,
        ...result,
        message: `Queued ${result.queuedJobs} AI dubbing job(s) across ${result.targetCourses.length} language(s). Start your GPU worker to render!`,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('[API /api/admin/e-learning/dub-course POST]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to queue dubbing jobs' },
      { status: 500 }
    );
  }
}
