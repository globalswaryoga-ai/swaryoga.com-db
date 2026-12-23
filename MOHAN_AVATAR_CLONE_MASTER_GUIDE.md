# Mohan Sir AI Half-Body Clone & 43-Language Studio — Master Guide

**Goal:** Build a 100% in-house, zero-subscription (no HeyGen / no paid SaaS) **1080p photorealistic half-body Mohan Sir video clone** that accepts original lectures/scripts in **Hindi or English**, preserves **Mohan RAG emotion, feeling, pauses, and smile cues**, renders **10-minute topic videos** across any selected subset (up to **all 43 languages**), combines **3–4 videos into complete 30–40 minute lessons**, and supports **10 distinct Mohan Sir Kurta / Jacket studio models**.

---

## 1. Architecture Overview (100% Owned Infrastructure)

| Layer | Technology & Role | Location / Source |
|---|---|---|
| **Web App & CRM Studio** | Next.js 14 on Hetzner VPS (`5.222.114.213`, PM2 `swaryoga`, Caddy SSL) | `app/admin/crm/mohan-rag/management`, `avatar-studio` |
| **Database & CDN Storage** | **Bunny Database** (LibSQL) + **Bunny Storage CDN** (`swaryogacrm.b-cdn.net`) — zero MongoDB | `lib/bunnyDatabase.ts`, `lib/bunny-storage.ts`, `lib/avatarEngine/inhouseRenderQueue.ts` |
| **RAG Translation & Emotion Engine** | Multi-provider LLM translator preserving sacred Swar Yoga nouns + emotion tags (`[SMILING]`, `[CALM]`, `[EMPHASIS]`, `[PAUSE: Xs]`) | `app/api/avatar/translate/route.ts`, `app/api/admin/crm/mohan-rag/render-multilang/route.ts` |
| **Free Test GPU** | **Kaggle Free GPU (`T4 x2`, 30 hrs/wk free)** — verified end-to-end (`inh_render_ba129695c92f`) | `lib/kaggleNotebookBuilder.ts`, `/api/admin/e-learning/dub-course?download=kaggle_notebook` |
| **Production 1080p Batch GPU** | **Hostinger RTX 4090** (`24 GB VRAM`, `64 GB RAM`, `100 GB SSD`, `Ubuntu 24.04`, `48 credits/hr` ~ ₹44/hr) — turn ON only during batch rendering | `scripts/deploy-gpu-avatar-renderer.sh`, `scripts/avatar-gpu-adapter-server.py`, `scripts/inhouse-avatar-worker.py` |

---

## 2. Source Languages & Verbatim Rules

1. **Input / Original Lecture Languages:** **Hindi (`hi`)** or **English (`en`)** (from recorded Zoom lectures, uploaded audio, or RAG Management teaching scripts).
2. **Output Languages (Select 1, Pilot 5, Top 15, or All 43):** Managed via `lib/elearningLanguages.ts` and `components/admin/crm/mohan-rag/RagMultiLangVideoModal.tsx`.
3. **Fidelity Mandates (`AGENTS.md`):**
   - **Hindi & Marathi:** Preserve exact spoken vocabulary (`डावी नाकपुडी`, `उजवी नाकपुडी`, `स्वर`, `नाडी`, `श्वास`, `इडा`, `पिंगळा`, `सुषुम्ना`). Only fix verb (`क्रियापद`) agreement when grammar-checking.
   - **English & Global Languages:** Use natural native hometown phrasing while keeping sacred yogic terms (`Swar Yoga`, `Ida Nadi`, `Pingala Nadi`, `Sushumna Nadi`, `Prana`, `Chakras`) intact.

---

## 3. Emotion, Feeling & Smile Pipeline (RAG -> Avatar)

How emotion from Mohan RAG turns into visual & vocal expression:

1. **RAG Text Annotation Stage:**
   - Scripts in **Mohan RAG Management** carry inline emotion & cadence markers:
     - `[SMILING]` / `[smile]` — warm welcoming expression when greeting seekers or sharing uplifting stories
     - `[CALM]` / `[PAUSE: 1.5s]` — slow meditative breathing cadence for Pranayama & Swar awareness
     - `[EMPHASIS]` / `[serious]` — assertive tone & direct eye contact for core Vedic sutras
     - `[HUMOROUS]` / `[laugh]` — light smile & natural head tilt for everyday relatable examples
2. **Multilingual Translation Preservation:**
   - `app/api/avatar/translate/route.ts` explicitly keeps bracketed emotion tags aligned to each translated sentence before queueing GPU render jobs.
3. **Audio Prosody + Facial Driving Stage (Planned Part 1 Upgrade):**
   - Convert `[PAUSE: Xs]` into real silence gaps (`ffmpeg` / SSML breaks) and `[CALM]` / `[EMPHASIS]` into rate/pitch adjustments on `Edge-TTS` before **OpenVoice v2** converts the voice timbre to Mohan Sir.
   - Map `[SMILING]` / `[serious]` / `[CALM]` to matching segments in Mohan Sir's half-body expression clips (plus **LivePortrait** smile/blink intensity when animating portraits).

---

## 4. The 10 Mohan Sir Avatar Models (10 Kurta / Studio Looks)

### A. 6 Looks Already Extracted & Live on Bunny CDN (`avatar-studio/halfbody-bank/`)
Extracted from your Bunny library using `scripts/extract-mohan-clone-bank.mjs`:
1. **`halfbody_whiteboard_educator`** — Blue shirt + Modi jacket (Whiteboard teaching)
2. **`halfbody_boardroom_modi`** — Blue shirt + Modi jacket (Standing direct lecture)
3. **`halfbody_spiritual_acharya`** — Sea-green kurta (Spiritual lecture)
4. **`halfbody_green_kurta`** — Vibrant lime-green kurta (Studio close half-body)
5. **`halfbody_zoom_hindi_kurta`** — Off-white kurta (Camera-facing sitting lecture)
6. **`halfbody_zoom_english_session`** — Cream kurta (English teaching expression)

### B. 4 New Clean Studio Kurta Models to Add (Target = 10 Models Total)
To achieve crisp `1080p` studio quality (matching reference style `https://www.youtube.com/shorts/Ifau8bx7tiA`), record **one 2-minute 1080p clip** (or 1 crisp waist-up photo + 1 base video) for each new look:
7. **Model 7 — Saffron / Bhagwa Silk Kurta** (Morning Sadhana & Pranayama classes)
8. **Model 8 — Pure White Kurta + Spiritual Shawl / Stole** (Swar Yoga Philosophy & Upanishads)
9. **Model 9 — Sky-Blue / Beige Linen Kurta at Clean Studio Desk** (International Reels, Shorts & English courses)
10. **Model 10 — Maroon / Navy Kurta + Modi Jacket** (Scientific Breathwork & Executive Seminars)

### 2-Minute Recording Checklist for Each New Kurta Look
- **Camera:** 1080p (1920x1080 or 1080x1920), eye-level tripod, **looking straight into the lens** (avoid turning sideways toward a whiteboard).
- **Framing:** Half-body (waist-up), hands resting comfortably on a desk/lap with gentle natural gestures.
- **Lighting & Background:** Soft light in front of your face, clean uncluttered or softly blurred background (no Zoom `"Mohan Kalburgi"` label overlay).
- **Delivery:** Speak naturally in Hindi or English for **90–120 seconds**, smiling gently and keeping **1-second silent pauses** between sentences so mouth-resting frames are clean.

---

## 5. Minimum 10-Minute Video -> 30–40 Minute Full Lesson Assembly

Long lectures are engineered in modular **10-minute blocks** so GPU renders never time out or lose memory, and can then be assembled into **30–40 minute full classes**:

1. **Optional 30-Min -> 10-Min Condenser (from Zoom Recordings):**
   - `Faster-Whisper` transcribes the raw 30–40 min lecture.
   - AI condenses chit-chat/repetition into a crisp **~1,450-word (10-minute)** script (preserving 100% of Swar Yoga techniques and sacred nouns).
2. **Safe 60-Second Chunked GPU Rendering (for any 10+ min script):**
   - **Rule:** Never feed a 15,000-frame (`10m @ 25fps`) tensor into GPU memory at once.
   - Split script into **10 × ~1-minute paragraphs** -> synthesize voice per chunk -> run **1080p lip-sync + GFPGAN** per 60s chunk (varying slightly across 2–3 natural clips/looks or seamless reverse-loop motion) -> stitch all chunks cleanly via `ffmpeg -f concat -c copy` + burn bold chest-level subtitles (`Ifau8bx7tiA` style).
3. **Combining 3–4 Videos Into a 30–40 Minute Topic Class:**
   - Upload/render **Part 1 (10m) + Part 2 (10m) + Part 3 (10m) + Part 4 (10m)** for the same topic (each part can even use a fresh angle or kurta model if desired).
   - Either:
     - **Option A (Playlist Sections):** Add Parts 1–4 sequentially inside the same E-Learning course chapter (`bunnyCourseRepository`), OR
     - **Option B (Auto-Merge MP4):** Run an `ffmpeg -f concat -safe 0 -i parts.txt -c copy topic_full_40min.mp4` merge job in Bunny Storage so students get one seamless **30–40 minute class** per language!

---

## 6. Voice Quality & 1080p Video Engine Upgrade Roadmap (Pending Part 1–3 Work)

### Learned from Live Kaggle Free GPU Testing (`inh_render_ba129695c92f`)
- **What worked cleanly at ₹0:** Kaggle `T4 x2` (`15.64 GB VRAM`) verified job claiming, Bunny CDN upload (`https://swaryogacrm.b-cdn.net/avatar-renders/inh_render_ba129695c92f_1797961947.mp4`), and end-to-end DB completion.
- **Exact gaps to upgrade before Hostinger RTX 4090 batch runs:**
  1. **Zero-Garble Voice (`Edge-TTS + OpenVoice v2` + single clean 10s reference):**
     - `XTTS-v2` with stitched multi-cut audio garbled some Hindi Devanagari syllables.
     - **Fix:** Extract **one unbroken, crystal-clear 10-second reference WAV (`mohan_clean_10s.wav`)** and route **ALL 43 languages** through **Edge-TTS (perfect native pronunciation + emotion prosody) -> OpenVoice v2 Tone Color Converter (Mohan Sir voice timbre)** (with `F5-TTS` / `Chatterbox` optional for English/Hindi).
  2. **True `1080p` Diffusion Lip-Sync + Sharpener (Instead of `640x360` Wav2Lip):**
     - On **Hostinger RTX 4090 (`24 GB VRAM`, `64 GB RAM`, `Ubuntu 24.04`)**, replace `--resize_factor 2` (`640x360`) with **1080p LatentSync / MuseTalk 1.5 + GFPGAN v1.4 ONNX face restoration**.
  3. **60-Second Chunked Renderer (`10m` -> `30–40m` Merger):**
     - Update `scripts/avatar-gpu-adapter-server.py` to chunk scripts >= 90 seconds into ~60s segments cleanly, plus add an `assemble-topic` endpoint to stitch 3–4 rendered parts into one 30–40m MP4.
  4. **Bold Auto-Subtitles (`ASS / SRT` Burn-In):**
     - Generate word-timed captions via `Faster-Whisper` and burn clean readable captions onto the lower torso area.
  5. **10-Model Kurta Catalog + Studio UI Refresh:**
     - Clean up stale `"no renderer"` / `"in development"` headers in `app/admin/crm/mohan-rag/avatar-studio/page.tsx` and list all **10 Mohan Kurta Models** cleanly across Avatar Studio & RAG Clone Studio.

---

## 7. Quick Operations Checklist When Rendering a Batch

1. **Top up Hostinger GPU Credits** (RTX 4090 @ `48 credits/hr` ≈ ₹44/hr, `Ubuntu 24.04`, `64 GB RAM`, `100 GB SSD`).
2. **Prepare Scripts in CRM:** Open **RAG Management** -> verify/proofread Hindi/English teaching text (with emotion tags) -> click **`🎬 Clone Video (43 Langs)`** -> select Kurta Model (1–10) + target languages -> click **Queue**.
3. **Start GPU Worker (One Command on Hostinger GPU):**
   - Run `scripts/deploy-gpu-avatar-renderer.sh` on the RTX 4090 instance so `avatar-gpu-adapter-server.py` + `inhouse-avatar-worker.py` run continuously.
4. **Auto-Completion & Cost Control:**
   - Every finished 10-min MP4 automatically uploads to Bunny CDN and updates Bunny DB (`completed` / `100%`).
   - Optionally merge 3–4 parts into the 30–40 min E-Learning topic video.
   - **Immediately Stop/Destroy the Hostinger GPU instance** once queue count reaches `0` so billing stops.
