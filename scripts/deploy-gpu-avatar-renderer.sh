#!/usr/bin/env bash
# ==============================================================================
# Swar Yoga AI Avatar & 43-Language Studio - Hostinger RTX 4090 / 5090 Setup
# ==============================================================================
# Target Hardware: Hostinger RTX 4090 (24 GB VRAM) / RTX 5090 (32 GB VRAM), Ubuntu 24.04
#
# Installs & starts:
#   - PyTorch CUDA + onnxruntime-gpu
#   - Edge-TTS + OpenVoice v2 (zero-garble 43-language voice cloning to Mohan Sir)
#   - Faster-Whisper (bold chest-level auto-subtitles + 30m lecture transcription)
#   - Wav2Lip GAN (full 1080p resize_factor=1 on RTX 4090/5090) + GFPGAN v1.4 ONNX
#   - LivePortrait (optional still-portrait facial motion transfer)
#   - avatar-gpu-adapter-server.py (port 8080) + inhouse-avatar-worker.py
# ==============================================================================

set -euo pipefail

echo "=================================================================="
echo "SWAR YOGA AI CLONE: HOSTINGER RTX 4090 / 5090 WORKER SETUP"
echo "=================================================================="

if ! command -v nvidia-smi &> /dev/null; then
    echo "Error: nvidia-smi not found. This script requires an NVIDIA GPU with CUDA drivers."
    exit 1
fi

GPU_NAME=$(nvidia-smi --query-gpu=name --format=csv,noheader | head -n 1)
VRAM_MB=$(nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits | head -n 1)
echo "Detected NVIDIA GPU: ${GPU_NAME} (${VRAM_MB} MB VRAM)"

echo "Installing system dependencies..."
sudo apt-get update -y
sudo apt-get install -y ffmpeg git python3-pip python3-venv libgl1 libglib2.0-0 libsndfile1 fonts-dejavu-core

VENV_PATH="${HOME}/swar-avatar-env"
if [ ! -d "${VENV_PATH}" ]; then
    python3 -m venv "${VENV_PATH}"
fi
source "${VENV_PATH}/bin/activate"

export PIP_NO_CACHE_DIR=1
pip install --upgrade pip
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124 || \
    pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu121

pip uninstall -y onnxruntime >/dev/null 2>&1 || true
pip install \
    numpy scipy opencv-python-headless pillow soundfile librosa \
    edge-tts faster-whisper huggingface_hub omegaconf onnx onnxruntime-gpu \
    pyyaml imageio imageio-ffmpeg scikit-image rich tyro einops \
    albumentations diffusers transformers accelerate pykalman lmdb \
    ffmpeg-python unidecode requests

python3 -c "import torch; assert torch.cuda.is_available(), 'CUDA unavailable!'; print(f'CUDA Active: {torch.cuda.get_device_name(0)}')"

mkdir -p "${HOME}/models"
GFPGAN_ONNX_PATH="${HOME}/models/gfpgan_1.4.onnx"
if [ ! -f "${GFPGAN_ONNX_PATH}" ]; then
    curl -sL "https://swaryogacrm.b-cdn.net/avatar-studio/models/gfpgan_1.4.onnx" -o "${GFPGAN_ONNX_PATH}"
fi

# OpenVoice v2 (zero-garble 43-language voice tone clone)
OPENVOICE_DIR="${HOME}/OpenVoice"
if [ ! -d "${OPENVOICE_DIR}" ]; then
    git clone --depth 1 https://github.com/myshell-ai/OpenVoice.git "${OPENVOICE_DIR}"
fi
pip install --no-deps -e "${OPENVOICE_DIR}"
python3 - <<'PY'
import os
from huggingface_hub import snapshot_download
ckpt = os.path.expanduser("~/OpenVoice/checkpoints_v2")
if not os.path.isfile(os.path.join(ckpt, "converter/checkpoint.pth")):
    snapshot_download("myshell-ai/OpenVoiceV2", local_dir=ckpt)
PY

# LivePortrait (still-photo animation)
LIVEPORTRAIT_DIR="${HOME}/LivePortrait"
if [ ! -d "${LIVEPORTRAIT_DIR}" ]; then
    git clone --depth 1 https://github.com/KwaiVGI/LivePortrait.git "${LIVEPORTRAIT_DIR}"
fi
python3 - <<'PY'
import os
from huggingface_hub import snapshot_download
lp = os.path.expanduser("~/LivePortrait/pretrained_weights")
if not os.path.isfile(os.path.join(lp, "liveportrait/base_models/appearance_feature_extractor.pth")):
    snapshot_download("KwaiVGI/LivePortrait", local_dir=lp, ignore_patterns=["*.md", "docs/*"])
PY

# Wav2Lip GAN (full 1080p on RTX 4090/5090 + librosa>=0.10 fix)
WAV2LIP_DIR="${HOME}/Wav2Lip"
if [ ! -d "${WAV2LIP_DIR}" ]; then
    git clone --depth 1 https://github.com/Rudrabha/Wav2Lip.git "${WAV2LIP_DIR}"
fi
python3 - <<'PY'
ap = os.path.expanduser("~/Wav2Lip/audio.py")
import os
txt = open(ap).read()
if "librosa.filters.mel(hp.sample_rate, hp.n_fft" in txt:
    open(ap, "w").write(txt.replace("librosa.filters.mel(hp.sample_rate, hp.n_fft", "librosa.filters.mel(sr=hp.sample_rate, n_fft=hp.n_fft"))
PY
mkdir -p "${WAV2LIP_DIR}/checkpoints" "${WAV2LIP_DIR}/face_detection/detection/sfd"
[ -f "${WAV2LIP_DIR}/checkpoints/wav2lip_gan.pth" ] || curl -sL "https://huggingface.co/camenduru/Wav2Lip/resolve/main/checkpoints/wav2lip_gan.pth" -o "${WAV2LIP_DIR}/checkpoints/wav2lip_gan.pth"
[ -f "${WAV2LIP_DIR}/face_detection/detection/sfd/s3fd.pth" ] || curl -sL "https://huggingface.co/camenduru/Wav2Lip/resolve/main/face_detection/detection/sfd/s3fd.pth" -o "${WAV2LIP_DIR}/face_detection/detection/sfd/s3fd.pth"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ADAPTER_SCRIPT="${SCRIPT_DIR}/avatar-gpu-adapter-server.py"
WORKER_SCRIPT="${SCRIPT_DIR}/inhouse-avatar-worker.py"

export AVATAR_INFERENCE_PORT="${AVATAR_INFERENCE_PORT:-8080}"
export AVATAR_INFERENCE_URL="${AVATAR_INFERENCE_URL:-http://127.0.0.1:8080/render}"
export SWAR_API_BASE_URL="${SWAR_API_BASE_URL:-https://swaryoga.com}"
export WAV2LIP_DIR="${WAV2LIP_DIR}"
export LIVEPORTRAIT_DIR="${LIVEPORTRAIT_DIR}"
export OPENVOICE_DIR="${OPENVOICE_DIR}"
export GFPGAN_ONNX_PATH="${GFPGAN_ONNX_PATH}"
export MOHAN_REF_VOICE_URL="${MOHAN_REF_VOICE_URL:-https://swaryogacrm.b-cdn.net/avatar-voices/mohan_clean_10s.wav}"

echo "Starting Neural GPU Adapter Server on port ${AVATAR_INFERENCE_PORT}..."
nohup python3 -u "${ADAPTER_SCRIPT}" --port "${AVATAR_INFERENCE_PORT}" > "${HOME}/avatar-adapter.log" 2>&1 &
sleep 3

if curl -s "http://127.0.0.1:${AVATAR_INFERENCE_PORT}/health" | grep -q '"healthy"'; then
    echo "GPU Adapter Server is healthy!"
else
    echo "Warning: GPU Adapter Server health check failed. Inspect ${HOME}/avatar-adapter.log"
fi

if [ -n "${AVATAR_WORKER_TOKEN:-}" ] && [ -n "${AVATAR_INFERENCE_TOKEN:-}" ] && [ -n "${BUNNY_STORAGE_API_KEY:-}" ]; then
    echo "Starting Avatar Queue Worker poller..."
    nohup python3 -u "${WORKER_SCRIPT}" > "${HOME}/avatar-worker.log" 2>&1 &
    echo "Worker polling ${SWAR_API_BASE_URL} (logs: ${HOME}/avatar-worker.log)"
else
    echo "Set AVATAR_WORKER_TOKEN, AVATAR_INFERENCE_TOKEN, and BUNNY_STORAGE_API_KEY, then run:"
    echo "   source ${VENV_PATH}/bin/activate && python3 -u ${WORKER_SCRIPT}"
fi
