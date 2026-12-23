import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { extractTokenFromRequest, verifyToken } from '@/lib/auth';
import { getViewerUserId, isSuperAdmin } from '@/lib/crm-handlers';
import { generateAIText } from '@/lib/ai/generateWithFallback';
import { ELEARNING_LANGUAGES } from '@/lib/elearningLanguages';
import { InhouseRenderQueue, type InhouseRenderJob } from '@/lib/avatarEngine/inhouseRenderQueue';
import {
  type BunnyCourseVideo,
  getCourseBySlug,
  listLanguageFolders,
  saveCourse,
  saveSection,
  saveVideo,
} from '@/lib/bunnyCourseRepository';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

function splitFallbackParts(raw: string, partsCount: number, topicTitle: string) {
  const clean = raw.trim();
  const paragraphs = clean.split(/\n+/).filter((p) => p.trim());
  const chunkSize = Math.max(1, Math.ceil(paragraphs.length / partsCount));
  const parts: Array<{ partNumber: number; title: string; script: string; estimatedMinutes: number }> = [];
  for (let i = 0; i < partsCount; i++) {
    const slice = paragraphs.slice(i * chunkSize, (i + 1) * chunkSize).join('\n\n').trim();
    if (!slice) continue;
    const words = slice.split(/\s+/).filter(Boolean).length;
    parts.push({
      partNumber: i + 1,
      title: `${topicTitle} — Part ${i + 1}`,
      script: slice,
      estimatedMinutes: Math.max(1, Math.round(words / 135)),
    });
  }
  return parts;
}

export async function POST(req: NextRequest) {
  const decoded = verifyToken(extractTokenFromRequest(req));
  if (!decoded?.isAdmin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const viewerId = getViewerUserId(decoded) || 'admincrm';

  try {
    const body = await req.json();
    const action = String(body?.action || '').trim();

    if (action === 'split_topic') {
      const rawScript = String(body?.script || '').trim();
      const partsCount = Math.max(2, Math.min(4, Number(body?.partsCount || 3)));
      const topicTitle = String(body?.topicTitle || 'Swar Yoga Master Topic').trim();
      const sourceLang = String(body?.sourceLang || 'hi').trim();

      if (!rawScript) {
        return NextResponse.json({ success: false, error: 'Lecture text is required to split into 10-min topic parts.' }, { status: 400 });
      }

      const systemPrompt = `You are Shri Mohan Kalburgi's Swar Yoga curriculum architect.
Organize the input lecture text into EXACTLY ${partsCount} sequential teaching parts (~10 minutes each when spoken).
Rules:
1. Keep every sacred term verbatim (Swar Yoga, Ida Nadi, Pingala Nadi, Sushumna Nadi, डावी नाकपुडी, उजवी नाकपुडी).
2. Add subtle natural delivery tags where helpful: [SMILING], [CALM], [EMPHASIS], [PAUSE: 1.5s].
3. Return strict JSON array: [{"partNumber":1,"title":"...","script":"..."}] with NO markdown fences.`;

      try {
        const aiOut = await generateAIText({
          systemPrompt,
          message: rawScript.slice(0, 24000),
          maxOutputTokens: 4000,
          temperature: 0.25,
          providerOrder: ['OpenAI', 'Anthropic', 'Groq', 'Gemini'],
        });
        const cleaned = aiOut.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
        const parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const parts = parsed.map((p: any, idx: number) => {
            const text = String(p?.script || '').trim();
            const words = text.split(/\s+/).filter(Boolean).length;
            return {
              partNumber: Number(p?.partNumber || idx + 1),
              title: String(p?.title || `${topicTitle} — Part ${idx + 1}`),
              script: text,
              estimatedMinutes: Math.max(1, Math.round(words / 135)),
            };
          });
          return NextResponse.json({ success: true, sourceLang, partsCount: parts.length, parts });
        }
      } catch {
        // Fallback to clean paragraph split if LLM response wasn't strict JSON
      }

      const parts = splitFallbackParts(rawScript, partsCount, topicTitle);
      return NextResponse.json({ success: true, sourceLang, partsCount: parts.length, parts });
    }

    if (action === 'publish_to_elearning') {
      const topicTitle = String(body?.topicTitle || 'Swar Yoga Master Topic').trim();
      const language = String(body?.language || 'hi').trim().toLowerCase();
      const jobIds: string[] = Array.isArray(body?.jobIds) ? body.jobIds.map(String) : [];

      if (jobIds.length === 0) {
        return NextResponse.json({ success: false, error: 'Select 1–4 completed avatar video jobs to publish.' }, { status: 400 });
      }

      const jobs: InhouseRenderJob[] = [];
      for (const jid of jobIds.slice(0, 6)) {
        const job = await InhouseRenderQueue.getJob(jid, isSuperAdmin(decoded) ? undefined : viewerId);
        if (job?.status === 'completed' && job.videoUrl) {
          jobs.push(job);
        }
      }
      if (jobs.length === 0) {
        return NextResponse.json(
          { success: false, error: 'None of the selected jobs are completed with a rendered Bunny CDN videoUrl yet.' },
          { status: 400 }
        );
      }

      const langInfo = ELEARNING_LANGUAGES.find((l) => l.code.toLowerCase() === language);
      const langName = langInfo?.name || language.toUpperCase();
      const baseSlug = topicTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48) || 'swar-yoga-topic';
      const slug = `${baseSlug}-${language}`;

      const folders = await listLanguageFolders(false);
      const folder = folders.find((f) => f.code?.toLowerCase() === language);
      const totalDuration = jobs.reduce((acc, j) => acc + Math.round(j.durationSeconds || 0), 0);

      let course = await getCourseBySlug(slug);
      if (!course) {
        course = await saveCourse({
          id: crypto.randomUUID().replace(/-/g, '').slice(0, 24),
          slug,
          folderId: folder?.id || `folder_${language}`,
          videoLanguage: language,
          category: 'swar-yoga',
          level: 'all',
          isFree: false,
          isPublished: false,
          isActive: true,
          order: 1,
          thumbnail: jobs[0].sourceImageUrl || '',
          totalDuration,
          pricing: { INR: { price: 3600 }, USD: { price: 59 } },
          content: {
            [language]: {
              title: `${topicTitle} (${langName})`,
              subtitle: `${jobs.length}-Part AI Clone Class`,
              description: `Assembled ${jobs.length}-part Mohan Sir AI Avatar Swar Yoga lecture in ${langName}.`,
            },
          },
          accessSettings: {},
          giftHours: { enabled: true, hours: 2 },
          data: { createdBy: 'mohan-rag-assemble-topic', partJobIds: jobs.map((j) => j.id) },
        });
      }

      const section = await saveSection({
        id: crypto.randomUUID().replace(/-/g, '').slice(0, 24),
        courseId: course.id,
        order: 1,
        content: {
          [language]: {
            title: `${topicTitle} (${jobs.length} Parts • ~${Math.max(1, Math.round(totalDuration / 60))}m)`,
            description: 'Sequential 10-minute Mohan Sir Clone modules.',
          },
        },
      });

      const savedVideos: BunnyCourseVideo[] = [];
      for (let i = 0; i < jobs.length; i++) {
        const j = jobs[i];
        const v = await saveVideo({
          id: crypto.randomUUID().replace(/-/g, '').slice(0, 24),
          courseId: course.id,
          sectionId: section.id,
          title: `${topicTitle} — Part ${i + 1}`,
          description: j.script.slice(0, 240),
          bunnyVideoId: '',
          videoUrl: j.videoUrl,
          duration: Math.round(j.durationSeconds || 600),
          isFree: i === 0,
          accessType: i === 0 ? 'free' : 'paid',
          order: i + 1,
          isActive: true,
          content: {
            [language]: {
              title: `${topicTitle} — Part ${i + 1}`,
              description: j.script.slice(0, 240),
            },
          },
        });
        savedVideos.push(v);
      }

      return NextResponse.json({
        success: true,
        courseId: course.id,
        slug: course.slug,
        sectionId: section.id,
        publishedParts: savedVideos.length,
        totalDurationSeconds: totalDuration,
        message: `Assembled ${savedVideos.length} parts into draft E-Learning course "${topicTitle} (${langName})". Review & publish inside E-Learning CRM!`,
      });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action. Use split_topic or publish_to_elearning.' }, { status: 400 });
  } catch (err: any) {
    console.error('[API mohan-rag assemble-topic] Error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Topic assembly failed' }, { status: 500 });
  }
}
