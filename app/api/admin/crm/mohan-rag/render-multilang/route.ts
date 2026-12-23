import { NextRequest, NextResponse } from 'next/server';
import { bunnyExecute } from '@/lib/bunnyDatabase';
import { extractTokenFromRequest, verifyToken } from '@/lib/auth';
import { getViewerUserId, isSuperAdmin } from '@/lib/crm-handlers';
import { InhouseRenderQueue, type InhouseRenderJob } from '@/lib/avatarEngine/inhouseRenderQueue';
import { generateAIText } from '@/lib/ai/generateWithFallback';
import { translateWithFreeEngine } from '@/lib/freeTranslationService';
import { ELEARNING_LANGUAGES } from '@/lib/elearningLanguages';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const DEFAULT_TWIN_VIDEO = 'https://swaryogacrm.b-cdn.net/avatar-studio/halfbody-bank/halfbody_zoom_hindi_kurta.mp4';
const DEFAULT_MOHAN_VOICE = 'https://swaryogacrm.b-cdn.net/avatar-voices/mohan_clean_10s.wav';

async function translateScriptForClone(script: string, targetLang: string, sourceLang = 'auto'): Promise<string> {
  const langObj = ELEARNING_LANGUAGES.find((l) => l.code.toLowerCase() === targetLang.toLowerCase());
  const langLabel = langObj ? `${langObj.name} (${langObj.nativeName})` : targetLang;

  const systemPrompt = `You are a professional multilingual translator for Shri Mohan Kalburgi's Swar Yoga lectures.
Translate the script faithfully into fluent, spoken ${langLabel} ready for Mohan Sir's cloned voice video.
Keep sacred yogic terms intact (Swar Yoga, Ida Nadi, Pingala Nadi, Sushumna Nadi, Prana, Chakra).
Preserve any delivery emotion & pause tags ([SMILING], [CALM], [EMPHASIS], [HUMOROUS], [INSPIRATIONAL], [PAUSE: 1.5s], [smile], [pause:1.5s]) before their corresponding sentences.
Output ONLY the translated spoken text without markdown fences or notes.`;

  try {
    const out = await generateAIText({
      systemPrompt,
      message: script.slice(0, 20000),
      maxOutputTokens: 4000,
      temperature: 0.25,
      providerOrder: ['OpenAI', 'Anthropic', 'Groq', 'Gemini'],
    });
    return out.replace(/^```(?:text)?\s*|\s*```$/g, '').trim() || script;
  } catch {
    return translateWithFreeEngine(script, targetLang, sourceLang);
  }
}

export async function GET(req: NextRequest) {
  const decoded = verifyToken(extractTokenFromRequest(req));
  if (!decoded?.isAdmin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const viewerId = getViewerUserId(decoded) || 'admincrm';
  const jobs = await InhouseRenderQueue.listJobs(isSuperAdmin(decoded) ? undefined : viewerId, 25);
  return NextResponse.json({ success: true, jobs });
}

export async function POST(req: NextRequest) {
  const decoded = verifyToken(extractTokenFromRequest(req));
  if (!decoded?.isAdmin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const requesterId = getViewerUserId(decoded) || 'admincrm';

  try {
    const body = await req.json();
    const rawScript = String(body?.script || '').trim();
    const sourceLang = String(body?.sourceLang || 'hi').trim().toLowerCase();
    const targetLanguages: string[] = Array.isArray(body?.targetLanguages)
      ? body.targetLanguages.map((l: any) => String(l).trim().toLowerCase()).filter(Boolean)
      : [sourceLang];

    if (!rawScript) {
      return NextResponse.json({ success: false, error: 'Script text is required.' }, { status: 400 });
    }
    if (targetLanguages.length === 0) {
      return NextResponse.json({ success: false, error: 'Select at least one target language.' }, { status: 400 });
    }

    // Resolve consented Mohan Sir profile
    const profileRes = await bunnyExecute({
      sql: `SELECT id FROM avatar_identity_profiles_sql WHERE is_active = 1 AND consent_record_id IS NOT NULL ORDER BY created_at DESC LIMIT 1`,
    });
    const avatarProfileId = String(profileRes.rows?.[0]?.id || 'profile_mohan_master_admincrm');
    const sourceVideoUrl = String(body?.sourceVideoUrl || DEFAULT_TWIN_VIDEO).trim();
    const referenceVoiceUrl = String(body?.referenceVoiceUrl || DEFAULT_MOHAN_VOICE).trim();
    const targetPortraitUrl = typeof body?.targetPortraitUrl === 'string' ? body.targetPortraitUrl.trim() : undefined;
    const animatePortrait = Boolean(body?.animatePortrait);

    const uniqueLanguages = Array.from(new Set(targetLanguages)).slice(0, ELEARNING_LANGUAGES.length);
    const createdJobs: InhouseRenderJob[] = [];
    const CHUNK_SIZE = 6;
    for (let i = 0; i < uniqueLanguages.length; i += CHUNK_SIZE) {
      const batch = uniqueLanguages.slice(i, i + CHUNK_SIZE);
      const batchJobs = await Promise.all(
        batch.map(async (lang) => {
          const translatedScript =
            lang === sourceLang ? rawScript : await translateScriptForClone(rawScript, lang, sourceLang);
          return InhouseRenderQueue.createAndPrepare({
            requesterId,
            allowSharedProfile: isSuperAdmin(decoded),
            avatarProfileId,
            sourceVideoUrl,
            referenceVoiceUrl,
            targetPortraitUrl,
            animatePortrait,
            useVoiceClone: true,
            script: translatedScript,
            language: lang,
            backgroundId: 'bg_studio',
            clothingId: 'cloth_kurta',
            posture: 'sitting',
          });
        })
      );
      createdJobs.push(...batchJobs);
    }

    return NextResponse.json(
      {
        success: true,
        queuedCount: createdJobs.length,
        jobs: createdJobs,
        message: `Queued ${createdJobs.length} Mohan Sir Voice-Clone video(s). Start your Free Kaggle GPU worker to render!`,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('[RAG Render Multilang Error]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to queue multilingual avatar videos' },
      { status: 500 }
    );
  }
}
