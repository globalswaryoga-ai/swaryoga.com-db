#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CDN_BASE = 'https://swaryogacrm.b-cdn.net';
const OUT_DIR = process.argv[2] || path.join('/tmp', 'mohan_halfbody_bank');
fs.mkdirSync(OUT_DIR, { recursive: true });

const VOICE_SOURCES = [
  `${CDN_BASE}/voice-clones/dna-39/dna_voice_04f6e33e.mp3`,
  `${CDN_BASE}/voice-clones/dna-39/dna_voice_107fce87.mp3`,
  `${CDN_BASE}/voice-clones/dna-39/dna_voice_22f3e9d3.mp3`,
  `${CDN_BASE}/voice-clones/dna-39/dna_voice_2368fa4f.mp3`,
  `${CDN_BASE}/voice-clones/dna-39/dna_voice_250f6db9.mp3`,
];

const HALFBODY_LOOKS = [
  {
    id: 'halfbody_whiteboard_educator',
    label: 'Whiteboard Educator (Modi Jacket)',
    src: `${CDN_BASE}/avatar-studio/base-templates/master_educator_1min_1080p.mp4`,
    ss: '00:00:04',
    dur: '14',
    frameOffset: '00:00:08',
  },
  {
    id: 'halfbody_boardroom_modi',
    label: 'Standing Lecture (Modi Jacket)',
    src: `${CDN_BASE}/avatar-studio/base-templates/executive_boardroom_1min_1080p.mp4`,
    ss: '00:00:05',
    dur: '14',
    frameOffset: '00:00:09',
  },
  {
    id: 'halfbody_spiritual_acharya',
    label: 'Spiritual Acharya (Sea-Green Kurta)',
    src: `${CDN_BASE}/avatar-studio/base-templates/spiritual_acharya_1min_1080p.mp4`,
    ss: '00:00:04',
    dur: '14',
    frameOffset: '00:00:10',
  },
  {
    id: 'halfbody_green_kurta',
    label: 'Studio Master (Bright Green Kurta)',
    src: `${CDN_BASE}/avatar-studio/base-templates/mohan_sir_green_look_master_1080p.mp4`,
    ss: '00:00:04',
    dur: '14',
    frameOffset: '00:00:08',
  },
  {
    id: 'halfbody_zoom_hindi_kurta',
    label: 'Live Zoom Lecture (White Kurta)',
    src: `${CDN_BASE}/zoom-videos/${encodeURIComponent('2026-06-11 June swar yoga 7 days workshop- Hindi (speaker).mp4')}`,
    ss: '00:05:10',
    dur: '14',
    frameOffset: '00:05:14',
  },
  {
    id: 'halfbody_zoom_english_session',
    label: 'Live English Session (Speaker View)',
    src: `${CDN_BASE}/zoom-videos/${encodeURIComponent('2026-09-21 English Follow up session (speaker).mp4')}`,
    ss: '00:04:00',
    dur: '14',
    frameOffset: '00:04:05',
  },
];

function runFfmpeg(args) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    stdio: 'inherit',
  });
}

async function buildVoicePack() {
  const partPaths = [];
  for (let i = 0; i < VOICE_SOURCES.length; i++) {
    const outWav = path.join(OUT_DIR, `voice_part_${i}.wav`);
    console.log(`[Voice] Extracting denoised segment ${i + 1}/${VOICE_SOURCES.length}...`);
    runFfmpeg([
      '-i', VOICE_SOURCES[i],
      '-t', '12',
      '-af', 'highpass=f=85,afftdn=nf=-25,loudnorm=I=-16:TP=-1.5:LRA=11',
      '-ar', '24000',
      '-ac', '1',
      '-c:a', 'pcm_s16le',
      outWav,
    ]);
    partPaths.push(outWav);
  }

  const concatTxt = path.join(OUT_DIR, 'voice_concat.txt');
  fs.writeFileSync(concatTxt, partPaths.map((p) => `file '${p}'`).join('\n'), 'utf8');
  const masterWav = path.join(OUT_DIR, 'mohan_master_voice_pack.wav');
  runFfmpeg([
    '-f', 'concat',
    '-safe', '0',
    '-i', concatTxt,
    '-ar', '24000',
    '-ac', '1',
    '-c:a', 'pcm_s16le',
    masterWav,
  ]);
  for (const p of partPaths) fs.unlinkSync(p);
  fs.unlinkSync(concatTxt);
  console.log(`[Voice] Built ${masterWav}`);
  return masterWav;
}

async function buildHalfBodyBank() {
  const manifest = [];
  for (const item of HALFBODY_LOOKS) {
    const mp4Path = path.join(OUT_DIR, `${item.id}.mp4`);
    const jpgPath = path.join(OUT_DIR, `${item.id}_portrait.jpg`);
    console.log(`[HalfBody] Extracting ${item.id}...`);

    // Extract crisp 1080p normalized 25fps H.264 half-body motion clip (ideal for MuseTalk + LivePortrait)
    runFfmpeg([
      '-ss', item.ss,
      '-t', item.dur,
      '-i', item.src,
      '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,fps=25',
      '-c:v', 'libx264',
      '-preset', 'medium',
      '-crf', '18',
      '-pix_fmt', 'yuv420p',
      '-an',
      '-movflags', '+faststart',
      mp4Path,
    ]);

    // Extract matching 1080p half-body portrait frame for LivePortrait driving-from-still mode
    runFfmpeg([
      '-ss', item.frameOffset,
      '-i', item.src,
      '-vframes', '1',
      '-q:v', '2',
      jpgPath,
    ]);

    manifest.push({
      id: item.id,
      label: item.label,
      videoUrl: `${CDN_BASE}/avatar-studio/halfbody-bank/${item.id}.mp4`,
      portraitUrl: `${CDN_BASE}/avatar-studio/halfbody-bank/${item.id}_portrait.jpg`,
    });
  }

  const manifestPath = path.join(OUT_DIR, 'halfbody_manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify({ updatedAt: new Date().toISOString(), looks: manifest }, null, 2));
  console.log(`[HalfBody] Manifest written to ${manifestPath}`);
}

await buildVoicePack();
await buildHalfBodyBank();
console.log('DONE extracting Mohan Sir half-body + multi-lecture voice bank.');
