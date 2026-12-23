#!/usr/bin/env python3
"""
Swar Yoga In-House Neural AI Avatar & Multilingual Dubbing GPU Inference Server
===============================================================================
Supports:
  1. avatar_render: Render Mohan Sir talking avatar video for any script or pre-generated audio
  2. dub_class: Full course/lecture multilingual dubbing pipeline:
     - Extracts audio -> Faster-Whisper transcription -> Swar Yoga Translator (/api/avatar/translate)
     - Clones Mohan Sir voice via Coqui XTTS-v2 (global languages + Hindi/English) or Edge-TTS fallback
     - Lip-syncs talking frames via MuseTalk (when installed) or ffmpeg NVENC/H264 sync
     - Uploads finished MP4 directly to Bunny Storage CDN and returns durable HTTPS video_url
"""

import argparse
import glob
import hmac
import http.server
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

INFERENCE_TOKEN = os.environ.get("AVATAR_INFERENCE_TOKEN", "")
SWAR_API_BASE_URL = os.environ.get("SWAR_API_BASE_URL", "https://swaryoga.com").rstrip("/")
BUNNY_STORAGE_API_KEY = os.environ.get("BUNNY_STORAGE_API_KEY") or os.environ.get("BUNNY_STORAGE_KEY", "")
BUNNY_STORAGE_ZONE = os.environ.get("BUNNY_STORAGE_ZONE_NAME") or os.environ.get("BUNNY_STORAGE_ZONE", "swaryogadb")
BUNNY_CDN_HOST = (os.environ.get("BUNNY_STORAGE_CDN_HOST") or "swaryogacrm.b-cdn.net").replace("https://", "").rstrip("/")
MUSETALK_DIR = os.environ.get("MUSETALK_DIR") or os.path.expanduser("~/MuseTalk")
WAV2LIP_DIR = os.environ.get("WAV2LIP_DIR") or os.path.expanduser("~/Wav2Lip")
LIVEPORTRAIT_DIR = os.environ.get("LIVEPORTRAIT_DIR") or os.path.expanduser("~/LivePortrait")
OPENVOICE_DIR = os.environ.get("OPENVOICE_DIR") or os.path.expanduser("~/OpenVoice")
GFPGAN_ONNX_PATH = os.environ.get("GFPGAN_ONNX_PATH") or "/kaggle/working/models/gfpgan_1.4.onnx"
SWAR_WORK_DIR = os.environ.get("SWAR_WORK_DIR") or ("/kaggle/working/.work" if os.path.isdir("/kaggle/working") else "/tmp")
DEFAULT_REF_VOICE_URL = os.environ.get(
    "MOHAN_REF_VOICE_URL",
    "https://swaryogacrm.b-cdn.net/avatar-voices/mohan_clean_10s.wav",
)

XTTS_LANG_MAP = {
    "en": "en", "hi": "hi", "es": "es", "fr": "fr", "de": "de", "it": "it",
    "pt": "pt", "pl": "pl", "tr": "tr", "ru": "ru", "nl": "nl", "cs": "cs",
    "ar": "ar", "zh": "zh-cn", "ja": "ja", "hu": "hu", "ko": "ko",
}

EDGE_VOICE_MAP = {
    "en": "en-IN-PrabhatNeural", "hi": "hi-IN-MadhurNeural", "mr": "mr-IN-ManoharNeural",
    "kn": "kn-IN-GaganNeural", "gu": "gu-IN-NiranjanNeural", "ta": "ta-IN-ValluvarNeural",
    "te": "te-IN-MohanNeural", "es": "es-ES-AlvaroNeural", "fr": "fr-FR-HenriNeural",
    "de": "de-DE-ConradNeural", "ru": "ru-RU-DmitryNeural", "ja": "ja-JP-KeitaNeural",
    "zh": "zh-CN-YunxiNeural", "ar": "ar-SA-HamedNeural", "pt": "pt-BR-AntonioNeural",
    "it": "it-IT-DiegoNeural", "nl": "nl-NL-MaartenNeural", "tr": "tr-TR-AhmetNeural",
    "sv": "sv-SE-MattiasNeural", "no": "nb-NO-FinnNeural", "da": "da-DK-JeppeNeural",
    "fi": "fi-FI-HarriNeural", "pl": "pl-PL-MarekNeural", "uk": "uk-UA-OstapNeural",
    "ro": "ro-RO-EmilNeural", "cs": "cs-CZ-AntoninNeural", "hu": "hu-HU-TamasNeural",
    "el": "el-GR-NestorasNeural", "he": "he-IL-AvriNeural", "vi": "vi-VN-NamMinhNeural",
    "th": "th-TH-NiwatNeural", "id": "id-ID-ArdiNeural", "ms": "ms-MY-OsmanNeural",
    "fil": "fil-PH-AngeloNeural", "ko": "ko-KR-InJoonNeural", "sw": "sw-KE-RafikiNeural",
    "fa": "fa-IR-FaridNeural", "sk": "sk-SK-LukasNeural",
}

_XTTS_MODEL = None
_WHISPER_MODEL = None


def check_runtime_capabilities():
    gpu_info = {"cuda_available": False, "device_name": "Not checked", "device_count": 0, "torch_version": None}
    try:
        import torch
        cuda_ok = torch.cuda.is_available()
        gpu_info = {
            "cuda_available": cuda_ok,
            "device_name": torch.cuda.get_device_name(0) if cuda_ok else "CPU",
            "device_count": torch.cuda.device_count() if cuda_ok else 0,
            "torch_version": torch.__version__,
        }
    except ImportError:
        pass

    has_ffmpeg = shutil.which("ffmpeg") is not None
    has_whisper = importlib.util.find_spec("faster_whisper") is not None
    has_xtts = importlib.util.find_spec("TTS") is not None
    has_edge_tts = shutil.which("edge-tts") is not None
    has_mmpose = importlib.util.find_spec("mmpose") is not None
    has_musetalk = has_mmpose and os.path.isdir(MUSETALK_DIR) and os.path.isfile(os.path.join(MUSETALK_DIR, "scripts", "inference.py"))
    has_wav2lip = os.path.isdir(WAV2LIP_DIR) and os.path.isfile(os.path.join(WAV2LIP_DIR, "checkpoints", "wav2lip_gan.pth"))
    has_liveportrait = os.path.isdir(LIVEPORTRAIT_DIR) and os.path.isfile(os.path.join(LIVEPORTRAIT_DIR, "inference.py"))
    has_openvoice = os.path.isdir(OPENVOICE_DIR) and os.path.isdir(os.path.join(OPENVOICE_DIR, "checkpoints_v2"))
    has_gfpgan = os.path.isfile(GFPGAN_ONNX_PATH)

    return {
        "gpu": gpu_info,
        "ffmpeg": has_ffmpeg,
        "faster_whisper": has_whisper,
        "xtts_v2": has_xtts,
        "edge_tts": has_edge_tts,
        "musetalk": has_musetalk,
        "wav2lip": has_wav2lip,
        "liveportrait": has_liveportrait,
        "openvoice_v2": has_openvoice,
        "gfpgan": has_gfpgan,
        "bunny_storage_configured": bool(BUNNY_STORAGE_API_KEY and BUNNY_STORAGE_ZONE),
    }


def download_file(url: str, dest_path: str, timeout: int = 300):
    req = urllib.request.Request(url, headers={"User-Agent": "SwarYogaGPUWorker/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp, open(dest_path, "wb") as f:
        shutil.copyfileobj(resp, f)


def get_media_duration(file_path: str) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", file_path,
        ],
        text=True,
    ).strip()
    return max(1.0, float(out))


def release_audio_models():
    global _XTTS_MODEL, _WHISPER_MODEL
    try:
        if _XTTS_MODEL is not None:
            del _XTTS_MODEL
            _XTTS_MODEL = None
        if _WHISPER_MODEL is not None:
            del _WHISPER_MODEL
            _WHISPER_MODEL = None
        import gc
        import torch
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
        print("[GPU-Adapter] Released audio models & cleared CUDA cache before video step.", flush=True)
    except Exception as exc:
        print(f"[GPU-Adapter] release_audio_models warning: {exc}", flush=True)


def get_xtts_model():
    global _XTTS_MODEL
    if _XTTS_MODEL is None:
        os.environ["COQUI_TOS_AGREED"] = "1"
        os.environ["TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD"] = "1"
        print("[GPU-Adapter] Loading Coqui XTTS-v2 model...", flush=True)
        from TTS.api import TTS
        import torch
        device = "cuda" if torch.cuda.is_available() else "cpu"
        _XTTS_MODEL = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to(device)
        print(f"[GPU-Adapter] XTTS-v2 loaded on {device}.", flush=True)
    return _XTTS_MODEL


def get_whisper_model():
    global _WHISPER_MODEL
    if _WHISPER_MODEL is None:
        from faster_whisper import WhisperModel
        import torch
        device = "cuda" if torch.cuda.is_available() else "cpu"
        compute_type = "float16" if device == "cuda" else "int8"
        _WHISPER_MODEL = WhisperModel("large-v3", device=device, compute_type=compute_type)
    return _WHISPER_MODEL


def translate_text(text: str, target_lang: str, mode: str = "strict_exact") -> str:
    payload = json.dumps({"script": text, "targetLang": target_lang, "mode": mode}).encode("utf-8")
    req = urllib.request.Request(
        f"{SWAR_API_BASE_URL}/api/avatar/translate",
        data=payload,
        method="POST",
        headers={"Content-Type": "application/json", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return (data.get("translatedScript") or data.get("translatedText") or data.get("result") or text).strip()


def get_vram_gb() -> float:
    try:
        import torch
        if torch.cuda.is_available():
            return round(torch.cuda.get_device_properties(0).total_memory / 1e9, 2)
    except Exception:
        pass
    return 0.0


def synthesize_voice_segment(
    text: str,
    lang: str,
    ref_wav_path: str,
    out_wav_path: str,
    isolate_process: bool = False,
    voice_engine_pref: str = "openvoice_edge",
):
    # Optional explicit XTTS-v2 path (only when requested; Edge-TTS + OpenVoice v2 is default for zero garbling across 43 langs)
    xtts_lang = XTTS_LANG_MAP.get(lang.lower())
    if voice_engine_pref == "xtts" and xtts_lang and os.path.isfile(ref_wav_path):
        try:
            if isolate_process:
                env = os.environ.copy()
                env["COQUI_TOS_AGREED"] = "1"
                env["TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD"] = "1"
                xtts_code = (
                    "import os, torch\n"
                    "from TTS.api import TTS\n"
                    "device = 'cuda' if torch.cuda.is_available() else 'cpu'\n"
                    "tts = TTS('tts_models/multilingual/multi-dataset/xtts_v2').to(device)\n"
                    "tts.tts_to_file(text=os.environ['SWAR_TTS_TEXT'], speaker_wav=os.environ['SWAR_TTS_REF'], language=os.environ['SWAR_TTS_LANG'], file_path=os.environ['SWAR_TTS_OUT'])\n"
                )
                env["SWAR_TTS_TEXT"] = text
                env["SWAR_TTS_REF"] = ref_wav_path
                env["SWAR_TTS_LANG"] = xtts_lang
                env["SWAR_TTS_OUT"] = out_wav_path
                subprocess.run([sys.executable, "-u", "-c", xtts_code], env=env, check=True, timeout=600)
                return "xtts_v2_clone"
            tts = get_xtts_model()
            tts.tts_to_file(text=text, speaker_wav=ref_wav_path, language=xtts_lang, file_path=out_wav_path)
            return "xtts_v2_clone"
        except Exception as exc:
            print(f"[GPU-Adapter] XTTS fallback to Edge-TTS+OpenVoice for {lang}: {exc}", flush=True)

    # Parse emotion tags ([pause:1.5s], [calm], [smiling], [emphasis], [inspirational]) -> crystal-clear Edge-TTS prosody
    voice = EDGE_VOICE_MAP.get(lang.lower(), "en-IN-PrabhatNeural")
    seg_dir = Path(out_wav_path).parent / f"edge_segs_{int(time.time() * 1000)}"
    seg_dir.mkdir(parents=True, exist_ok=True)
    tokens = re.split(r"(\[[a-zA-Z0-9_:\s.]+\])", text)

    rate = "+0%"
    pitch = "+0Hz"
    part_wavs = []
    idx = 0
    for tok in tokens:
        t = tok.strip()
        if not t:
            continue
        if t.startswith("[") and t.endswith("]"):
            inner = t[1:-1].strip().lower()
            pause_m = re.match(r"pause\s*[:\s]\s*([0-9.]+)", inner)
            if pause_m:
                sec = max(0.2, min(5.0, float(pause_m.group(1))))
                sil_wav = str(seg_dir / f"p_{idx:04d}.wav")
                subprocess.run(
                    ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", f"{sec:.2f}", sil_wav],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
                part_wavs.append(sil_wav)
                idx += 1
            elif any(k in inner for k in ("calm", "meditative", "peaceful", "slow", "spiritual")):
                rate, pitch = "-8%", "-2Hz"
            elif any(k in inner for k in ("emphasis", "excited", "inspirational", "laugh", "humorous")):
                rate, pitch = "+6%", "+2Hz"
            elif any(k in inner for k in ("smile", "smiling", "warm", "friendly", "welcoming")):
                rate, pitch = "+2%", "+1Hz"
            else:
                rate, pitch = "+0%", "+0Hz"
            continue

        clean_spoken = re.sub(r"\s+", " ", t).strip()
        if not clean_spoken:
            continue
        mp3_tmp = str(seg_dir / f"s_{idx:04d}.mp3")
        wav_tmp = str(seg_dir / f"s_{idx:04d}.wav")
        subprocess.run(
            ["edge-tts", "--voice", voice, f"--rate={rate}", f"--pitch={pitch}", "--text", clean_spoken, "--write-media", mp3_tmp],
            check=True,
        )
        subprocess.run(
            ["ffmpeg", "-y", "-i", mp3_tmp, "-ar", "24000", "-ac", "1", wav_tmp],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        part_wavs.append(wav_tmp)
        idx += 1

    edge_wav = out_wav_path + ".edge.wav"
    if not part_wavs:
        subprocess.run(["edge-tts", "--voice", voice, "--text", text[:3000], "--write-media", edge_wav + ".mp3"], check=True)
        subprocess.run(["ffmpeg", "-y", "-i", edge_wav + ".mp3", "-ar", "24000", "-ac", "1", edge_wav], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    elif len(part_wavs) == 1:
        shutil.copy2(part_wavs[0], edge_wav)
    else:
        clist = seg_dir / "concat.txt"
        clist.write_text("\n".join(f"file '{p}'" for p in part_wavs), encoding="utf-8")
        subprocess.run(
            ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(clist), "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", edge_wav],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
    shutil.rmtree(seg_dir, ignore_errors=True)

    # Apply OpenVoice v2 ToneColorConverter in isolated child process -> converts ALL 43 langs cleanly into Mohan Sir voice
    ov_ckpt = os.path.join(OPENVOICE_DIR, "checkpoints_v2", "converter")
    if os.path.isdir(ov_ckpt) and os.path.isfile(ref_wav_path):
        try:
            ov_code = (
                "import os, sys, torch\n"
                "sys.path.insert(0, os.environ['OPENVOICE_DIR'])\n"
                "from openvoice.api import ToneColorConverter\n"
                "from openvoice import se_extractor\n"
                "device = 'cuda:0' if torch.cuda.is_available() else 'cpu'\n"
                "ov_ckpt = os.path.join(os.environ['OPENVOICE_DIR'], 'checkpoints_v2', 'converter')\n"
                "conv = ToneColorConverter(os.path.join(ov_ckpt, 'config.json'), device=device)\n"
                "conv.load_ckpt(os.path.join(ov_ckpt, 'checkpoint.pth'))\n"
                "src_se, _ = se_extractor.get_se(os.environ['OV_SRC'], conv, vad=True)\n"
                "tgt_se, _ = se_extractor.get_se(os.environ['OV_REF'], conv, vad=True)\n"
                "conv.convert(audio_src_path=os.environ['OV_SRC'], src_se=src_se, tgt_se=tgt_se, output_path=os.environ['OV_OUT'], message='@SwarYoga')\n"
            )
            env = os.environ.copy()
            env["OPENVOICE_DIR"] = OPENVOICE_DIR
            env["OV_SRC"] = edge_wav
            env["OV_REF"] = ref_wav_path
            env["OV_OUT"] = out_wav_path
            subprocess.run([sys.executable, "-u", "-c", ov_code], env=env, check=True, timeout=600)
            if os.path.isfile(out_wav_path):
                return "openvoice_v2_clone"
        except Exception as exc:
            print(f"[GPU-Adapter] OpenVoice v2 fallback to raw Edge-TTS for {lang}: {exc}", flush=True)
    shutil.copy2(edge_wav, out_wav_path)
    return "edge_tts_neural"


def run_dub_class_pipeline(work_dir: Path, source_video_path: str, target_lang: str, ref_voice_url: str) -> tuple[str, str]:
    extracted_wav = str(work_dir / "source_16k.wav")
    subprocess.run(
        ["ffmpeg", "-y", "-i", source_video_path, "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", extracted_wav],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    ref_wav = str(work_dir / "mohan_ref.wav")
    if ref_voice_url:
        ref_dl = str(work_dir / "mohan_ref_raw")
        download_file(ref_voice_url, ref_dl)
        subprocess.run(
            ["ffmpeg", "-y", "-i", ref_dl, "-acodec", "pcm_s16le", "-ar", "22050", "-ac", "1", "-t", "20", ref_wav],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    else:
        subprocess.run(
            ["ffmpeg", "-y", "-i", extracted_wav, "-ar", "22050", "-ac", "1", "-t", "20", ref_wav],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    model = get_whisper_model()
    segments_iter, _ = model.transcribe(extracted_wav, beam_size=5, vad_filter=True)
    segments = [s for s in segments_iter if s.text and s.text.strip()]
    if not segments:
        raise RuntimeError("No spoken speech segments detected in source video.")

    # Free cached CUDA blocks before loading XTTS-v2 / MuseTalk on 16 GB Kaggle T4 GPUs
    try:
        import gc
        import torch
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
    except Exception:
        pass

    # Batch translate paragraphs cleanly, preserving segment cadence
    concat_list = work_dir / "concat.txt"
    engine_used = "edge_tts_neural"
    part_paths = []
    for idx, seg in enumerate(segments):
        translated = translate_text(seg.text.strip(), target_lang, mode="strict_exact")
        seg_wav = str(work_dir / f"seg_{idx:04d}.wav")
        engine_used = synthesize_voice_segment(translated, target_lang, ref_wav, seg_wav)
        part_paths.append(seg_wav)

    with open(concat_list, "w", encoding="utf-8") as cf:
        for p in part_paths:
            cf.write(f"file '{p}'\n")

    dubbed_wav = str(work_dir / "dubbed_full.wav")
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-c:a", "pcm_s16le", "-ar", "24000", dubbed_wav],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return dubbed_wav, engine_used


def run_liveportrait_animation(work_dir: Path, source_image_path: str, driving_video_path: str) -> str:
    """Animate any half-body portrait of Mohan Sir using natural expressions, blinks & head motion from a slim driving slice."""
    lp_infer = os.path.join(LIVEPORTRAIT_DIR, "inference.py")
    if not os.path.isfile(lp_infer) or not os.path.isfile(source_image_path):
        return ""
    out_dir = str(work_dir / "liveportrait_out")
    os.makedirs(out_dir, exist_ok=True)
    # Trim & downscale driving video to 7s @ 640px wide so LivePortrait extracts head/blink motion without exhausting Kaggle container RAM
    slim_driving = str(work_dir / "lp_driving_slim.mp4")
    subprocess.run(
        [
            "ffmpeg", "-y", "-t", "7", "-i", driving_video_path,
            "-vf", "scale=640:-2,fps=25", "-c:v", "libx264", "-preset", "fast", "-an", slim_driving,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    print(f"[GPU-Adapter] LivePortrait inference starting ({source_image_path})...", flush=True)
    try:
        subprocess.run(
            [
                "python3", "-u", lp_infer,
                "-s", source_image_path,
                "-d", slim_driving,
                "-o", out_dir,
                "--flag_crop_driving_video",
            ],
            cwd=LIVEPORTRAIT_DIR,
            check=True,
            timeout=1800,
        )
        candidates = sorted(glob.glob(os.path.join(out_dir, "**", "*.mp4"), recursive=True))
        # LivePortrait creates both *_concat.mp4 and the clean driven *.mp4; prefer non-concat output
        clean_mp4s = [c for c in candidates if "_concat" not in os.path.basename(c)]
        chosen = (clean_mp4s or candidates or [None])[0]
        return chosen or ""
    except Exception as exc:
        print(f"[GPU-Adapter] LivePortrait skipped (using driving clip directly): {exc}", flush=True)
        return ""


def render_lipsync_video(work_dir: Path, source_video_path: str, audio_wav_path: str, job_id: str, source_image_path: str = "", animate_portrait: bool = False) -> tuple[str, str]:
    output_mp4 = str(work_dir / f"{job_id}_final.mp4")
    engines_used = []

    base_video_for_lipsync = source_video_path
    if animate_portrait and source_image_path:
        lp_mp4 = run_liveportrait_animation(work_dir, source_image_path, source_video_path)
        if lp_mp4 and os.path.isfile(lp_mp4):
            base_video_for_lipsync = lp_mp4
            engines_used.append("liveportrait")

    # 1) Try MuseTalk ONLY if mmpose is actually installed
    musetalk_infer = os.path.join(MUSETALK_DIR, "scripts", "inference.py")
    if importlib.util.find_spec("mmpose") is not None and os.path.isfile(musetalk_infer):
        cfg_path = str(work_dir / "musetalk_cfg.yaml")
        out_dir = str(work_dir / "musetalk_out")
        os.makedirs(out_dir, exist_ok=True)
        with open(cfg_path, "w", encoding="utf-8") as f:
            f.write(f"task_0:\n  video_path: \"{base_video_for_lipsync}\"\n  audio_path: \"{audio_wav_path}\"\n")
        print(f"[GPU-Adapter] MuseTalk inference starting on {base_video_for_lipsync}...", flush=True)
        try:
            subprocess.run(
                [
                    "python3", "-u", "-m", "scripts.inference",
                    "--inference_config", cfg_path,
                    "--result_dir", out_dir,
                    "--use_float16",
                ],
                cwd=MUSETALK_DIR,
                check=True,
                timeout=3600,
            )
            candidates = sorted(glob.glob(os.path.join(out_dir, "**", "*.mp4"), recursive=True))
            if candidates:
                shutil.copy2(candidates[0], output_mp4)
                engines_used.append("musetalk")
                return output_mp4, "+".join(engines_used)
        except Exception as exc:
            print(f"[GPU-Adapter] MuseTalk fallback to Wav2Lip/ffmpeg: {exc}", flush=True)

    # 2) Wav2Lip GAN Lip-Sync (chunked every 60s so 10-minute renders never OOM; native 1080p resize_factor=1 on RTX 4090/5090 >=20GB VRAM)
    wav2lip_infer = os.path.join(WAV2LIP_DIR, "inference.py")
    wav2lip_ckpt = os.path.join(WAV2LIP_DIR, "checkpoints", "wav2lip_gan.pth")
    if os.path.isfile(wav2lip_infer) and os.path.isfile(wav2lip_ckpt):
        vram_gb = get_vram_gb()
        resize_factor = "1" if vram_gb >= 20.0 else "2"
        det_batch = "8" if vram_gb >= 20.0 else "4"
        chunk_dir = work_dir / f"w2l_chunks_{job_id}"
        chunk_dir.mkdir(parents=True, exist_ok=True)
        print(f"[GPU-Adapter] Wav2Lip GAN chunked inference starting (VRAM={vram_gb}GB, resize_factor={resize_factor})...", flush=True)
        try:
            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", audio_wav_path,
                    "-f", "segment", "-segment_time", "60", "-c", "copy",
                    str(chunk_dir / "aud_%03d.wav"),
                ],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            aud_chunks = sorted(glob.glob(str(chunk_dir / "aud_*.wav")))
            mp4_chunks = []
            for idx, ach in enumerate(aud_chunks):
                w2l_raw = str(chunk_dir / f"raw_{idx:03d}.mp4")
                w2l_enc = str(chunk_dir / f"enc_{idx:03d}.mp4")
                subprocess.run(
                    [
                        "python3", "-u", wav2lip_infer,
                        "--checkpoint_path", wav2lip_ckpt,
                        "--face", base_video_for_lipsync,
                        "--audio", ach,
                        "--outfile", w2l_raw,
                        "--pads", "0", "10", "0", "0",
                        "--resize_factor", resize_factor,
                        "--face_det_batch_size", det_batch,
                        "--wav2lip_batch_size", "64",
                    ],
                    cwd=WAV2LIP_DIR,
                    check=True,
                    timeout=1800,
                )
                subprocess.run(
                    [
                        "ffmpeg", "-y", "-i", w2l_raw,
                        "-c:v", "libx264", "-pix_fmt", "yuv420p",
                        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
                        w2l_enc,
                    ],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
                mp4_chunks.append(w2l_enc)
            if len(mp4_chunks) == 1:
                shutil.copy2(mp4_chunks[0], output_mp4)
            else:
                clist = chunk_dir / "mp4_concat.txt"
                clist.write_text("\n".join(f"file '{p}'" for p in mp4_chunks), encoding="utf-8")
                subprocess.run(
                    ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(clist), "-c", "copy", "-movflags", "+faststart", output_mp4],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
            engines_used.append(f"wav2lip_gan_rf{resize_factor}")
            return output_mp4, "+".join(engines_used)
        except Exception as exc:
            print(f"[GPU-Adapter] Wav2Lip fallback to ffmpeg mux: {exc}", flush=True)

    # 3) Clean FFmpeg video-loop + dubbed-audio alignment fallback (zero frame distortion)
    audio_dur = get_media_duration(audio_wav_path)
    video_codec = "h264_nvenc" if shutil.which("nvidia-smi") else "libx264"
    cmd = [
        "ffmpeg", "-y",
        "-stream_loop", "-1", "-i", base_video_for_lipsync,
        "-i", audio_wav_path,
        "-map", "0:v:0", "-map", "1:a:0",
        "-t", f"{audio_dur:.2f}",
        "-c:v", video_codec, "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k",
        "-movflags", "+faststart",
        output_mp4,
    ]
    proc = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0 and video_codec == "h264_nvenc":
        cmd[cmd.index("h264_nvenc")] = "libx264"
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    engines_used.append("ffmpeg_audio_dub")
    return output_mp4, "+".join(engines_used)


def burn_bold_subtitles(work_dir: Path, input_mp4: str, audio_wav: str, job_id: str) -> str:
    """Transcribe rendered audio via Faster-Whisper in an isolated subprocess and burn crisp bold chest-level subtitles."""
    if importlib.util.find_spec("faster_whisper") is None:
        return input_mp4
    srt_path = str(work_dir / f"{job_id}.srt")
    sub_code = (
        "import os, torch\n"
        "from faster_whisper import WhisperModel\n"
        "dev = 'cuda' if torch.cuda.is_available() else 'cpu'\n"
        "ctype = 'float16' if dev == 'cuda' else 'int8'\n"
        "model = WhisperModel('base', device=dev, compute_type=ctype)\n"
        "segs, _ = model.transcribe(os.environ['SUB_WAV'], vad_filter=True)\n"
        "def fmt(t):\n"
        "    h = int(t // 3600); m = int((t % 3600) // 60); s = int(t % 60); ms = int((t % 1) * 1000)\n"
        "    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'\n"
        "lines = []\n"
        "for i, seg in enumerate(segs, 1):\n"
        "    txt = (seg.text or '').strip()\n"
        "    if txt:\n"
        "        lines.append(f'{i}\\n{fmt(seg.start)} --> {fmt(seg.end)}\\n{txt}\\n')\n"
        "open(os.environ['SUB_SRT'], 'w', encoding='utf-8').write('\\n'.join(lines))\n"
    )
    try:
        env = os.environ.copy()
        env["SUB_WAV"] = audio_wav
        env["SUB_SRT"] = srt_path
        subprocess.run([sys.executable, "-u", "-c", sub_code], env=env, check=True, timeout=600)
        if not os.path.isfile(srt_path) or os.path.getsize(srt_path) == 0:
            return input_mp4
        subbed_mp4 = str(work_dir / f"{job_id}_subbed.mp4")
        escaped_srt = srt_path.replace("\\", "/").replace(":", "\\:")
        style = "FontName=DejaVu Sans,FontSize=20,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2,Shadow=1,MarginV=34"
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", input_mp4,
                "-vf", f"subtitles='{escaped_srt}':force_style='{style}'",
                "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart",
                subbed_mp4,
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        return subbed_mp4 if os.path.isfile(subbed_mp4) else input_mp4
    except Exception as exc:
        print(f"[GPU-Adapter] Subtitle burn skipped: {exc}", flush=True)
        return input_mp4


def upload_mp4_to_bunny(local_mp4_path: str, job_id: str) -> str:
    if not BUNNY_STORAGE_API_KEY:
        raise RuntimeError("BUNNY_STORAGE_API_KEY is required on GPU worker to upload rendered MP4s.")
    object_path = f"avatar-renders/{job_id}_{int(time.time())}.mp4"
    upload_url = f"https://storage.bunnycdn.com/{BUNNY_STORAGE_ZONE}/{object_path}"
    with open(local_mp4_path, "rb") as f:
        data = f.read()
    req = urllib.request.Request(
        upload_url,
        data=data,
        method="PUT",
        headers={"AccessKey": BUNNY_STORAGE_API_KEY, "Content-Type": "video/mp4"},
    )
    with urllib.request.urlopen(req, timeout=600) as resp:
        if resp.status not in (200, 201):
            raise RuntimeError(f"Bunny Storage upload failed with HTTP {resp.status}")
    return f"https://{BUNNY_CDN_HOST}/{object_path}"


class GPUAdapterHandler(http.server.BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, data: dict):
        try:
            body = json.dumps(data).encode("utf-8")
            self.send_response(status_code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        if self.path != "/health":
            self._send_json(404, {"error": "Not Found"})
            return
        caps = check_runtime_capabilities()
        self._send_json(200, {
            "status": "healthy",
            "service_ready": True,
            "inference_token_configured": bool(INFERENCE_TOKEN),
            **caps,
            "timestamp": time.time(),
        })

    def do_POST(self):
        if self.path != "/render":
            self._send_json(404, {"error": "Not Found"})
            return
        if not INFERENCE_TOKEN:
            self._send_json(503, {"error": "AVATAR_INFERENCE_TOKEN is not configured."})
            return

        auth_header = self.headers.get("Authorization", "")
        if not hmac.compare_digest(auth_header, f"Bearer {INFERENCE_TOKEN}"):
            self._send_json(401, {"error": "Unauthorized: Invalid AVATAR_INFERENCE_TOKEN"})
            return

        content_len = int(self.headers.get("Content-Length") or "0")
        raw_body = self.rfile.read(content_len)
        try:
            payload = json.loads(raw_body.decode("utf-8"))
        except Exception:
            self._send_json(400, {"error": "Invalid JSON body"})
            return

        job_id = str(payload.get("job_id") or f"render_{int(time.time())}")
        source_video_url = str(payload.get("source_video_url") or "").strip()
        source_image_url = str(payload.get("source_image_url") or "").strip()
        animate_portrait = bool(payload.get("animate_portrait", False))
        audio_url = str(payload.get("audio_url") or "").strip()
        script = str(payload.get("script") or "").strip()
        language = str(payload.get("language") or "hi").strip()
        dub_mode = str(payload.get("dub_mode") or "avatar_render").strip()
        ref_voice_url = str(payload.get("reference_voice_url") or DEFAULT_REF_VOICE_URL).strip()

        if not source_video_url:
            self._send_json(400, {"error": "source_video_url is required."})
            return

        work_dir = Path(SWAR_WORK_DIR) / f"swar_render_{job_id}"
        work_dir.mkdir(parents=True, exist_ok=True)
        print(f"[GPU-Adapter] Stage 1 job {job_id} work_dir={work_dir}", flush=True)
        try:
            source_vid_local = str(work_dir / "source_video.mp4")
            if ".m3u8" in source_video_url:
                subprocess.run(
                    ["ffmpeg", "-y", "-i", source_video_url, "-c", "copy", source_vid_local],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
            else:
                download_file(source_video_url, source_vid_local)

            voice_engine_pref = str(payload.get("voice_engine") or "openvoice_edge").strip()
            burn_subs = bool(payload.get("burn_subtitles", True))
            voice_engine = "prebuilt_audio"
            audio_wav = str(work_dir / "audio_24k.wav")

            if dub_mode == "dub_class":
                audio_wav, voice_engine = run_dub_class_pipeline(
                    work_dir, source_vid_local, language, ref_voice_url
                )
            elif payload.get("audio_source") == "recorded" and audio_url:
                audio_dl = str(work_dir / "audio_raw")
                download_file(audio_url, audio_dl)
                subprocess.run(
                    ["ffmpeg", "-y", "-i", audio_dl, "-ar", "24000", "-ac", "1", audio_wav],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
            elif ref_voice_url and script and payload.get("use_voice_clone", True):
                ref_dl = str(work_dir / "ref_voice_raw")
                ref_wav = str(work_dir / "ref_voice.wav")
                download_file(ref_voice_url, ref_dl)
                subprocess.run(
                    ["ffmpeg", "-y", "-i", ref_dl, "-ar", "22050", "-ac", "1", "-t", "20", ref_wav],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                voice_engine = synthesize_voice_segment(script, language, ref_wav, audio_wav, isolate_process=True, voice_engine_pref=voice_engine_pref)
            elif audio_url:
                audio_dl = str(work_dir / "audio_raw")
                download_file(audio_url, audio_dl)
                subprocess.run(
                    ["ffmpeg", "-y", "-i", audio_dl, "-ar", "24000", "-ac", "1", audio_wav],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
            elif script:
                voice_engine = synthesize_voice_segment(script, language, "", audio_wav, voice_engine_pref=voice_engine_pref)
            else:
                raise RuntimeError("Either audio_url, script, or dub_mode=dub_class is required.")

            print(f"[GPU-Adapter] Stage 2 voice ready ({voice_engine}) for {job_id}", flush=True)
            release_audio_models()

            source_img_local = ""
            if animate_portrait and source_image_url:
                source_img_local = str(work_dir / "source_portrait.jpg")
                download_file(source_image_url, source_img_local)

            print(f"[GPU-Adapter] Stage 3 rendering video (animate_portrait={animate_portrait}) for {job_id}", flush=True)
            final_mp4, render_engine = render_lipsync_video(
                work_dir, source_vid_local, audio_wav, job_id,
                source_image_path=source_img_local,
                animate_portrait=animate_portrait,
            )
            if burn_subs:
                final_mp4 = burn_bold_subtitles(work_dir, final_mp4, audio_wav, job_id)
            print(f"[GPU-Adapter] Stage 4 uploading {final_mp4} ({render_engine}) to Bunny CDN", flush=True)
            duration_seconds = round(get_media_duration(final_mp4), 2)
            bunny_url = upload_mp4_to_bunny(final_mp4, job_id)

            self._send_json(200, {
                "success": True,
                "job_id": job_id,
                "video_url": bunny_url,
                "duration_seconds": duration_seconds,
                "voice_engine": voice_engine,
                "render_engine": render_engine,
            })
        except Exception as exc:
            print(f"[GPU-Adapter] Render failed for {job_id}: {exc}", flush=True)
            self._send_json(500, {"success": False, "error": str(exc)})
        finally:
            shutil.rmtree(work_dir, ignore_errors=True)

    def log_message(self, format_string, *args):
        print(f"[GPU-Adapter] {format_string % args}", flush=True)


def run_server(port: int = 8080):
    server_address = ("", port)
    httpd = http.server.ThreadingHTTPServer(server_address, GPUAdapterHandler)
    print(f"[GPU-Adapter] Neural Avatar & Multilingual Dubbing Server listening on port {port}.", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        httpd.server_close()
        print("[GPU-Adapter] Server stopped.", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Swar Yoga GPU Neural Inference Server")
    parser.add_argument("--port", type=int, default=8080, help="Port to listen on")
    args = parser.parse_args()
    run_server(args.port)
