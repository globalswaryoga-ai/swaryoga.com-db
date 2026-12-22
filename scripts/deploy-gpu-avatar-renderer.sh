#!/usr/bin/env bash
# ==============================================================================
# Swar Yoga AI Avatar & Multilingual Dubbing - GPU Worker Setup Script
# ==============================================================================
# Target Hardware: RTX 5090 / RTX 4090 / L40S / A100 on Ubuntu/Debian
#
# Installs & starts:
#   - PyTorch with CUDA
#   - Faster-Whisper (verbatim Hindi/Marathi/English speech transcription)
#   - Coqui XTTS-v2 (voice cloning in Mohan Sir's voice across 17 languages)
#   - Edge-TTS (regional neural speech for Marathi, Kannada, Telugu, Gujarati, etc.)
#   - MuseTalk (neural lip-sync inference engine when weights/repo available)
#   - avatar-gpu-adapter-server.py (port 8080) + inhouse-avatar-worker.py (queue poller)
# ==============================================================================

set -euo pipefail

echo "=================================================================="
echo "🧘 SWAR YOGA AI CLONE: RTX 5090 / 4090 WORKER SETUP"
echo "=================================================================="

if ! command -v nvidia-smi &> /dev/null; then
    echo "❌ Error: nvidia-smi not found. This script requires an NVIDIA GPU with CUDA drivers."
    exit 1
fi

GPU_NAME=$(nvidia-smi --query-gpu=name --format=csv,noheader | head -n 1)
VRAM_MB=$(nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits | head -n 1)
echo "✅ Detected NVIDIA GPU: ${GPU_NAME} (${VRAM_MB} MB VRAM)"

echo "📦 Installing system dependencies (ffmpeg, git, python)..."
sudo apt-get update -y
sudo apt-get install -y ffmpeg git python3-pip python3-venv libgl1 libglib2.0-0 libsndfile1

VENV_PATH="${HOME}/swar-avatar-env"
if [ ! -d "${VENV_PATH}" ]; then
    echo "🐍 Creating Python virtual environment at ${VENV_PATH}..."
    python3 -m venv "${VENV_PATH}"
fi
source "${VENV_PATH}/bin/activate"

echo "⚡ Installing PyTorch CUDA & AI Voice/Transcription stack..."
pip install --upgrade pip
pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu124 || \
    pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu121

pip install \
    numpy \
    scipy \
    opencv-python-headless \
    pillow \
    soundfile \
    librosa \
    edge-tts \
    faster-whisper \
    coqui-tts \
    requests \
    accelerate \
    transformers

# Verify CUDA
python3 -c "import torch; assert torch.cuda.is_available(), 'CUDA unavailable!'; print(f'✅ CUDA Active: {torch.cuda.get_device_name(0)}')"

# Optional MuseTalk neural lip-sync setup (skipped gracefully if network/mirror fails)
MUSETALK_DIR="${HOME}/MuseTalk"
if [ ! -d "${MUSETALK_DIR}" ]; then
    echo "🎬 Downloading MuseTalk lip-sync engine..."
    git clone https://github.com/TMElyralab/MuseTalk.git "${MUSETALK_DIR}" || true
fi
if [ -d "${MUSETALK_DIR}" ]; then
    pip install -r "${MUSETALK_DIR}/requirements.txt" || true
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ADAPTER_SCRIPT="${SCRIPT_DIR}/avatar-gpu-adapter-server.py"
WORKER_SCRIPT="${SCRIPT_DIR}/inhouse-avatar-worker.py"

export AVATAR_INFERENCE_PORT="${AVATAR_INFERENCE_PORT:-8080}"
export AVATAR_INFERENCE_URL="${AVATAR_INFERENCE_URL:-http://127.0.0.1:8080/render}"
export SWAR_API_BASE_URL="${SWAR_API_BASE_URL:-https://swaryoga.com}"
export MUSETALK_DIR="${MUSETALK_DIR}"

echo "🚀 Starting Neural GPU Adapter Server on port ${AVATAR_INFERENCE_PORT}..."
nohup python3 "${ADAPTER_SCRIPT}" --port "${AVATAR_INFERENCE_PORT}" > "${HOME}/avatar-adapter.log" 2>&1 &
sleep 3

if curl -s "http://127.0.0.1:${AVATAR_INFERENCE_PORT}/health" | grep -q '"healthy"'; then
    echo "✅ GPU Adapter Server is healthy!"
else
    echo "⚠️ Warning: GPU Adapter Server health check failed. Inspect ${HOME}/avatar-adapter.log"
fi

if [ -n "${AVATAR_WORKER_TOKEN:-}" ] && [ -n "${AVATAR_INFERENCE_TOKEN:-}" ] && [ -n "${BUNNY_STORAGE_API_KEY:-}" ]; then
    echo "🔄 Starting Avatar Queue Worker poller..."
    nohup python3 "${WORKER_SCRIPT}" > "${HOME}/avatar-worker.log" 2>&1 &
    echo "✅ Worker polling ${SWAR_API_BASE_URL} (logs: ${HOME}/avatar-worker.log)"
else
    echo "ℹ️ Set AVATAR_WORKER_TOKEN, AVATAR_INFERENCE_TOKEN, and BUNNY_STORAGE_API_KEY, then run:"
    echo "   source ${VENV_PATH}/bin/activate && python3 ${WORKER_SCRIPT}"
fi
