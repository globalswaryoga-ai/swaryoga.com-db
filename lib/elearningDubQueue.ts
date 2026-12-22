import crypto from 'node:crypto';
import { bunnyExecute } from '@/lib/bunnyDatabase';
import {
  getCourseById,
  getCourseBySlug,
  getVideoById,
  listLanguageFolders,
  listSectionsByCourse,
  listVideosByCourse,
  saveCourse,
  saveSection,
  saveVideo,
  type BunnyCourseVideo,
} from '@/lib/bunnyCourseRepository';
import { ELEARNING_LANGUAGES } from '@/lib/elearningLanguages';
import { getAvatarProfileById } from '@/lib/avatarEngine/faceIdentityService';

const LINKS_TABLE = 'elearning_dub_links_sql';
const RENDER_JOBS_TABLE = 'studio_inhouse_render_jobs_sql';
const DEFAULT_REF_VOICE_URL =
  'https://swaryogacrm.b-cdn.net/zoom-videos/2026-10-13-H1P12YTMTRy5J0baEAa-bQ---audio.mp3';
const DEFAULT_AVATAR_IMAGE =
  'https://swaryogacrm.b-cdn.net/avatar-studio/heygen-master-training/mohan_sir_green_look/mohan_sir_eyes_gaze_reference.jpg';

export interface ElearningDubLink {
  jobId: string;
  sourceCourseId: string;
  targetCourseId: string;
  targetVideoId: string;
  targetLanguage: string;
  sourceVideoUrl: string;
  referenceVoiceUrl: string;
  dubMode: string;
  createdAt: string;
}

let linksSchemaPromise: Promise<void> | null = null;

async function ensureDubSchema(): Promise<void> {
  if (!linksSchemaPromise) {
    linksSchemaPromise = (async () => {
      await bunnyExecute({
        sql: `CREATE TABLE IF NOT EXISTS ${LINKS_TABLE} (
          job_id TEXT PRIMARY KEY,
          source_course_id TEXT NOT NULL,
          target_course_id TEXT NOT NULL,
          target_video_id TEXT NOT NULL,
          target_language TEXT NOT NULL,
          source_video_url TEXT NOT NULL,
          reference_voice_url TEXT NOT NULL,
          dub_mode TEXT NOT NULL DEFAULT 'dub_class',
          created_at TEXT NOT NULL
        )`,
      });
      await bunnyExecute({
        sql: `CREATE INDEX IF NOT EXISTS idx_dub_links_src_course ON ${LINKS_TABLE}(source_course_id, target_language)`,
      });
      await bunnyExecute({
        sql: `CREATE TABLE IF NOT EXISTS ${RENDER_JOBS_TABLE} (
          id TEXT PRIMARY KEY,
          avatar_name TEXT NOT NULL,
          avatar_profile_id TEXT NOT NULL,
          source_image_url TEXT NOT NULL,
          source_video_url TEXT NOT NULL DEFAULT '',
          script_text TEXT NOT NULL,
          voice_id TEXT NOT NULL,
          language TEXT NOT NULL,
          speech_speed REAL NOT NULL DEFAULT 1,
          speech_pitch_hz REAL NOT NULL DEFAULT 0,
          background_id TEXT NOT NULL,
          clothing_id TEXT NOT NULL,
          posture TEXT NOT NULL,
          owner_user_id TEXT NOT NULL,
          status TEXT NOT NULL,
          progress_percent INTEGER NOT NULL DEFAULT 0,
          audio_url TEXT,
          audio_source TEXT NOT NULL DEFAULT 'synthesized',
          audio_storage_path TEXT,
          video_url TEXT,
          duration_seconds REAL,
          worker_id TEXT,
          claim_token TEXT,
          lease_expires_at TEXT,
          error_message TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
      });
    })().catch((err) => {
      linksSchemaPromise = null;
      throw err;
    });
  }
  await linksSchemaPromise;
}

export async function resolveVideoDownloadUrl(video: BunnyCourseVideo): Promise<string> {
  const directUrl = String(video.videoUrl || '').trim();
  if (directUrl.startsWith('https://')) {
    return directUrl;
  }

  const guid = String(video.bunnyVideoId || '').trim();
  if (!guid) return '';

  const apiKey = (process.env.BUNNY_API_KEY || '').trim();
  const libraryId = (process.env.BUNNY_STREAM_LIBRARY_ID || '606386').trim();
  const streamCdnHost = (process.env.BUNNY_STREAM_CDN_HOST || '').replace(/^https?:\/\//, '').trim();

  if (apiKey && libraryId) {
    try {
      const res = await fetch(`https://video.bunnycdn.com/library/${libraryId}/videos/${guid}`, {
        headers: { AccessKey: apiKey },
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const meta: any = await res.json();
        const pullHost =
          streamCdnHost ||
          (typeof meta?.thumbnailFileName === 'string' && meta?.storageSize ? '' : '');
        // Bunny Stream returns mp4 fallback or playlist URL when CDN host is known
        if (pullHost) {
          return `https://${pullHost}/${guid}/playlist.m3u8`;
        }
        if (typeof meta?.encodeProgress === 'number') {
          // Construct iframe play fallback URL if stream host env is omitted
          return `https://vz-${libraryId}.b-cdn.net/${guid}/playlist.m3u8`;
        }
      }
    } catch {
      // Fallback below
    }
  }

  if (streamCdnHost) {
    return `https://${streamCdnHost}/${guid}/playlist.m3u8`;
  }
  return `https://iframe.mediadelivery.net/play/${libraryId}/${guid}`;
}

export async function enqueueCourseDubbingJobs(params: {
  sourceCourseId: string;
  targetLanguages: string[];
  requesterId: string;
  videoIds?: string[];
  referenceVoiceUrl?: string;
}): Promise<{
  queuedJobs: number;
  skippedExisting: number;
  targetCourses: Array<{ language: string; courseId: string; slug: string }>;
}> {
  await ensureDubSchema();

  const sourceCourse = await getCourseById(params.sourceCourseId);
  if (!sourceCourse) throw new Error('Source course not found.');

  const [sections, allVideos, allFolders] = await Promise.all([
    listSectionsByCourse(sourceCourse.id),
    listVideosByCourse(sourceCourse.id, true),
    listLanguageFolders(false),
  ]);

  const targetVideos =
    params.videoIds && params.videoIds.length > 0
      ? allVideos.filter((v) => params.videoIds!.includes(v.id))
      : allVideos;

  if (targetVideos.length === 0) {
    throw new Error('No active videos found in this course to dub.');
  }

  const profile = await getAvatarProfileById('profile_1794229945518_4bf987').catch(() => null);
  const avatarProfileId = profile?.id || 'mohan_master_profile';
  const avatarName = profile?.name || 'Mohan Sir - Master Clone';
  const sourceImageUrl = profile?.bgRemovedUrl || profile?.frontalFaceUrl || DEFAULT_AVATAR_IMAGE;
  const referenceVoiceUrl = (params.referenceVoiceUrl || DEFAULT_REF_VOICE_URL).trim();

  // Pre-resolve playable URLs for source videos once
  const resolvedUrlBySrcVid = new Map<string, string>();
  for (const v of targetVideos) {
    resolvedUrlBySrcVid.set(v.id, await resolveVideoDownloadUrl(v));
  }

  let queuedJobs = 0;
  let skippedExisting = 0;
  const targetCourses: Array<{ language: string; courseId: string; slug: string }> = [];

  for (const rawLang of params.targetLanguages) {
    const langInfo = ELEARNING_LANGUAGES.find(
      (l) => l.code.toLowerCase() === rawLang.trim().toLowerCase()
    );
    if (!langInfo) continue;

    const targetCode = langInfo.code;
    const clonedSlug = `${sourceCourse.slug}-${targetCode}`;
    let targetCourse = await getCourseBySlug(clonedSlug);

    // Match folder by code if present, else folder_${targetCode}
    const matchedFolder = allFolders.find(
      (f) => f.code?.toLowerCase() === targetCode.toLowerCase()
    );
    const folderId = matchedFolder?.id || `folder_${targetCode}`;

    if (!targetCourse) {
      const newCourseId = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
      const sourceContent = sourceCourse.content || {};
      const defaultEn = sourceContent.en || Object.values(sourceContent)[0] || {};
      const baseTitle = defaultEn?.title || sourceCourse.slug;

      targetCourse = await saveCourse({
        id: newCourseId,
        slug: clonedSlug,
        folderId,
        videoLanguage: targetCode,
        category: sourceCourse.category || 'swar-yoga',
        level: sourceCourse.level || 'all',
        isFree: sourceCourse.isFree,
        isPublished: false, // keep draft until GPU dub finishes
        isActive: true,
        order: sourceCourse.order || 1,
        thumbnail: sourceCourse.thumbnail || '',
        totalDuration: sourceCourse.totalDuration || 0,
        pricing: sourceCourse.pricing || { INR: { price: 3600 }, USD: { price: 59 } },
        content: {
          ...sourceContent,
          [targetCode]: {
            title: `${baseTitle} (${langInfo.name})`,
            subtitle: defaultEn?.subtitle || '',
            description: defaultEn?.description || `Swar Yoga course in ${langInfo.name}.`,
          },
        },
        accessSettings: sourceCourse.accessSettings || {},
        giftHours: sourceCourse.giftHours || { enabled: true, hours: 2 },
        data: {
          clonedFromCourseId: sourceCourse.id,
          targetLanguage: targetCode,
          languageName: langInfo.name,
        },
      });

      const sectionMap = new Map<string, string>();
      for (const sec of sections) {
        const newSecId = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
        sectionMap.set(sec.id, newSecId);
        const secEn = sec.content?.en || {};
        await saveSection({
          id: newSecId,
          courseId: targetCourse.id,
          order: sec.order || 1,
          content: {
            ...(sec.content || {}),
            [targetCode]: {
              title: `${secEn.title || 'Section'} (${langInfo.name})`,
              description: secEn.description || '',
            },
          },
        });
      }

      for (const vid of allVideos) {
        await saveVideo({
          id: crypto.randomUUID().replace(/-/g, '').slice(0, 24),
          courseId: targetCourse.id,
          sectionId: vid.sectionId ? sectionMap.get(vid.sectionId) || null : null,
          title: `${vid.title} [${targetCode.toUpperCase()}]`,
          description: vid.description || '',
          bunnyVideoId: vid.bunnyVideoId || '',
          videoUrl: vid.videoUrl || '',
          duration: vid.duration || 0,
          isFree: vid.isFree,
          accessType: vid.accessType || 'paid',
          order: vid.order || 1,
          isActive: vid.isActive !== false,
          content: {
            ...(vid.content || {}),
            [targetCode]: {
              title: `${vid.title} (${langInfo.name})`,
              description: vid.description || '',
            },
          },
        });
      }
    }

    targetCourses.push({ language: targetCode, courseId: targetCourse.id, slug: targetCourse.slug });
    const existingTargetVideos = await listVideosByCourse(targetCourse.id, true);

    for (let idx = 0; idx < targetVideos.length; idx++) {
      const srcVid = targetVideos[idx];
      const playableUrl = resolvedUrlBySrcVid.get(srcVid.id) || '';
      if (!playableUrl) continue;

      // Match video in cloned course by order/title
      const targetVid =
        existingTargetVideos.find((tv) => tv.order === srcVid.order) ||
        existingTargetVideos[idx] ||
        existingTargetVideos[0];
      if (!targetVid) continue;

      // Avoid duplicating already-queued/completed dub for same target video & language
      const dupCheck = await bunnyExecute({
        sql: `SELECT l.job_id, j.status FROM ${LINKS_TABLE} l
              JOIN ${RENDER_JOBS_TABLE} j ON j.id = l.job_id
              WHERE l.target_video_id = ? AND l.target_language = ? AND j.status IN ('ready_for_worker', 'rendering_video', 'completed')
              LIMIT 1`,
        args: [targetVid.id, targetCode],
      });
      if (dupCheck.rows.length > 0) {
        skippedExisting++;
        continue;
      }

      const jobId = `dub_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
      const now = new Date().toISOString();

      await bunnyExecute({
        sql: `INSERT INTO ${RENDER_JOBS_TABLE} (
          id, avatar_name, avatar_profile_id, source_image_url, source_video_url, script_text,
          voice_id, language, speech_speed, speech_pitch_hz, background_id, clothing_id, posture,
          owner_user_id, status, progress_percent, audio_url, audio_source, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          jobId,
          avatarName,
          avatarProfileId,
          sourceImageUrl,
          playableUrl,
          `[DUB_CLASS] ${srcVid.title} -> ${langInfo.name}`,
          `clone_${targetCode}`,
          targetCode,
          1.0,
          0,
          'studio_default',
          'kurta',
          'sitting',
          params.requesterId,
          'ready_for_worker',
          25,
          referenceVoiceUrl,
          'recorded',
          now,
          now,
        ],
      });

      await bunnyExecute({
        sql: `INSERT INTO ${LINKS_TABLE} (
          job_id, source_course_id, target_course_id, target_video_id, target_language,
          source_video_url, reference_voice_url, dub_mode, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          jobId,
          sourceCourse.id,
          targetCourse.id,
          targetVid.id,
          targetCode,
          playableUrl,
          referenceVoiceUrl,
          'dub_class',
          now,
        ],
      });

      queuedJobs++;
    }
  }

  return { queuedJobs, skippedExisting, targetCourses };
}

export async function getDubbingLinkForJob(jobId: string): Promise<ElearningDubLink | null> {
  await ensureDubSchema();
  const res = await bunnyExecute({
    sql: `SELECT * FROM ${LINKS_TABLE} WHERE job_id = ? LIMIT 1`,
    args: [jobId],
  });
  const r: any = res.rows[0];
  if (!r) return null;
  return {
    jobId: String(r.job_id),
    sourceCourseId: String(r.source_course_id),
    targetCourseId: String(r.target_course_id),
    targetVideoId: String(r.target_video_id),
    targetLanguage: String(r.target_language),
    sourceVideoUrl: String(r.source_video_url),
    referenceVoiceUrl: String(r.reference_voice_url),
    dubMode: String(r.dub_mode || 'dub_class'),
    createdAt: String(r.created_at),
  };
}

export async function markDubbedLessonComplete(jobId: string, dubbedVideoUrl: string): Promise<boolean> {
  const link = await getDubbingLinkForJob(jobId);
  if (!link) return false;
  const targetVid = await getVideoById(link.targetVideoId);
  if (!targetVid) return false;

  await saveVideo({
    id: targetVid.id,
    courseId: targetVid.courseId,
    sectionId: targetVid.sectionId,
    title: targetVid.title,
    description: targetVid.description,
    bunnyVideoId: '', // Play directly from new dubbed Bunny CDN MP4
    videoUrl: dubbedVideoUrl,
    duration: targetVid.duration,
    isFree: targetVid.isFree,
    accessType: targetVid.accessType,
    order: targetVid.order,
    isActive: targetVid.isActive,
    content: targetVid.content,
  });
  return true;
}

export async function listCourseDubStatus(sourceCourseId: string) {
  await ensureDubSchema();
  const res = await bunnyExecute({
    sql: `SELECT l.job_id, l.target_course_id, l.target_video_id, l.target_language,
                 j.status, j.progress_percent, j.video_url, j.error_message, j.updated_at
          FROM ${LINKS_TABLE} l
          JOIN ${RENDER_JOBS_TABLE} j ON j.id = l.job_id
          WHERE l.source_course_id = ?
          ORDER BY l.created_at DESC`,
    args: [sourceCourseId],
  });
  return res.rows.map((r: any) => ({
    jobId: String(r.job_id),
    targetCourseId: String(r.target_course_id),
    targetVideoId: String(r.target_video_id),
    targetLanguage: String(r.target_language),
    status: String(r.status),
    progressPercent: Number(r.progress_percent || 0),
    videoUrl: r.video_url ? String(r.video_url) : '',
    errorMessage: r.error_message ? String(r.error_message) : '',
    updatedAt: String(r.updated_at || ''),
  }));
}
