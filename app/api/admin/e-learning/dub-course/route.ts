import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { getViewerUserId, isSuperAdmin } from '@/lib/crm-handlers';
import { enqueueCourseDubbingJobs, listCourseDubStatus } from '@/lib/elearningDubQueue';
import { ELEARNING_LANGUAGES } from '@/lib/elearningLanguages';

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
