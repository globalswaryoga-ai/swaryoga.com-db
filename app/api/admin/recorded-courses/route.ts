/**
 * Admin API for Recorded Courses Management (Bunny Database only)
 * GET /api/admin/recorded-courses - List all active courses (or single course by ?id=)
 * POST /api/admin/recorded-courses - Create new course
 * PUT /api/admin/recorded-courses - Update course (edit, publish/draft, reorder)
 * DELETE /api/admin/recorded-courses - Soft delete course (?id=)
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/crm-handlers';
import { bunnyExecute } from '@/lib/bunnyDatabase';
import {
  BunnyRecordedCourse,
  deleteCourse,
  getCourseById,
  getCourseBySlug,
  listAssignmentsByCourse,
  listCourses,
  listMaterialsByCourse,
  listSectionsByCourse,
  listVideosByCourse,
  saveCourse,
  updateCourse,
} from '@/lib/bunnyCourseRepository';

export const dynamic = 'force-dynamic';

function checkSuperAdminAccess(decoded: any | null): boolean {
  if (!decoded) return false;
  return isSuperAdmin(decoded);
}

function normalizeCourseContent(content: any): Record<string, any> {
  if (!content || typeof content !== 'object') return { en: { title: '' } };
  const normalized: Record<string, any> = { ...content };
  if (!normalized.en?.title) {
    const firstLangWithTitle = Object.values(normalized).find(
      (entry: any) => entry && typeof entry === 'object' && String(entry.title || '').trim()
    ) as any;
    if (firstLangWithTitle) {
      normalized.en = {
        ...(normalized.en || {}),
        title: String(firstLangWithTitle.title).trim(),
        subtitle: normalized.en?.subtitle || firstLangWithTitle.subtitle || '',
        description: normalized.en?.description || firstLangWithTitle.description || '',
      };
    }
  }
  return normalized;
}

function formatAdminCourse(
  c: BunnyRecordedCourse,
  extras?: { videoCount?: number; enrollmentCount?: number }
) {
  const totalVideos = Number(c.totalVideos ?? c.data?.totalVideos ?? 0);
  const videoCount = extras?.videoCount !== undefined && extras.videoCount > 0
    ? extras.videoCount
    : totalVideos;

  return {
    _id: c.id,
    id: c.id,
    slug: c.slug,
    folderId: c.folderId || null,
    videoLanguage: c.videoLanguage || 'en',
    category: c.category || 'swar-yoga',
    level: c.level || 'beginner',
    isFree: Boolean(c.isFree),
    isPublished: Boolean(c.isPublished),
    isActive: Boolean(c.isActive),
    order: Number(c.order) || 0,
    thumbnail: c.thumbnail || '',
    totalDuration: Number(c.totalDuration) || 0,
    pricing: c.pricing || { INR: { price: 0 }, NPR: { price: 0 }, USD: { price: 0 } },
    content: c.content || {},
    accessSettings: c.accessSettings || {},
    giftHours: c.giftHours || {},
    totalVideos,
    videoCount,
    enrollmentCount: extras?.enrollmentCount ?? 0,
    defaultStudents: Number(c.defaultStudents ?? c.data?.defaultStudents ?? 15),
    likes: Number(c.likes ?? c.data?.likes ?? 10),
    rating: Number(c.rating ?? c.data?.rating ?? 5.0),
    discount: Number(c.discount ?? c.data?.discount ?? 0),
    promoCode: c.promoCode ?? c.data?.promoCode ?? null,
    promoDiscount: Number(c.promoDiscount ?? c.data?.promoDiscount ?? 0),
    promoExpiry: c.promoExpiry ?? c.data?.promoExpiry ?? null,
    data: c.data || {},
  };
}

/**
 * GET - List active courses (optionally filtered by ?folderId= / ?status=) or fetch single course by ?id=
 */
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = verifyToken(authHeader.split(' ')[1]);
    } catch {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    if (!checkSuperAdminAccess(decoded)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const courseId = request.nextUrl.searchParams.get('id');

    if (courseId) {
      const found = (await getCourseById(courseId)) || (await getCourseBySlug(courseId));
      if (!found) {
        return NextResponse.json({ error: 'Course not found' }, { status: 404 });
      }

      const [sections, videos, materials, assignments, enrollmentRes] = await Promise.all([
        listSectionsByCourse(found.id),
        listVideosByCourse(found.id, true),
        listMaterialsByCourse(found.id, true),
        listAssignmentsByCourse(found.id, true),
        bunnyExecute({
          sql: 'SELECT COUNT(*) as cnt FROM course_enrollments_sql WHERE course_id = ?',
          args: [found.id],
        }).catch(() => ({ rows: [{ cnt: 0 }] })),
      ]);

      const enrollmentCount = Number(enrollmentRes.rows[0]?.cnt || 0);

      return NextResponse.json({
        success: true,
        course: formatAdminCourse(found, { videoCount: videos.length, enrollmentCount }),
        sections: sections.map((s) => ({
          _id: s.id,
          id: s.id,
          order: s.order,
          content: s.content,
          title: s.content?.en?.title || s.id,
        })),
        videos: videos.map((v) => ({
          _id: v.id,
          id: v.id,
          title: v.title,
          description: v.description,
          bunnyVideoId: v.bunnyVideoId,
          videoUrl: v.videoUrl,
          duration: v.duration,
          isFree: v.isFree,
          order: v.order,
          content: v.content,
          transcript: v.transcript,
          aiSummary: v.aiSummary,
          ragEnabled: v.ragEnabled,
        })),
        materials,
        assignments,
        enrollmentCount,
      });
    }

    const folderId = request.nextUrl.searchParams.get('folderId');
    const status = request.nextUrl.searchParams.get('status');

    const [rawCourses, videoCountsRes, enrollmentCountsRes] = await Promise.all([
      listCourses({
        folderId: folderId || undefined,
        isActive: true,
        ...(status === 'published' ? { isPublished: true } : status === 'draft' ? { isPublished: false } : {}),
      }),
      bunnyExecute('SELECT course_id, COUNT(*) as cnt FROM course_videos_sql WHERE is_active = 1 GROUP BY course_id').catch(() => ({ rows: [] })),
      bunnyExecute('SELECT course_id, COUNT(*) as cnt FROM course_enrollments_sql GROUP BY course_id').catch(() => ({ rows: [] })),
    ]);

    const videoCounts = new Map<string, number>();
    for (const r of videoCountsRes.rows) {
      videoCounts.set(String(r.course_id), Number(r.cnt || 0));
    }
    const enrollmentCounts = new Map<string, number>();
    for (const r of enrollmentCountsRes.rows) {
      enrollmentCounts.set(String(r.course_id), Number(r.cnt || 0));
    }

    const courses = rawCourses.map((c) =>
      formatAdminCourse(c, {
        videoCount: videoCounts.get(c.id) || 0,
        enrollmentCount: enrollmentCounts.get(c.id) || 0,
      })
    );

    return NextResponse.json({
      success: true,
      courses,
    });
  } catch (error: any) {
    console.error('[Admin Courses GET Error]:', error);
    return NextResponse.json({ error: error?.message || 'Server error' }, { status: 500 });
  }
}

/**
 * POST - Create new course in Bunny Database
 */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = verifyToken(authHeader.split(' ')[1]);
    } catch {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    if (!checkSuperAdminAccess(decoded)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const content = normalizeCourseContent(body.content);

    let slug = String(body.slug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');

    if (!slug && content?.en?.title) {
      slug = String(content.en.title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    }

    if (!slug) {
      slug = `workshop-${Date.now().toString(36)}`;
    }

    const existingCourse = await getCourseBySlug(slug);
    if (existingCourse) {
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    const course = await saveCourse({
      ...body,
      slug,
      content,
      isActive: body.isActive !== false,
      isPublished: body.isPublished === true,
    });

    return NextResponse.json({
      success: true,
      course: formatAdminCourse(course),
    });
  } catch (error: any) {
    console.error('[Admin Courses POST Error]:', error);
    return NextResponse.json({ error: error?.message || 'Server error' }, { status: 500 });
  }
}

/**
 * PUT - Update course in Bunny Database
 */
export async function PUT(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = verifyToken(authHeader.split(' ')[1]);
    } catch {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    if (!checkSuperAdminAccess(decoded)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const { courseId, id, _id, ...updateData } = body;
    const targetId = String(courseId || id || _id || '').trim();

    if (!targetId) {
      return NextResponse.json({ error: 'Course ID required' }, { status: 400 });
    }

    const existing = await getCourseById(targetId);
    if (!existing) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    if (updateData.accessSettings && typeof updateData.accessSettings === 'object') {
      updateData.accessSettings = {
        ...(existing.accessSettings || {}),
        ...updateData.accessSettings,
      };
    }

    if (updateData.content) {
      updateData.content = normalizeCourseContent(updateData.content);
    }

    const updated = await updateCourse(targetId, updateData);
    if (!updated) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      course: formatAdminCourse(updated),
    });
  } catch (error: any) {
    console.error('[Admin Courses PUT Error]:', error);
    return NextResponse.json({ error: error?.message || 'Server error' }, { status: 500 });
  }
}

/**
 * DELETE - Soft delete course in Bunny Database
 */
export async function DELETE(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let decoded: any;
    try {
      decoded = verifyToken(authHeader.split(' ')[1]);
    } catch {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    if (!checkSuperAdminAccess(decoded)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const courseId = request.nextUrl.searchParams.get('id');
    if (!courseId) {
      return NextResponse.json({ error: 'Course ID required' }, { status: 400 });
    }

    const deleted = await deleteCourse(courseId);
    if (!deleted) {
      return NextResponse.json({ error: 'Course not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Course deleted',
    });
  } catch (error: any) {
    console.error('[Admin Courses DELETE Error]:', error);
    return NextResponse.json({ error: error?.message || 'Server error' }, { status: 500 });
  }
}
