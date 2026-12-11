import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { isSuperAdmin } from '@/lib/crm-handlers';
import { deleteVideo, listVideosByCourse } from '@/lib/bunnyCourseRepository';

export const dynamic = 'force-dynamic';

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

    if (!isSuperAdmin(decoded)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const { courseId } = body;

    if (!courseId) {
      return NextResponse.json({ error: 'Course ID required' }, { status: 400 });
    }

    // Find all active videos for this course in Bunny Database
    const videos = await listVideosByCourse(courseId, true);

    // Group by title to find duplicates
    const titleGroups: Record<string, any[]> = {};
    videos.forEach((v: any) => {
      const key = v.title?.toLowerCase() || 'untitled';
      if (!titleGroups[key]) titleGroups[key] = [];
      titleGroups[key].push(v);
    });

    // Find duplicates
    const duplicates = Object.entries(titleGroups)
      .filter(([_, list]) => list.length > 1)
      .map(([title, list]) => ({
        title,
        count: list.length,
        videos: list.map((v: any) => ({
          _id: v.id || v._id,
          title: v.title,
          bunnyVideoId: v.bunnyVideoId,
          duration: v.duration,
          order: v.order,
          isFree: v.isFree,
          createdAt: v.createdAt,
        })),
        suggestion: `Keep the latest one (${new Date(list[list.length - 1].createdAt || 0).toLocaleDateString()}), delete ${list.length - 1} duplicate(s)`,
      }));

    return NextResponse.json({
      success: true,
      totalVideos: videos.length,
      duplicateGroups: duplicates.length,
      duplicates,
    });
  } catch (error: any) {
    console.error('[Check Duplicates Error]:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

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

    if (!isSuperAdmin(decoded)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const { videoIds } = body; // Array of video IDs to delete

    if (!Array.isArray(videoIds) || videoIds.length === 0) {
      return NextResponse.json({ error: 'Video IDs array required' }, { status: 400 });
    }

    const results = await Promise.all(videoIds.map((id: string) => deleteVideo(String(id))));
    const deletedCount = results.filter(Boolean).length;

    return NextResponse.json({
      success: true,
      message: `Deleted ${deletedCount} duplicate video(s)`,
      deletedCount,
    });
  } catch (error: any) {
    console.error('[Delete Duplicates Error]:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
