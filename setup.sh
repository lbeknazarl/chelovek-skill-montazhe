#!/bin/bash
# Claude (Code бөлүмү) → Environment → Setup script талаасына ушул файлдын ичин көчүрүп коюңуз.
# Видеону кесүү (ffmpeg), кыргызча сөздү таануу (GigaAM, Сбер, MIT лицензия) жана үндөр.
set -e
export DEBIAN_FRONTEND=noninteractive
if ! command -v ffmpeg >/dev/null; then
  (apt-get update -qq && apt-get install -y -qq ffmpeg >/dev/null) || \
  (sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg >/dev/null)
fi
# анимациялардагы эмодзи (🔥 🎉) үчүн шрифт
(apt-get install -y -qq fonts-noto-color-emoji >/dev/null 2>&1 || sudo apt-get install -y -qq fonts-noto-color-emoji >/dev/null 2>&1) || true
PIP="python3 -m pip install -q --break-system-packages"
$PIP --index-url https://download.pytorch.org/whl/cpu torch torchaudio 2>/dev/null || \
  python3 -m pip install -q --index-url https://download.pytorch.org/whl/cpu torch torchaudio
$PIP omegaconf hydra-core sentencepiece soundfile tqdm numpy "gdown>=5" opencv-python-headless 2>/dev/null || \
  python3 -m pip install -q omegaconf hydra-core sentencepiece soundfile tqdm numpy "gdown>=5" opencv-python-headless
# GigaAM модели (2,3 ГБ) — бир жолу жүктөлөт
M="$HOME/.cache/gigaam"
mkdir -p "$M"
HF="https://huggingface.co/ai-sage/GigaAM-Multilingual/resolve/large_ctc"
[ -s "$M/config.json" ] || curl -sSL --fail -o "$M/config.json" "$HF/config.json"
[ -s "$M/pytorch_model.bin" ] && [ "$(stat -c%s "$M/pytorch_model.bin" 2>/dev/null || stat -f%z "$M/pytorch_model.bin")" -gt 2000000000 ] || \
  curl -sSL --fail -C - -o "$M/pytorch_model.bin" "$HF/pytorch_model.bin"
echo "montaj setup OK: $(ffmpeg -version | head -1)"
