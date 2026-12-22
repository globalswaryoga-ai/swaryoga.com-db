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
    '# Step 2: Install lightweight inference deps (--no-cache-dir prevents Kaggle RAM/disk OOM) + OpenVoice v2 + LivePortrait + MuseTalk + GFPGAN',
    'import os, subprocess, urllib.request',
    'os.environ["PIP_NO_CACHE_DIR"] = "1"',
    '!pip install --no-cache-dir -q faster-whisper edge-tts requests huggingface_hub omegaconf onnxruntime-gpu pyyaml imageio imageio-ffmpeg scikit-image rich tyro einops albumentations diffusers transformers accelerate librosa soundfile',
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
    '# 2) OpenVoice v2 Tone Color Converter (clones voice across Marathi, Gujarati, Kannada, Tamil, Telugu + all 43 langs)',
    'if not os.path.isdir("/kaggle/working/OpenVoice"):',
    '    subprocess.run(["git", "clone", "--depth", "1", "https://github.com/myshell-ai/OpenVoice.git", "/kaggle/working/OpenVoice"], check=False)',
    'if os.path.isdir("/kaggle/working/OpenVoice"):',
    '    subprocess.run(["pip", "install", "--no-cache-dir", "-q", "--no-deps", "-e", "/kaggle/working/OpenVoice"], check=False)',
    '    try:',
    '        from huggingface_hub import snapshot_download',
    '        ov_dir = "/kaggle/working/OpenVoice/checkpoints_v2"',
    '        if not os.path.isdir(ov_dir):',
    '            snapshot_download("myshell-ai/OpenVoiceV2", local_dir=ov_dir)',
    '            print("OpenVoice v2 checkpoints ready")',
    '    except Exception as exc:',
    '        print("OpenVoice v2 setup skipped:", exc)',
    '# 3) LivePortrait Half-Body Expression & Head Motion Animator (without overwriting Kaggle PyTorch/CUDA)',
    'if not os.path.isdir("/kaggle/working/LivePortrait"):',
    '    subprocess.run(["git", "clone", "--depth", "1", "https://github.com/KwaiVGI/LivePortrait.git", "/kaggle/working/LivePortrait"], check=False)',
    'if os.path.isdir("/kaggle/working/LivePortrait"):',
    '    try:',
    '        from huggingface_hub import snapshot_download',
    '        lp_weights = "/kaggle/working/LivePortrait/pretrained_weights"',
    '        if not os.path.isdir(lp_weights):',
    '            snapshot_download("KwaiVGI/LivePortrait", local_dir=lp_weights)',
    '            print("LivePortrait weights ready")',
    '    except Exception as exc:',
    '        print("LivePortrait weights skipped:", exc)',
    '# 4) MuseTalk Neural Lip-Sync setup + HuggingFace checkpoints (without overwriting Kaggle PyTorch/CUDA)',
    'if not os.path.isdir("/kaggle/working/MuseTalk"):',
    '    subprocess.run(["git", "clone", "--depth", "1", "https://github.com/TMElyralab/MuseTalk.git", "/kaggle/working/MuseTalk"], check=False)',
    'if os.path.isdir("/kaggle/working/MuseTalk"):',
    '    try:',
    '        from huggingface_hub import snapshot_download',
    '        models_dir = "/kaggle/working/MuseTalk/models"',
    '        os.makedirs(models_dir, exist_ok=True)',
    '        if not os.path.isfile(os.path.join(models_dir, "musetalk/pytorch_model.bin")):',
    '            snapshot_download("TMElyralab/MuseTalk", local_dir=models_dir)',
    '        if not os.path.isdir(os.path.join(models_dir, "sd-vae-ft-mse")):',
    '            snapshot_download("stabilityai/sd-vae-ft-mse", local_dir=os.path.join(models_dir, "sd-vae-ft-mse"))',
    '        if not os.path.isdir(os.path.join(models_dir, "whisper")):',
    '            snapshot_download("openai/whisper-tiny", local_dir=os.path.join(models_dir, "whisper"))',
    '        if not os.path.isdir(os.path.join(models_dir, "dwpose")):',
    '            snapshot_download("yzd-v/DWPose", local_dir=os.path.join(models_dir, "dwpose"))',
    '        print("MuseTalk checkpoints ready in", models_dir)',
    '    except Exception as exc:',
    '        print("MuseTalk weight download skipped (FFmpeg sync fallback active):", exc)',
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
    'os.environ["MUSETALK_DIR"] = "/kaggle/working/MuseTalk"',
    'os.environ["LIVEPORTRAIT_DIR"] = "/kaggle/working/LivePortrait"',
    'os.environ["OPENVOICE_DIR"] = "/kaggle/working/OpenVoice"',
    'os.environ["GFPGAN_ONNX_PATH"] = "/kaggle/working/models/gfpgan_1.4.onnx"',
    'os.environ["MOHAN_REF_VOICE_URL"] = "https://swaryogacrm.b-cdn.net/avatar-voices/mohan_master_voice_pack.wav"',
    'os.environ["AVATAR_WORKER_ID"] = "kaggle-free-t4-worker"',
    'os.environ["COQUI_TOS_AGREED"] = "1"',
    '',
    'print("Worker scripts written to", work_dir)',
  ].join('\n');

  const cell4Run = [
    '# Step 4: Start Neural GPU Adapter on 127.0.0.1:8080 and poll Swar Yoga queue',
    'import subprocess, time, urllib.request, json, sys',
    '',
    'adapter_log = open("/kaggle/working/adapter.log", "w")',
    'adapter_proc = subprocess.Popen(',
    '    [sys.executable, "/kaggle/working/swar_gpu/avatar-gpu-adapter-server.py", "--port", "8080"],',
    '    stdout=adapter_log,',
    '    stderr=subprocess.STDOUT,',
    ')',
    '',
    'for _ in range(15):',
    '    try:',
    '        with urllib.request.urlopen("http://127.0.0.1:8080/health", timeout=2) as r:',
    '            health = json.loads(r.read().decode())',
    '            print("Adapter Health:", json.dumps(health, indent=2))',
    '            break',
    '    except Exception:',
    '        time.sleep(1)',
    '',
    'print("\\n=== STARTING FOREGROUND QUEUE WORKER (Ctrl/Stop cell anytime to pause) ===\\n")',
    'try:',
    '    subprocess.run([sys.executable, "/kaggle/working/swar_gpu/inhouse-avatar-worker.py"], check=True)',
    'finally:',
    '    adapter_proc.terminate()',
    '    adapter_log.close()',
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
