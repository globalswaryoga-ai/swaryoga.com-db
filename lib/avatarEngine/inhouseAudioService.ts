import crypto from 'node:crypto';
import { bunnyExecute, bunnyBatch } from '@/lib/bunnyDatabase';
import { uploadToBunnyStorage } from '@/lib/bunny-storage';
import { synthesizeEdgeTts, WordBoundaryEvent } from './edgeTtsClient';
import { generateVisemeTimeline, VisemeFrame } from './visemeMapper';

export interface InhouseVoiceOption {
  id: string;
  name: string;
  langCode: string;
  language: string;
  gender: 'male' | 'female';
  tone: string;
  styleDesc: string;
  badge?: string;
  sampleText: string;
}

export const INHOUSE_NEURAL_VOICES: InhouseVoiceOption[] = [
  // These are hosted neural TTS voices, not trained voice clones.
  {
    id: 'hi-IN-MadhurNeural',
    name: 'Hindi neural voice (Madhur)',
    langCode: 'hi',
    language: 'Hindi (हिन्दी)',
    gender: 'male',
    tone: 'Deep, Resonant, Meditative Guru Cadence',
    styleDesc: 'Ideal for Swar Sadhana, meditation guidance, and Vedic scriptures.',
    badge: 'Preview voice • not a clone',
    sampleText: 'नमस्ते! मैं मोहन कलबुर्गी हूँ। स्वर योग के इस पावन सत्र में आपका स्वागत है।',
  },

  {
    id: 'mr-IN-ManoharNeural',
    name: 'Marathi neural voice (Manohar)',
    langCode: 'mr',
    language: 'Marathi (मराठी)',
    gender: 'male',
    tone: 'Authoritative, Articulate, Soulful Marathi',
    styleDesc: 'Official voice for Marathi Swar Yoga workshops and retreats.',
    badge: 'Preview voice • not a clone',
    sampleText: 'नमस्कार! मी मोहन कलबुर्गी आहे. स्वर योगाच्या या विशेष सत्रात आपले सहर्ष स्वागत आहे.',
  },

  {
    id: 'en-IN-PrabhatNeural',
    name: 'Indian English neural voice (Prabhat)',
    langCode: 'en',
    language: 'English (Indian)',
    gender: 'male',
    tone: 'Clear, Calm, Scholarly English',
    styleDesc: 'Global lectures, scientific respiration studies, and international attendees.',
    badge: 'Preview voice • not a clone',
    sampleText: 'Namaste! Welcome to this Swar Yoga masterclass on the sacred science of breath.',
  },

  // Regional Indian Languages (All Authentic Male Masters)
  {
    id: 'gu-IN-NiranjanNeural',
    name: 'Niranjan (Gujarati Guru)',
    langCode: 'gu',
    language: 'Gujarati (ગુજરાતી)',
    gender: 'male',
    tone: 'Traditional, Reverent Gujarati Cadence',
    styleDesc: 'Swar Yoga lectures and health guidance for Gujarati students.',
    sampleText: 'નમસ્કાર! સ્વર યોગના આ વિશેષ સત્રમાં આપનું હાર્દિક સ્વાગત છે.',
  },
  {
    id: 'kn-IN-GaganNeural',
    name: 'Gagan (Kannada Master)',
    langCode: 'kn',
    language: 'Kannada (ಕನ್ನಡ)',
    gender: 'male',
    tone: 'Dignified, Melodious Kannada',
    styleDesc: 'Karnataka retreats and spiritual discourses.',
    sampleText: 'ನಮಸ್ಕಾರ! ಸ್ವರ ಯೋಗದ ಈ ಪಾವನ ಸತ್ರಕ್ಕೆ ನಿಮಗೆ ಹೃತ್ಪೂರ್ವಕ ಸ್ವಾಗತ.',
  },
  {
    id: 'ta-IN-ValluvarNeural',
    name: 'Valluvar (Tamil Sage)',
    langCode: 'ta',
    language: 'Tamil (தமிழ்)',
    gender: 'male',
    tone: 'Resonant Classical Tamil',
    styleDesc: 'Tamil Nadu attendees and Pranayama wisdom.',
    sampleText: 'வணக்கம்! ஸ்வர் யோகாவின் இந்த சிறப்பு வகுப்பிற்கு உங்களை வரவேற்கிறோம்.',
  },
  {
    id: 'te-IN-MohanNeural',
    name: 'Mohan (Telugu Guru)',
    langCode: 'te',
    language: 'Telugu (తెలుగు)',
    gender: 'male',
    tone: 'Warm, Authentic Telugu',
    styleDesc: 'Telugu sadhana guidance and nutrition instruction.',
    sampleText: 'నమస్కారం! స్వర యోగా ఈ ప్రత్యేక తరగతికి మీకు సాదర స్వాగతం.',
  },
  // Global Multilingual Voices (Matching ALL 27+ E-Learning Languages)
  { id: 'es-ES-AlvaroNeural', name: 'Spanish Neural (Alvaro)', langCode: 'es', language: 'Spanish', gender: 'male', tone: 'Clear Spanish', styleDesc: 'Global Spanish classes.', sampleText: 'Bienvenidos a la clase de Swar Yoga.' },
  { id: 'fr-FR-HenriNeural', name: 'French Neural (Henri)', langCode: 'fr', language: 'French', gender: 'male', tone: 'Calm French', styleDesc: 'Global French classes.', sampleText: 'Bienvenue au cours de Swar Yoga.' },
  { id: 'de-DE-ConradNeural', name: 'German Neural (Conrad)', langCode: 'de', language: 'German', gender: 'male', tone: 'Measured German', styleDesc: 'Global German classes.', sampleText: 'Willkommen zum Swar-Yoga-Unterricht.' },
  { id: 'ru-RU-DmitryNeural', name: 'Russian Neural (Dmitry)', langCode: 'ru', language: 'Russian', gender: 'male', tone: 'Deep Russian', styleDesc: 'Russian classes.', sampleText: 'Добро пожаловать на занятие по Свар-йоге.' },
  { id: 'ja-JP-KeitaNeural', name: 'Japanese Neural (Keita)', langCode: 'ja', language: 'Japanese', gender: 'male', tone: 'Polite Japanese', styleDesc: 'Japanese classes.', sampleText: 'スワールヨガのクラスへようこそ。' },
  { id: 'zh-CN-YunxiNeural', name: 'Mandarin Neural (Yunxi)', langCode: 'zh', language: 'Mandarin Chinese', gender: 'male', tone: 'Steady Mandarin', styleDesc: 'Chinese classes.', sampleText: '欢迎来到斯瓦尔瑜伽课程。' },
  { id: 'ar-SA-HamedNeural', name: 'Arabic Neural (Hamed)', langCode: 'ar', language: 'Arabic', gender: 'male', tone: 'Resonant Arabic', styleDesc: 'Arabic classes.', sampleText: 'مرحباً بكم في حصة سوار يوجا.' },
  { id: 'pt-BR-AntonioNeural', name: 'Portuguese Neural (Antonio)', langCode: 'pt', language: 'Portuguese', gender: 'male', tone: 'Warm Portuguese', styleDesc: 'Portuguese classes.', sampleText: 'Bem-vindos à aula de Swar Yoga.' },
  { id: 'it-IT-DiegoNeural', name: 'Italian Neural (Diego)', langCode: 'it', language: 'Italian', gender: 'male', tone: 'Clear Italian', styleDesc: 'Italian classes.', sampleText: 'Benvenuti alla lezione di Swar Yoga.' },
  { id: 'nl-NL-MaartenNeural', name: 'Dutch Neural (Maarten)', langCode: 'nl', language: 'Dutch', gender: 'male', tone: 'Calm Dutch', styleDesc: 'Dutch classes.', sampleText: 'Welkom bij de Swar Yoga les.' },
  { id: 'tr-TR-AhmetNeural', name: 'Turkish Neural (Ahmet)', langCode: 'tr', language: 'Turkish', gender: 'male', tone: 'Deep Turkish', styleDesc: 'Turkish classes.', sampleText: 'Swar Yoga dersine hoş geldiniz.' },
  { id: 'sv-SE-MattiasNeural', name: 'Swedish Neural (Mattias)', langCode: 'sv', language: 'Swedish', gender: 'male', tone: 'Calm Swedish', styleDesc: 'Swedish classes.', sampleText: 'Välkommen till Swar Yoga-kursen.' },
  { id: 'nb-NO-FinnNeural', name: 'Norwegian Neural (Finn)', langCode: 'no', language: 'Norwegian', gender: 'male', tone: 'Clear Norwegian', styleDesc: 'Norwegian classes.', sampleText: 'Velkommen til Swar Yoga.' },
  { id: 'da-DK-JeppeNeural', name: 'Danish Neural (Jeppe)', langCode: 'da', language: 'Danish', gender: 'male', tone: 'Calm Danish', styleDesc: 'Danish classes.', sampleText: 'Velkommen til Swar Yoga.' },
  { id: 'fi-FI-HarriNeural', name: 'Finnish Neural (Harri)', langCode: 'fi', language: 'Finnish', gender: 'male', tone: 'Steady Finnish', styleDesc: 'Finnish classes.', sampleText: 'Tervetuloa Swar Yoga -kurssille.' },
  { id: 'pl-PL-MarekNeural', name: 'Polish Neural (Marek)', langCode: 'pl', language: 'Polish', gender: 'male', tone: 'Clear Polish', styleDesc: 'Polish classes.', sampleText: 'Witamy na zajęciach Swar Jogi.' },
  { id: 'uk-UA-OstapNeural', name: 'Ukrainian Neural (Ostap)', langCode: 'uk', language: 'Ukrainian', gender: 'male', tone: 'Clear Ukrainian', styleDesc: 'Ukrainian classes.', sampleText: 'Ласкаво просимо на заняття Свар-йоги.' },
  { id: 'ro-RO-EmilNeural', name: 'Romanian Neural (Emil)', langCode: 'ro', language: 'Romanian', gender: 'male', tone: 'Warm Romanian', styleDesc: 'Romanian classes.', sampleText: 'Bine ați venit la cursul de Swar Yoga.' },
  { id: 'cs-CZ-AntoninNeural', name: 'Czech Neural (Antonin)', langCode: 'cs', language: 'Czech', gender: 'male', tone: 'Clear Czech', styleDesc: 'Czech classes.', sampleText: 'Vítejte na lekci Swar jógy.' },
  { id: 'hu-HU-TamasNeural', name: 'Hungarian Neural (Tamas)', langCode: 'hu', language: 'Hungarian', gender: 'male', tone: 'Deep Hungarian', styleDesc: 'Hungarian classes.', sampleText: 'Üdvözöljük a Swar Yoga órán.' },
  { id: 'el-GR-NestorasNeural', name: 'Greek Neural (Nestoras)', langCode: 'el', language: 'Greek', gender: 'male', tone: 'Clear Greek', styleDesc: 'Greek classes.', sampleText: 'Καλώς ήρθατε στο μάθημα Swar Yoga.' },
  { id: 'he-IL-AvriNeural', name: 'Hebrew Neural (Avri)', langCode: 'he', language: 'Hebrew', gender: 'male', tone: 'Calm Hebrew', styleDesc: 'Hebrew classes.', sampleText: 'ברוכים הבאים לשיעור סוואר יוגה.' },
  { id: 'vi-VN-NamMinhNeural', name: 'Vietnamese Neural (NamMinh)', langCode: 'vi', language: 'Vietnamese', gender: 'male', tone: 'Clear Vietnamese', styleDesc: 'Vietnamese classes.', sampleText: 'Chào mừng đến với lớp học Swar Yoga.' },
  { id: 'th-TH-NiwatNeural', name: 'Thai Neural (Niwat)', langCode: 'th', language: 'Thai', gender: 'male', tone: 'Calm Thai', styleDesc: 'Thai classes.', sampleText: 'ยินดีต้อนรับสู่คลาสสวาร์โยคะ' },
  { id: 'id-ID-ArdiNeural', name: 'Indonesian Neural (Ardi)', langCode: 'id', language: 'Indonesian', gender: 'male', tone: 'Warm Indonesian', styleDesc: 'Indonesian classes.', sampleText: 'Selamat datang di kelas Swar Yoga.' },
  { id: 'ms-MY-OsmanNeural', name: 'Malay Neural (Osman)', langCode: 'ms', language: 'Malay', gender: 'male', tone: 'Warm Malay', styleDesc: 'Malay classes.', sampleText: 'Selamat datang ke kelas Swar Yoga.' },
  { id: 'fil-PH-AngeloNeural', name: 'Filipino Neural (Angelo)', langCode: 'fil', language: 'Filipino', gender: 'male', tone: 'Clear Filipino', styleDesc: 'Filipino classes.', sampleText: 'Maligayang pagdating sa klase ng Swar Yoga.' },
  { id: 'ko-KR-InJoonNeural', name: 'Korean Neural (InJoon)', langCode: 'ko', language: 'Korean', gender: 'male', tone: 'Calm Korean', styleDesc: 'Korean classes.', sampleText: '스와르 요가 수업에 오신 것을 환영합니다.' },
  { id: 'sw-KE-RafikiNeural', name: 'Swahili Neural (Rafiki)', langCode: 'sw', language: 'Swahili', gender: 'male', tone: 'Warm Swahili', styleDesc: 'Swahili classes.', sampleText: 'Karibu kwenye darasa la Swar Yoga.' },
  { id: 'fa-IR-FaridNeural', name: 'Persian Neural (Farid)', langCode: 'fa', language: 'Persian', gender: 'male', tone: 'Resonant Persian', styleDesc: 'Persian classes.', sampleText: 'به کلاس سوار یوگا خوش آمدید.' },
  { id: 'sk-SK-LukasNeural', name: 'Slovak Neural (Lukas)', langCode: 'sk', language: 'Slovak', gender: 'male', tone: 'Clear Slovak', styleDesc: 'Slovak classes.', sampleText: 'Vitajte na hodine Swar jogy.' },
];

export interface InhouseSpeechParams {
  script: string;
  voiceId?: string;
  language?: string;
  speed?: number; // 0.8 to 1.3
  pitchHz?: number; // -10 to +10
  adminId?: string;
}

export interface InhouseSpeechResult {
  audioUrl: string;
  voiceId: string;
  language: string;
  durationSeconds: number;
  wordCount: number;
  wordBoundaries: WordBoundaryEvent[];
  visemeFrames: VisemeFrame[];
  provider: 'edge_tts_inhouse' | 'openai_fallback';
  costExpenseUsd: number; // Always 0 for inhouse Edge-TTS!
}

export class InhouseAudioService {
  private static schemaReady = false;

  public static async initSchema(): Promise<void> {
    if (this.schemaReady) return;
    await bunnyBatch([
      {
        sql: `CREATE TABLE IF NOT EXISTS studio_inhouse_voices_sql (
          id TEXT PRIMARY KEY,
          script_hash TEXT NOT NULL,
          script_text TEXT NOT NULL,
          voice_id TEXT NOT NULL,
          language TEXT NOT NULL,
          audio_url TEXT NOT NULL,
          duration_seconds REAL NOT NULL,
          visemes_json TEXT,
          admin_id TEXT DEFAULT 'admin',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
      },
    ]);
    this.schemaReady = true;
  }

  /**
   * Synthesize preview speech with Edge-TTS, store the audio on Bunny, and
   * generate approximate text-driven viseme frames.
   */
  public static async synthesizeSpeech(params: InhouseSpeechParams): Promise<InhouseSpeechResult> {
    await this.initSchema();

    const script = params.script?.trim();
    if (!script) {
      throw new Error('Script text is required for audio synthesis.');
    }
    if (script.length > 10_000) {
      throw new Error('Script text cannot exceed 10,000 characters.');
    }

    const language = params.language || 'hi';
    const defaultOption = INHOUSE_NEURAL_VOICES.find((v) => v.langCode === language);
    const selectedVoice = params.voiceId
      ? INHOUSE_NEURAL_VOICES.find((v) => v.id === params.voiceId)
      : defaultOption;
    if (!selectedVoice) {
      throw new Error(params.voiceId ? 'Selected voice is not supported.' : `No in-house voice is configured for language "${language}".`);
    }
    if (selectedVoice.langCode !== language) {
      throw new Error(`Voice "${selectedVoice.id}" does not match language "${language}".`);
    }
    const voice = selectedVoice.id;
    const speedMultiplier = params.speed ?? 1;
    const pitchDiff = params.pitchHz ?? 0;
    if (!Number.isFinite(speedMultiplier) || speedMultiplier < 0.8 || speedMultiplier > 1.3) {
      throw new Error('Speech speed must be between 0.8 and 1.3.');
    }
    if (!Number.isFinite(pitchDiff) || pitchDiff < -10 || pitchDiff > 10) {
      throw new Error('Speech pitch must be between -10Hz and +10Hz.');
    }

    // Speed to prosody rate string (e.g. 1.05 -> "+5%", 0.95 -> "-5%")
    const rateDiff = Math.round((speedMultiplier - 1.0) * 100);
    const rateStr = rateDiff >= 0 ? `+${rateDiff}%` : `${rateDiff}%`;

    // Pitch to prosody pitch string
    const pitchStr = pitchDiff >= 0 ? `+${pitchDiff}Hz` : `${pitchDiff}Hz`;

    // Check cache in Bunny DB to avoid re-generating identical audio
    const hash = crypto.createHash('sha256')
      .update(`${voice}_${language}_${rateStr}_${pitchStr}_${script}`)
      .digest('hex');
    try {
      const cached = await bunnyExecute({
        sql: `SELECT * FROM studio_inhouse_voices_sql WHERE script_hash = ? LIMIT 1`,
        args: [hash],
      });

      if (cached.rows.length > 0) {
        const row: any = cached.rows[0];
        if (typeof row.audio_url !== 'string' || !row.audio_url.startsWith('https://')) {
          throw new Error('Cached audio record does not contain a durable HTTPS URL.');
        }
        const visemes: VisemeFrame[] = row.visemes_json ? JSON.parse(row.visemes_json) : [];
        return {
          audioUrl: row.audio_url,
          voiceId: row.voice_id,
          language,
          durationSeconds: Number(row.duration_seconds),
          wordCount: script.split(/\s+/).length,
          wordBoundaries: [],
          visemeFrames: visemes,
          provider: 'edge_tts_inhouse',
          costExpenseUsd: 0.0,
        };
      }
    } catch (cacheErr: any) {
      console.warn('[InhouseAudioService] Cache lookup non-fatal error:', cacheErr.message);
    }

    console.log(`[InhouseAudioService] Synthesizing zero-expense speech with voice: ${voice}, speed: ${rateStr}`);

    let audioBuffer: Buffer;
    let durationSeconds: number;
    let wordBoundaries: WordBoundaryEvent[] = [];
    let provider: 'edge_tts_inhouse' | 'openai_fallback' = 'edge_tts_inhouse';

    try {
      const synthesis = await synthesizeEdgeTts(script, {
        voice,
        rate: rateStr,
        pitch: pitchStr,
      });
      audioBuffer = synthesis.audioBuffer;
      durationSeconds = synthesis.durationSeconds;
      wordBoundaries = synthesis.wordBoundaries;
    } catch (edgeErr: any) {
      const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
      if (!openaiKey) {
        throw edgeErr;
      }
      console.warn(`[InhouseAudioService] Edge-TTS failed (${edgeErr?.message}), using OpenAI TTS fallback`);
      const oaRes = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'tts-1',
          voice: 'onyx',
          input: script.slice(0, 4096),
          speed: Math.max(0.25, Math.min(4.0, speedMultiplier)),
          response_format: 'mp3',
        }),
        signal: AbortSignal.timeout(30000),
      });
      if (!oaRes.ok) {
        const oaErr = await oaRes.text().catch(() => '');
        throw new Error(`Edge-TTS failed (${edgeErr?.message}); OpenAI TTS fallback failed (${oaRes.status}): ${oaErr.slice(0, 200)}`);
      }
      audioBuffer = Buffer.from(await oaRes.arrayBuffer());
      durationSeconds = Math.max(1, Number((audioBuffer.length / 16000).toFixed(2)));
      const words = script.split(/\s+/).filter(Boolean);
      if (words.length > 0) {
        const msPerWord = Math.floor((durationSeconds * 1000) / words.length);
        wordBoundaries = words.map((w, idx) => ({
          offsetMs: idx * msPerWord,
          durationMs: Math.max(120, msPerWord - 30),
          text: w,
        }));
      }
      provider = 'openai_fallback';
    }

    const fileName = `inhouse_avatar_${Date.now()}_${crypto.randomUUID().substring(0, 8)}.mp3`;
    const audioUrl = await uploadToBunnyStorage(audioBuffer, fileName, { contentType: 'audio/mpeg' });
    if (!audioUrl || !audioUrl.startsWith('https://')) {
      throw new Error('Audio was synthesized but Bunny Storage did not return a durable HTTPS URL.');
    }
    console.log(`[InhouseAudioService] Permanent Bunny CDN Audio created: ${audioUrl}`);

    // Generate ARKit 52 blendshape viseme timeline for real-time lip-sync
    const totalDurationMs = Math.round(durationSeconds * 1000);
    const visemeFrames = generateVisemeTimeline(wordBoundaries, totalDurationMs, 30);

    // Save cache in Bunny DB
    try {
      const id = `inh_audio_${crypto.randomUUID().substring(0, 10)}`;
      const now = new Date().toISOString();
      await bunnyExecute({
        sql: `INSERT INTO studio_inhouse_voices_sql (
          id, script_hash, script_text, voice_id, language, audio_url, duration_seconds, visemes_json, admin_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          id,
          hash,
          script,
          voice,
          language,
          audioUrl,
          durationSeconds,
          JSON.stringify(visemeFrames),
          params.adminId || 'admin',
          now,
          now,
        ],
      });
    } catch (saveErr: any) {
      console.warn('[InhouseAudioService] Cache save non-fatal error:', saveErr.message);
    }

    return {
      audioUrl,
      voiceId: voice,
      language,
      durationSeconds,
      wordCount: script.split(/\s+/).length,
      wordBoundaries,
      visemeFrames,
      provider,
      costExpenseUsd: provider === 'edge_tts_inhouse' ? 0.0 : 0.015,
    };
  }

  /**
   * Returns all available zero-cost voices
   */
  public static getVoiceCatalog(): InhouseVoiceOption[] {
    return INHOUSE_NEURAL_VOICES;
  }
}
