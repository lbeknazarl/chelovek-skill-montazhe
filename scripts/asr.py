"""Кыргызская речь → слова с таймкодами. GigaAM Multilingual Large (Сбер, лицензия MIT).

Веса (2,3 ГБ) скачивает setup.sh в ~/.cache/gigaam: huggingface.co/ai-sage/GigaAM-Multilingual, ветка large_ctc.
Код модели лежит рядом в scripts/gigaam (MIT, salute-developers/GigaAM 0.2.0).

Модель пишет строчными буквами без знаков препинания и за один раз берёт не больше ~25 с звука,
поэтому длинное аудио режем на куски по самым тихим местам.
"""
import json
import os
import subprocess
import sys
import warnings

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
# модель: репонун ичинде models/gigaam же setup.sh жүктөгөн ~/.cache/gigaam
MODEL_DIR = next((d for d in (os.path.join(ROOT, "models", "gigaam"), os.path.expanduser("~/.cache/gigaam"))
                  if os.path.exists(os.path.join(d, "config.json"))), os.path.expanduser("~/.cache/gigaam"))
RATE = 16000
MAX_CHUNK = 20.0  # с (предел модели 25 с)

_TARGETS = {
    "FeatureExtractor": "gigaam.preprocess.FeatureExtractor",
    "ConformerEncoder": "gigaam.encoder.ConformerEncoder",
    "CTCHead": "gigaam.decoder.CTCHead",
    "CTCGreedyDecoding": "gigaam.decoding.CTCGreedyDecoding",
}


def _remap(node):
    if isinstance(node, dict):
        out = {}
        for k, v in node.items():
            if k == "_target_" and isinstance(v, str):
                v = _TARGETS[v.split(".")[-1]]
            out[k] = _remap(v)
        return out
    if isinstance(node, list):
        return [_remap(x) for x in node]
    return node


def load_model():
    import torch
    from omegaconf import OmegaConf
    from gigaam.model import GigaAMASR

    cfg_path = os.path.join(MODEL_DIR, "config.json")
    if not os.path.exists(cfg_path):
        sys.exit("GigaAM модели жок: bash setup.sh иштетиңиз (models/gigaam).")
    cfg = json.load(open(cfg_path))["cfg"]["model"]["cfg"]
    cfg = OmegaConf.create(_remap(cfg))
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        model = GigaAMASR(cfg)
        sd = torch.load(os.path.join(MODEL_DIR, "pytorch_model.bin"), map_location="cpu", weights_only=True)
    sd = {k[len("model."):]: v for k, v in sd.items() if k.startswith("model.")}
    model.load_state_dict(sd)
    torch.set_num_threads(max(1, os.cpu_count() or 1))
    return model.eval()


def load_audio(path):
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", path, "-vn", "-f", "s16le",
                          "-ac", "1", "-ar", str(RATE), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def _chunks(audio):
    """Куски не длиннее MAX_CHUNK, граница — самое тихое место в последних 6 с куска."""
    hop = RATE // 100  # 10 мс
    n = len(audio) // hop
    rms = np.sqrt(np.mean(audio[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    # сглаживаем 150 мс, чтобы не резать в короткой паузе внутри слова
    rms = np.convolve(rms, np.ones(15) / 15, mode="same")
    out, a = [], 0
    while (n - a) * hop / RATE > MAX_CHUNK:
        lo, hi = a + int((MAX_CHUNK - 6) * 100), a + int(MAX_CHUNK * 100)
        cut = lo + int(np.argmin(rms[lo:hi]))
        out.append((a * hop, cut * hop))
        a = cut
    out.append((a * hop, len(audio)))
    return out


def transcribe(model, audio):
    """→ [{"w": слово, "s": начало, "e": конец}, ...] в секундах исходника."""
    import torch

    words = []
    with torch.inference_mode():
        for a, b in _chunks(audio):
            if b - a < RATE * 0.3:
                continue
            wav = torch.from_numpy(np.ascontiguousarray(audio[a:b])).unsqueeze(0)
            length = torch.full([1], wav.shape[-1])
            enc, enc_len = model.forward(wav, length)
            _, ws = model._decode(enc, enc_len, length, word_timestamps=True)[0]
            off = a / RATE
            for w in ws or []:
                words.append({"w": w.text, "s": round(float(w.start) + off, 3), "e": round(float(w.end) + off, 3)})
    return words


if __name__ == "__main__":
    m = load_model()
    ws = transcribe(m, load_audio(sys.argv[1]))
    print(" ".join(w["w"] for w in ws))
