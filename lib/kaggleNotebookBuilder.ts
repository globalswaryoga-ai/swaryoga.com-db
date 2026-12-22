import fs from 'node:fs';
import path from 'node:path';

export interface KaggleNotebookConfig {
  swarApiBaseUrl: string;
  workerToken: string;
  inferenceToken: string;
  bunnyStorageApiKey: string;
  bunnyStorageZone: string;
  bunnyStorageCdnHost: string;
}

function readWorkerScript(fileName: string): string {
  const fullPath = path.join(process.cwd(), 'scripts', fileName);
  return fs.readFileSync(fullPath, 'utf8');
}

function splitLines(src: string): string[] {
  const lines = src.split('\n');
  return lines.map((line, i) => (i < lines.length - 1 ? `${line}\n` : line));
}

/**
 * Generates an executable Jupyter Notebook (.ipynb) configured for Kaggle Free GPU (T4 x2 / P100).
 * Reads the verified server/worker scripts straight from /scripts so there is zero code drift.
 */
export function buildKaggleWorkerNotebookJson(config: KaggleNotebookConfig): string {
  const adapterSource = readWorkerScript('avatar-gpu-adapter-server.py');
  const workerSource = readWorkerScript('inhouse-avatar-worker.py');

  const adapterB64 = Buffer.from(adapterSource, 'utf8').toString('base64');
  const workerB64 = Buffer.from(workerSource, 'utf8').toString('base64');

  const cell1CheckGpu = [
    '# Step 1: Check Kaggle GPU & install ffmpeg/libsndfile if needed',
    'import shutil, subprocess, torch',
    'print("PyTorch:", torch.__version__, "| CUDA available:", torch.cuda.is_available())',
    'if torch.cuda.is_available():',
    '    print("GPU:", torch.cuda.get_device_name(0), "| VRAM GB:", round(torch.cuda.get_device_properties(0).total_memory / 1e9, 2))',
    'else:',
    '    print("WARNING: Enable Settings -> Accelerator -> GPU T4 x2 (or P100) + Internet ON in Kaggle right panel!")',
    'if not shutil.which("ffmpeg"):',
    '    subprocess.run(["apt-get", "update", "-qq"], check=False)',
    '    subprocess.run(["apt-get", "install", "-y", "-qq", "ffmpeg", "libsndfile1"], check=False)',
    'print("ffmpeg:", shutil.which("ffmpeg"))',
  ].join('\n');

  const cell2InstallAi = [
    '# Step 2: Install lightweight inference deps (disk-backed /kaggle/working/.caches avoids Kaggle RAM/tmpfs OOM)',
    'import os, shutil, subprocess, urllib.request',
    'os.makedirs("/kaggle/working/.caches/hf", exist_ok=True)',
    'os.makedirs("/kaggle/working/.caches/tts", exist_ok=True)',
    'os.makedirs("/kaggle/working/.caches/torch", exist_ok=True)',
    'os.makedirs("/kaggle/working/.work", exist_ok=True)',
    'os.environ["PIP_NO_CACHE_DIR"] = "1"',
    'os.environ["HF_HOME"] = "/kaggle/working/.caches/hf"',
    'os.environ["TTS_HOME"] = "/kaggle/working/.caches/tts"',
    'os.environ["TORCH_HOME"] = "/kaggle/working/.caches/torch"',
    'os.environ["XDG_CACHE_HOME"] = "/kaggle/working/.caches/xdg"',
    'os.environ["XDG_DATA_HOME"] = "/kaggle/working/.caches/xdg_data"',
    '!pip uninstall -y -q onnxruntime >/dev/null 2>&1 || true',
    '!pip install --no-cache-dir -q --force-reinstall onnxruntime-gpu',
    '!pip install --no-cache-dir -q faster-whisper edge-tts requests huggingface_hub omegaconf onnx pyyaml imageio imageio-ffmpeg scikit-image rich tyro einops albumentations diffusers transformers accelerate librosa soundfile pykalman lmdb ffmpeg-python unidecode',
    '!pip install --no-cache-dir -q insightface || echo "insightface skipped; face analysis fallback active"',
    '# Coqui XTTS-v2 voice cloning (17 core global & Hindi/English languages)',
    '!pip install --no-cache-dir -q coqui-tts || echo "coqui-tts skipped; Edge-TTS + OpenVoice v2 active"',
    'os.makedirs("/kaggle/working/models", exist_ok=True)',
    '# 1) Download Mohan Sir GFPGAN v1.4 ONNX from fast Bunny CDN',
    'gfpgan_path = "/kaggle/working/models/gfpgan_1.4.onnx"',
    'if not os.path.isfile(gfpgan_path):',
    '    try:',
    '        urllib.request.urlretrieve("https://swaryogacrm.b-cdn.net/avatar-studio/models/gfpgan_1.4.onnx", gfpgan_path)',
    '        print("Downloaded GFPGAN v1.4 ONNX")',
    '    except Exception as exc:',
    '        print("GFPGAN download skipped:", exc)',
    '# 2) OpenVoice v2 Tone Color Converter',
    'if not os.path.isdir("/kaggle/working/OpenVoice"):',
    '    subprocess.run(["git", "clone", "--depth", "1", "https://github.com/myshell-ai/OpenVoice.git", "/kaggle/working/OpenVoice"], check=False)',
    'if os.path.isdir("/kaggle/working/OpenVoice"):',
    '    subprocess.run(["pip", "install", "--no-cache-dir", "-q", "--no-deps", "-e", "/kaggle/working/OpenVoice"], check=False)',
    '    try:',
    '        from huggingface_hub import snapshot_download',
    '        ov_dir = "/kaggle/working/OpenVoice/checkpoints_v2"',
    '        if not os.path.isfile(os.path.join(ov_dir, "converter/checkpoint.pth")):',
    '            snapshot_download("myshell-ai/OpenVoiceV2", local_dir=ov_dir)',
    '            print("OpenVoice v2 checkpoints ready")',
    '    except Exception as exc:',
    '        print("OpenVoice v2 setup skipped:", exc)',
    '# 3) LivePortrait Half-Body Expression & Head Motion Animator',
    'if not os.path.isdir("/kaggle/working/LivePortrait"):',
    '    subprocess.run(["git", "clone", "--depth", "1", "https://github.com/KwaiVGI/LivePortrait.git", "/kaggle/working/LivePortrait"], check=False)',
    'if os.path.isdir("/kaggle/working/LivePortrait"):',
    '    try:',
    '        from huggingface_hub import snapshot_download',
    '        lp_weights = "/kaggle/working/LivePortrait/pretrained_weights"',
    '        if not os.path.isfile(os.path.join(lp_weights, "liveportrait/base_models/appearance_feature_extractor.pth")):',
    '            snapshot_download("KwaiVGI/LivePortrait", local_dir=lp_weights, ignore_patterns=["*.md", "docs/*"])',
    '            print("LivePortrait weights ready")',
    '    except Exception as exc:',
    '        print("LivePortrait weights skipped:", exc)',
    '# 4) Wav2Lip GAN Neural Lip-Sync (pure PyTorch 2.11+ compatible, lightweight & fast on Kaggle T4)',
    'if not os.path.isdir("/kaggle/working/Wav2Lip"):',
    '    subprocess.run(["git", "clone", "--depth", "1", "https://github.com/Rudrabha/Wav2Lip.git", "/kaggle/working/Wav2Lip"], check=False)',
    'if os.path.isdir("/kaggle/working/Wav2Lip"):',
    '    audio_py = "/kaggle/working/Wav2Lip/audio.py"',
    '    if os.path.isfile(audio_py):',
    '        src_ap = open(audio_py, "r").read()',
    '        if "librosa.filters.mel(hp.sample_rate, hp.n_fft" in src_ap:',
    '            src_ap = src_ap.replace("librosa.filters.mel(hp.sample_rate, hp.n_fft", "librosa.filters.mel(sr=hp.sample_rate, n_fft=hp.n_fft")',
    '            open(audio_py, "w").write(src_ap)',
    '            print("Patched Wav2Lip/audio.py for librosa>=0.10")',
    '    os.makedirs("/kaggle/working/Wav2Lip/checkpoints", exist_ok=True)',
    '    os.makedirs("/kaggle/working/Wav2Lip/face_detection/detection/sfd", exist_ok=True)',
    '    w2l_ckpt = "/kaggle/working/Wav2Lip/checkpoints/wav2lip_gan.pth"',
    '    s3fd_ckpt = "/kaggle/working/Wav2Lip/face_detection/detection/sfd/s3fd.pth"',
    '    try:',
    '        if not os.path.isfile(w2l_ckpt):',
    '            urllib.request.urlretrieve("https://huggingface.co/camenduru/Wav2Lip/resolve/main/checkpoints/wav2lip_gan.pth", w2l_ckpt)',
    '        if not os.path.isfile(s3fd_ckpt):',
    '            urllib.request.urlretrieve("https://huggingface.co/camenduru/Wav2Lip/resolve/main/face_detection/detection/sfd/s3fd.pth", s3fd_ckpt)',
    '        print("Wav2Lip GAN & S3FD checkpoints ready")',
    '    except Exception as exc:',
    '        print("Wav2Lip checkpoint download skipped:", exc)',
    'shutil.rmtree("/kaggle/working/.caches/hf", ignore_errors=True)',
  ].join('\n');

  const cell3Config = [
    '# Step 3: Write Swar Yoga GPU Adapter + Worker scripts and configure credentials',
    'import base64, os, pathlib',
    '',
    'work_dir = pathlib.Path("/kaggle/working/swar_gpu")',
    'work_dir.mkdir(parents=True, exist_ok=True)',
    '',
    `ADAPTER_B64 = ${JSON.stringify(adapterB64)}`,
    `WORKER_B64 = ${JSON.stringify(workerB64)}`,
    '',
    '(work_dir / "avatar-gpu-adapter-server.py").write_bytes(base64.b64decode(ADAPTER_B64))',
    '(work_dir / "inhouse-avatar-worker.py").write_bytes(base64.b64decode(WORKER_B64))',
    '',
    `os.environ["SWAR_API_BASE_URL"] = ${JSON.stringify(config.swarApiBaseUrl)}`,
    `os.environ["AVATAR_WORKER_TOKEN"] = ${JSON.stringify(config.workerToken)}`,
    `os.environ["AVATAR_INFERENCE_TOKEN"] = ${JSON.stringify(config.inferenceToken)}`,
    'os.environ["AVATAR_INFERENCE_URL"] = "http://127.0.0.1:8080/render"',
    `os.environ["BUNNY_STORAGE_API_KEY"] = ${JSON.stringify(config.bunnyStorageApiKey)}`,
    `os.environ["BUNNY_STORAGE_ZONE_NAME"] = ${JSON.stringify(config.bunnyStorageZone)}`,
    `os.environ["BUNNY_STORAGE_CDN_HOST"] = ${JSON.stringify(config.bunnyStorageCdnHost)}`,
    'os.environ["HF_HOME"] = "/kaggle/working/.caches/hf"',
    'os.environ["TTS_HOME"] = "/kaggle/working/.caches/tts"',
    'os.environ["TORCH_HOME"] = "/kaggle/working/.caches/torch"',
    'os.environ["XDG_CACHE_HOME"] = "/kaggle/working/.caches/xdg"',
    'os.environ["XDG_DATA_HOME"] = "/kaggle/working/.caches/xdg_data"',
    'os.environ["SWAR_WORK_DIR"] = "/kaggle/working/.work"',
    'os.environ["MUSETALK_DIR"] = "/kaggle/working/MuseTalk"',
    'os.environ["WAV2LIP_DIR"] = "/kaggle/working/Wav2Lip"',
    'os.environ["LIVEPORTRAIT_DIR"] = "/kaggle/working/LivePortrait"',
    'os.environ["OPENVOICE_DIR"] = "/kaggle/working/OpenVoice"',
    'os.environ["GFPGAN_ONNX_PATH"] = "/kaggle/working/models/gfpgan_1.4.onnx"',
    'os.environ["MOHAN_REF_VOICE_URL"] = "https://swaryogacrm.b-cdn.net/avatar-voices/mohan_master_voice_pack.wav"',
    'os.environ["AVATAR_WORKER_ID"] = "kaggle-free-t4-worker"',
    'os.environ["COQUI_TOS_AGREED"] = "1"',
    'os.environ["TORCH_FORCE_NO_WEIGHTS_ONLY_LOAD"] = "1"',
    '',
    'print("Worker scripts written to", work_dir)',
  ].join('\n');

  const cell4Run = [
    '# Step 4: Start Neural GPU Adapter on 127.0.0.1:8080 (live pipe reader) and poll Swar Yoga queue',
    'import subprocess, time, urllib.request, json, sys, threading',
    '',
    'adapter_proc = subprocess.Popen(',
    '    [sys.executable, "-u", "/kaggle/working/swar_gpu/avatar-gpu-adapter-server.py", "--port", "8080"],',
    '    stdout=subprocess.PIPE,',
    '    stderr=subprocess.STDOUT,',
    '    text=True,',
    '    bufsize=1,',
    ')',
    '',
    'def _stream_adapter():',
    '    for line in adapter_proc.stdout:',
    '        print(line, end="", flush=True)',
    '',
    'threading.Thread(target=_stream_adapter, daemon=True).start()',
    '',
    'for _ in range(15):',
    '    try:',
    '        with urllib.request.urlopen("http://127.0.0.1:8080/health", timeout=2) as r:',
    '            health = json.loads(r.read().decode())',
    '            print("Adapter Health:", json.dumps(health, indent=2), flush=True)',
    '            break',
    '    except Exception:',
    '        time.sleep(1)',
    '',
    'print("\\n=== STARTING FOREGROUND QUEUE WORKER (Ctrl/Stop cell anytime to pause) ===\\n", flush=True)',
    'try:',
    '    subprocess.run([sys.executable, "-u", "/kaggle/working/swar_gpu/inhouse-avatar-worker.py"], check=True)',
    'finally:',
    '    adapter_proc.terminate()',
  ].join('\n');

  const notebook = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: {
        name: 'python3',
        display_name: 'Python 3',
        language: 'python',
      },
      language_info: { name: 'python' },
    },
    cells: [
      {
        cell_type: 'markdown',
        metadata: {},
        source: splitLines(
          [
            '# Swar Yoga Free Kaggle GPU Worker (Phase 2)',
            '',
            '**Before running:**',
            '1. On Kaggle right sidebar -> **Session options** -> **Accelerator: GPU T4 x2** (or **GPU P100**)',
            '2. Toggle **Internet: On**',
            '3. Click **Run All** — this notebook automatically polls your `swaryoga.com` E-Learning dubbing queue and uploads completed videos to Bunny CDN!',
          ].join('\n')
        ),
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: splitLines(cell1CheckGpu),
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: splitLines(cell2InstallAi),
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: splitLines(cell3Config),
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: splitLines(cell4Run),
      },
    ],
  };

  return JSON.stringify(notebook, null, 2) + '\n';
}
