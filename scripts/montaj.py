#!/usr/bin/env python3
"""Телефондон монтаж — Claude Code (облако) үчүн.

  python scripts/montaj.py drive --set "<Drive папкасынын шилтемеси>"   # бир жолу; кийин: drive → тизме
  python scripts/montaj.py prepare --drive          # папкадагы жаңы видео (же --drive "аталышы")
  python scripts/montaj.py prepare --url "<Google Drive шилтеме>"   # же --file input/video.mp4
      → work/words.json  (GigaAM: ар бир сөз жана убактысы; Claude текстти оңдойт)
  python scripts/montaj.py cut [--speed 1.1]
      → work/cut.mp4 (паузалар, дем алуулар кесилген) + work/cut_words.json
  python scripts/montaj.py auto [--style coach|glass|krasota|mult|paper] [--palette blue|purple|green]
      → work/timeline.json (хук, субтитр, наезддер, сандар чоң; Claude маанилүү сөздөрдү кошот)
  python scripts/montaj.py hero [--t 1.5]                → output/hero_preview.jpg (Мульт/Кагаз каарман видеодогу адамдан)
  python scripts/montaj.py find "makeup brush"           → work/find_<сөз>.jpg (Mixkit видео v… + Openverse сүрөт p…)
  python scripts/montaj.py broll 40549 [--name kitchen]   → motion/public/broll/<name>.mp4 (Mixkit видео, 9:16)
  python scripts/montaj.py broll p3 --name pudra          → motion/public/broll/pudra.jpg (find'тагы сүрөт)
  python scripts/montaj.py anim                          → 32 анимациянын тизмеси (сүрөтү: animations/catalog.jpg)
  python scripts/montaj.py anim 23                       → work/anim/23/index.html (текстин алмаштыруу үчүн көчүрмө)
  python scripts/montaj.py anim 23 --render              → motion/public/anim/23.mp4
  python scripts/montaj.py render --name reels1
      → output/reels1.mp4
  python scripts/montaj.py check 1.5 6 12        → work/check_*.jpg (кадр + Reels коопсуз зоналары)
  python scripts/montaj.py sounds                → motion/public/sounds/ (Mixkit'тен жүктөө)
  python scripts/montaj.py sfx "coin"            → Mixkit'тен үн издөө (номер, узундугу, аты)
  python scripts/montaj.py sfx --add 1993 --name coins --max 1.5 --desc "акча"   → тизмеге кошуп жүктөө
"""
import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORK, INP, OUT = ROOT / "work", ROOT / "input", ROOT / "output"
MOTION = ROOT / "motion"
PUBLIC = MOTION / "public"
SOUNDS_DIR = PUBLIC / "sounds"
for d in (WORK, INP, OUT, PUBLIC):
    d.mkdir(parents=True, exist_ok=True)

FPS, W, H, SR = 30, 1080, 1920, 48000
SPF = SR // FPS  # 1600 сэмплов на кадр

# нарезка
JOIN_GAP = 0.15   # с: пауза меньше этого остаётся (естественный ритм речи)
PRE_PAD = 0.04    # с: запас перед словом
POST_PAD = 0.05   # с: запас после конца слова (после уточнения по спектру)
MAX_EXT_END = 0.25  # с: насколько можно продлить конец слова по спектру (глухие окончания т, п, к, с)
MAX_EXT_START = 0.12

sys.path.insert(0, str(ROOT / "scripts"))
sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def run(cmd, cwd=ROOT, **kw):
    print("+", " ".join(str(c) for c in cmd)[:240], flush=True)
    return subprocess.run([str(c) for c in cmd], check=True, cwd=cwd, **kw)


def ffprobe(path):
    out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
                                   "stream=codec_type,width,height,r_frame_rate,color_transfer,color_space:format=duration",
                                   "-of", "json", str(path)])
    j = json.loads(out)
    v = next((s for s in j["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in j["streams"] if s["codec_type"] == "audio"), None)
    return v, a, float(j["format"]["duration"])


def load_json(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def save_json(p, data):
    Path(p).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")


# ───────────────────────── prepare ─────────────────────────
def fetch(url):
    for old in INP.glob("source.*"):
        old.unlink()
    m = re.search(r"/d/([\w-]{20,})", url) or re.search(r"[?&]id=([\w-]{20,})", url)
    if "drive.google.com" in url and m:
        import gdown
        dst = INP / "source.mp4"
        gdown.download(id=m.group(1), output=str(dst), quiet=False)
    else:
        dst = INP / "source.mp4"
        run(["curl", "-L", "--fail", "-o", dst, url])
    if not dst.exists() or dst.stat().st_size < 50_000:
        sys.exit("ВИДЕО ЖҮКТӨЛГӨН ЖОК: Drive'да файл «Все, у кого есть ссылка» деп ачылганын текшериңиз.")
    return dst


# ───────────────────────── Drive папка ─────────────────────────
# Окуучу бир жолу Drive'да папка ачат («Все, у кого есть ссылка»), шилтемесин чөйрөгө (Environment →
# Environment variables) жазат: MONTAJ_DRIVE=<шилтеме>. Андан кийин видеону ошол папкага гана салат.
# Булуттагы ар бир сессия өз бутагында иштейт, ошондуктан «даяр» белгилери бардык бутактардан чогултулат.
DRIVE = ROOT / "drive.json"
DRIVE_NOW = WORK / "drive_folder.txt"  # ушул сессияда берилген папка (чөйрөдөгүдөн күчтүү)
NO_FOLDER = ("Папка жок: окуучудан Drive папкасынын шилтемесин сура → montaj.py drive --set \"<шилтеме>\", "
             "анан аны чөйрөгө MONTAJ_DRIVE деп жаздыр")
VIDEO_EXT = (".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm", ".3gp", ".hevc")


def git_out(*args, timeout=120):
    env = {**os.environ, "GIT_TERMINAL_PROMPT": "0"}
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, timeout=timeout, env=env)


def branch_states():
    """GitHub'дагы бардык бутактардын drive.json'у. Видеолор жүктөлбөйт (blob:none)."""
    try:
        if git_out("remote", "get-url", "origin").returncode:
            return []
        r = git_out("fetch", "--quiet", "--filter=blob:none", "origin", "+refs/heads/*:refs/remotes/origin/*")
        if r.returncode:
            raise RuntimeError((r.stderr.strip().splitlines() or ["git fetch"])[-1])
        refs = git_out("for-each-ref", "--format=%(refname)", "refs/remotes/origin").stdout.split()
        res = []
        for ref in refs:
            if not git_out("ls-tree", ref, "--", "drive.json").stdout.strip():
                continue
            f = git_out("show", f"{ref}:./drive.json")
            if f.returncode:
                raise RuntimeError(f"{ref}: drive.json окулган жок")
            try:
                res.append(json.loads(f.stdout))
            except ValueError:
                print(f"ЭСКЕРТҮҮ: {ref} бутагында drive.json бузук — өткөрүлдү")
        return res
    except (RuntimeError, OSError, subprocess.TimeoutExpired) as e:
        print(f"ЭСКЕРТҮҮ: башка бутактар окулган жок ({e}). «ЖАҢЫ» деген видео мурун монтаждалган болушу мүмкүн — "
              "баштоодон мурун окуучудан сура.")
        return []


def drive_state():
    states = ([load_json(DRIVE)] if DRIVE.exists() else []) + branch_states()
    st = {"folder": "", "set": "", "done": {}}
    for x in states:
        st["done"].update(x.get("done") or {})
        if x.get("folder") and (not st["folder"] or x.get("set", "") > st["set"]):
            st["folder"], st["set"] = x["folder"], x.get("set", "")
    now = DRIVE_NOW.read_text(encoding="utf-8").strip() if DRIVE_NOW.exists() else ""
    st["folder"] = now or os.environ.get("MONTAJ_DRIVE", "").strip() or st["folder"]
    return st


def drive_list(folder):
    import gdown
    try:
        files = gdown.download_folder(url=folder, skip_download=True, quiet=True)
    except Exception as e:  # noqa
        sys.exit(f"ПАПКА АЧЫЛГАН ЖОК ({type(e).__name__}): Drive'да папканы басып → Бөлүшүү → "
                 "«Все, у кого есть ссылка» кылыңыз.")
    return [f for f in (files or []) if f.path.lower().endswith(VIDEO_EXT)]


def drive_show(st, files):
    new = [f for f in files if f.id not in st["done"]]
    for f in files:
        d = st["done"].get(f.id)
        print(f"  {'✓' if d else 'ЖАҢЫ'}  {f.path}" + (f"  → output/{d['video']}" if d else ""))
    print(f"Папкада {len(files)} видео, жаңысы {len(new)}.")
    return new


def cmd_drive(a):
    st = drive_state()
    if a.set:
        if "/folders/" not in a.set:
            sys.exit("Бул папканын шилтемеси эмес: drive.google.com/drive/folders/… болушу керек.")
        st["folder"] = a.set.strip()
        st["set"] = __import__("datetime").datetime.now().isoformat(timespec="seconds")
        DRIVE_NOW.write_text(st["folder"], encoding="utf-8")
        save_json(DRIVE, st)
        print("OK: папка жазылды (drive.json — git push керек).")
        if os.environ.get("MONTAJ_DRIVE", "").strip() != st["folder"]:
            print("Кийинки сессиялар үчүн окуучу чөйрөгө (Environment variables) бир жолу ушул сапты жазсын:\n"
                  f"MONTAJ_DRIVE={st['folder']}")
    if not st["folder"]:
        sys.exit(NO_FOLDER)
    drive_show(st, drive_list(st["folder"]))


def fetch_drive(pick):
    """Папкадан жаңы видеону алуу. pick: "new" — жалгыз жаңысы; же аталышынын бир бөлүгү."""
    import gdown
    st = drive_state()
    if not st["folder"]:
        sys.exit(NO_FOLDER)
    files = drive_list(st["folder"])
    new = drive_show(st, files)
    if pick == "new":
        if not new:
            sys.exit("ЖАҢЫ ВИДЕО ЖОК: окуучудан видеону папкага салганын сура (жүктөлүп бүттүбү).")
        if len(new) > 1:
            sys.exit("БИРДЕН КӨП ЖАҢЫ ВИДЕО: кайсынысын монтаждоо керек экенин сура же "
                     "--drive \"<аталышынын бөлүгү>\" менен тандап, баарын кезеги менен жаса.")
        f = new[0]
    else:
        hit = [f for f in files if pick.lower() in f.path.lower()]
        if len(hit) != 1:
            sys.exit(f"«{pick}» боюнча {len(hit)} видео табылды — аталышын тагыраак жаз.")
        f = hit[0]
    for old in INP.glob("source.*"):
        old.unlink()
    dst = INP / ("source" + Path(f.path).suffix.lower())
    gdown.download(id=f.id, output=str(dst), quiet=False)
    if not dst.exists() or dst.stat().st_size < 50_000:
        sys.exit("ВИДЕО ЖҮКТӨЛГӨН ЖОК: файл али жүктөлүп жатса — бир аздан кийин кайра.")
    return dst, {"drive_id": f.id, "drive_name": f.path}


def mark_done(video):
    """Drive папкасындагы видео монтаждалды — кийинки жолу «жаңы» болбойт."""
    wj = WORK / "words.json"
    j = load_json(wj) if wj.exists() else {}
    if not j.get("drive_id"):
        return
    st = drive_state()
    st["done"][j["drive_id"]] = {"name": j.get("drive_name", ""), "video": video,
                                 "date": __import__("datetime").date.today().isoformat()}
    save_json(DRIVE, st)
    print("drive.json: видео «даяр» деп белгиленди (git add drive.json)")


def cmd_prepare(a):
    meta = {}
    if a.drive:
        src, meta = fetch_drive(a.drive)
    elif a.url and "/folders/" in a.url:
        cmd_drive(argparse.Namespace(set=a.url))
        src, meta = fetch_drive("new")
    else:
        src = fetch(a.url) if a.url else Path(a.file).resolve()
    v, au, dur = ffprobe(src)
    if not v:
        sys.exit("Файлда видео жок.")
    if not au:
        sys.exit("Видеодо үн жок — монтаж сөз боюнча жасалат, үн керек.")
    print(f"видео: {v.get('width')}x{v.get('height')}, {dur:.1f} с", flush=True)
    sys.path.insert(0, str(ROOT / "scripts"))
    import asr
    print("GigaAM жүктөлүүдө...", flush=True)
    model = asr.load_model()
    words = asr.transcribe(model, asr.load_audio(str(src)))
    for i, w in enumerate(words):
        w["i"] = i
    save_json(WORK / "words.json", {"source": str(src), "duration": round(dur, 3), **meta, "words": words})
    # таймкоды менен фразалар — Claude окуп, текстти оңдоо үчүн
    lines, cur = [], []
    for w in words:
        if cur and w["s"] - cur[-1]["e"] > 0.6:
            lines.append(cur)
            cur = []
        cur.append(w)
    if cur:
        lines.append(cur)
    txt = "\n".join(f"[{l[0]['s']:6.2f}–{l[-1]['e']:6.2f}] #{l[0]['i']}–{l[-1]['i']}  " +
                    " ".join(w["w"] for w in l) for l in lines)
    (WORK / "transcript.txt").write_text(txt, encoding="utf-8")
    print(txt)
    print(f"\nOK: {len(words)} сөз → work/words.json, work/transcript.txt")


# ───────────────────────── cut ─────────────────────────
def decode_audio(src, rate=SR):
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(src), "-vn", "-f", "f32le",
                          "-ac", "1", "-ar", str(rate), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def band_db(x, rate, lo, hi, hop):
    """Энергия в полосе lo–hi Гц по кадрам hop сэмплов, дБ."""
    import numpy as np
    n_fft = 2048
    n = max(1, (len(x) - n_fft) // hop + 1)
    idx = np.arange(n_fft)[None, :] + hop * np.arange(n)[:, None]
    frames = x[np.minimum(idx, len(x) - 1)] * np.hanning(n_fft)
    spec = np.abs(np.fft.rfft(frames, axis=1)) ** 2
    f = np.fft.rfftfreq(n_fft, 1 / rate)
    band = spec[:, (f >= lo) & (f < hi)].sum(axis=1)
    return 10 * np.log10(band + 1e-12)


def refine_edges(words, audio):
    """Границы слов — по спектру, а не по таймкодам модели: конец продлеваем, пока звучит голос
    (300–3000 Гц) или глухой хвост (3–8 кГц, не дольше 0,15 с), начало — назад, пока звучит голос."""
    import numpy as np
    hop = SR // 100  # 10 мс
    voice = band_db(audio, SR, 300, 3000, hop)
    hiss = band_db(audio, SR, 3000, 8000, hop)
    v_floor, v_top = np.percentile(voice, 10), np.percentile(voice, 95)
    h_floor, h_top = np.percentile(hiss, 10), np.percentile(hiss, 95)
    v_thr = v_floor + 0.40 * (v_top - v_floor)
    h_thr = h_floor + 0.45 * (h_top - h_floor)
    n = len(voice)
    out = []
    for wi, w in enumerate(words):
        s, e = w["s"], w["e"]
        a_, b_ = max(0, int(s * 100)), min(n, max(int(e * 100), int(s * 100) + 1))
        # порог от громкости самого слова: эхо комнаты и шум после слова — не продолжение слова
        vt = max(v_thr, float(voice[a_:b_].max()) - 20)
        ht = max(h_thr, float(hiss[a_:b_].max()) - 18)
        loud = lambda i: voice[i] > vt or hiss[i] > ht  # noqa: E731
        # конец: если модель поставила его в тишине — назад до звука, иначе вперёд, пока звучит голос
        k = min(n - 1, int(e * 100))
        if not loud(k):
            lim = max(a_ + 1, int((e - 0.06) * 100))  # глубже нельзя: перед «д, т, к, п» в конце слова тишина — это не пауза
            while k > lim and not loud(k - 1):
                k -= 1
        else:
            lim = min(n - 1, int((e + MAX_EXT_END) * 100))
            while k < lim and voice[k] > vt:
                k += 1
            lim2 = min(n - 1, k + 15)  # глухой хвост ≤ 0,15 с
            while k < lim2 and hiss[k] > ht:
                k += 1
        # взрывной согласный в конце («Claude», «нейросеть»): смычка-тишина, потом щелчок — он тоже часть слова
        # (щелчок — это резкий подъём ≥ 9 дБ после тишины; ровный уличный шум так не звучит)
        stop = min(n - 1, k + 12, int(words[wi + 1]["s"] * 100) - 2 if wi + 1 < len(words) else n - 1)
        for i in range(k + 1, stop):
            up_h, up_v = hiss[i] - hiss[k:i + 1].min(), voice[i] - voice[k:i + 1].min()
            if (up_h >= 9 and hiss[i] > ht - 6) or (up_v >= 9 and voice[i] > vt - 3):
                top_h, top_v = hiss[i], voice[i]
                while i < stop and (hiss[i] > top_h - 8 or voice[i] > top_v - 8) and i < k + 12:
                    i += 1
                k = i
                break
        e2 = k / 100
        # начало: так же — вперёд из тишины или назад, пока звучит
        j = max(0, int(s * 100))
        if not loud(j):
            lim = min(int(e2 * 100) - 1, int((s + 0.3) * 100))
            while j < lim and not loud(j):
                j += 1
        else:
            lim = max(0, int((s - MAX_EXT_START) * 100))
            while j > lim and loud(j - 1):
                j -= 1
        s2 = j / 100
        if e2 - s2 < 0.08:
            s2, e2 = s, e
        out.append((s2, e2))
    return out


def cmd_cut(a):
    import numpy as np
    data = load_json(WORK / "words.json")
    src = data["source"]
    dur = data["duration"]
    words = [w for w in data["words"] if not w.get("cut") and w["w"].strip()]
    if not words:
        sys.exit("words.json'до сөз калган жок.")
    audio = decode_audio(src)
    edges = refine_edges(words, audio) if not a.no_cut else None

    # куски: слова подряд с паузой ≤ JOIN_GAP — один кусок
    segs = []
    if a.no_cut:
        segs = [(0.0, dur)]
    else:
        for (s, e), w in zip(edges, words):
            s, e = max(0.0, s - PRE_PAD), min(dur, e + POST_PAD)
            if segs and s - segs[-1][1] <= JOIN_GAP:
                segs[-1][1] = max(segs[-1][1], e)
            else:
                segs.append([s, e])
    # кадры — наружу
    fsegs = []
    for s, e in segs:
        fa, fb = int(math.floor(s * FPS)), int(math.ceil(e * FPS))
        if fsegs and fa <= fsegs[-1][1]:
            fsegs[-1][1] = max(fsegs[-1][1], fb)
        else:
            fsegs.append([fa, fb])
    total_src = int(dur * FPS)
    fsegs = [[a_, min(b, total_src)] for a_, b in fsegs if min(b, total_src) - a_ >= 3]

    # звук: каждый кусок ровно кадры × 1600 сэмплов, стыки с 6-мс склейкой
    xf = int(0.006 * SR)
    parts = []
    for fa, fb in fsegs:
        p = audio[fa * SPF: fb * SPF].copy()
        if len(p) < (fb - fa) * SPF:
            p = np.pad(p, (0, (fb - fa) * SPF - len(p)))
        ramp = np.linspace(0, 1, xf, dtype=np.float32)
        p[:xf] *= ramp
        p[-xf:] *= ramp[::-1]
        parts.append(p)
    joined = np.concatenate(parts)
    raw = WORK / "cut_raw.wav"
    import wave
    with wave.open(str(raw), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes((np.clip(joined, -1, 1) * 32767).astype(np.int16).tobytes())

    # видео: один проход из исходника — лицо закреплено по носу (face.py), 9:16, цвет Rec.709
    import face
    v, _, _ = ffprobe(src)
    hdr = (v.get("color_transfer") or "") in ("arib-std-b67", "smpte2084")
    color = ("zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,"
             "zscale=t=bt709:m=bt709:r=tv,format=yuv420p," if hdr else "")
    speed = a.speed
    num, den = (v.get("r_frame_rate") or "30/1").split("/")
    af = (f"atempo={speed},highpass=f=70,"
          "acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2,"
          "loudnorm=I=-13:TP=-1.5:LRA=7,aresample=48000")
    hook = 0.0 if a.no_cut else (words[0]["e"] - fsegs[0][0] / FPS) / speed
    _, fj = face.render(src, WORK / "cut.mp4", [(x / FPS, y / FPS) for x, y in fsegs], speed, float(num) / float(den or 1),
                        (min(v["width"], v["height"]), max(v["width"], v["height"])), color, min(max(hook, 0.4), 1.2),
                        ["-i", str(raw), "-map", "0:v", "-map", "1:a", "-af", af, "-c:a", "aac", "-b:a", "256k", "-ac", "2", "-shortest"])
    if fj:
        save_json(WORK / "face.json", fj)
    else:
        (WORK / "face.json").unlink(missing_ok=True)

    # слова на новых часах
    starts, acc = [], 0
    for fa, fb in fsegs:
        starts.append(acc)
        acc += fb - fa
    total = acc / FPS / speed

    def remap(t):
        f = t * FPS
        for (fa, fb), st in zip(fsegs, starts):
            if f < fb:
                return (st + max(0, f - fa)) / FPS / speed
        return total

    cw = []
    for w in words:
        s, e = remap(w["s"]), remap(w["e"])
        cw.append({"i": w["i"], "w": w["w"], "s": round(s, 3), "e": round(max(e, s + 0.05), 3)})
    cuts = [round(st / FPS / speed, 3) for st in starts[1:]]
    save_json(WORK / "cut_words.json", {"duration": round(total, 3), "speed": speed, "cuts": cuts, "words": cw})
    print(f"OK: {dur:.1f} с → {total:.1f} с, {len(fsegs)} кесим → work/cut.mp4, work/cut_words.json")


# ───────────────────────── auto timeline ─────────────────────────
def cmd_auto(a):
    cw = load_json(WORK / "cut_words.json")
    words = cw["words"]
    first = words[0]
    hook_end = min(max(first["e"], 0.5), 1.4)
    events = [{"type": "hook", "t": 0, "d": round(hook_end, 3)}]
    for w in words:  # сандар — чоң
        if re.search(r"\d", w["w"]) and w["s"] > hook_end:
            events.append({"type": "big", "t": w["s"], "d": round(max(0.9, w["e"] - w["s"] + 0.5), 3),
                           "text": w["w"]})
    if a.style == "krasota":  # «Сулуулук»: биринчи фраза ак-кара
        first_end = next((w["e"] for w in words if w["e"] > 1.2 and w["e"] < 4), words[0]["e"])
        events.append({"type": "bw", "t": 0, "d": round(first_end + 0.05, 3), "sfx": None})
    tl = {"duration": cw["duration"], "accent": a.accent, "subY": 0.53, "subs": "word",
          "words": [{"w": w["w"], "s": w["s"], "e": w["e"]} for w in words],
          "cuts": cw["cuts"], "events": events}
    if a.style:
        tl["style"] = a.style
    if a.palette:
        tl["palette"] = a.palette
    if a.plain:
        tl["plain"] = True
    old = WORK / "timeline.json"
    if old.exists() and not a.force:
        sys.exit("work/timeline.json бар — үстүнөн жазуу үчүн --force кошуңуз.")
    save_json(old, tl)
    print(f"OK: work/timeline.json — {len(words)} сөз, {len(cw['cuts'])} кесим, {len(events)} окуя")


# ───────────────────────── hero (Мульт / Кагаз каарман) ─────────────────────────
def _median_rgb(img, x0, y0, x1, y1):
    import numpy as np
    h, w = img.shape[:2]
    x0, x1 = sorted((max(0, int(x0)), min(w, int(x1))))
    y0, y1 = sorted((max(0, int(y0)), min(h, int(y1))))
    if x1 - x0 < 4 or y1 - y0 < 4:
        return None
    c = np.median(img[y0:y1, x0:x1].reshape(-1, 3), axis=0)
    return "#%02X%02X%02X" % tuple(int(v) for v in c)


def cmd_hero(a):
    """Видеодогу адамдын кадры → чач, тери, кийимдин түсү → work/hero.json → output/hero_preview.jpg."""
    import numpy as np
    src = WORK / "cut.mp4" if (WORK / "cut.mp4").exists() else max(INP.glob("*.mp4"), key=os.path.getmtime)
    frame = PUBLIC / "hero_frame.jpg"
    run(["ffmpeg", "-y", "-v", "error", "-ss", str(a.t), "-i", src, "-frames:v", "1", "-vf",
         "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920", "-q:v", "3", frame])
    hj = WORK / "hero.json"
    if hj.exists() and a.keep:
        hero = load_json(hj)
    else:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(frame), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                             capture_output=True, check=True).stdout
        img = np.frombuffer(raw, np.uint8).reshape(1920, 1080, 3)
        box = None
        try:  # opencv бар болсо — жүздү табат
            import cv2
            g = cv2.cvtColor(img, cv2.COLOR_RGB2GRAY)
            cc = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
            f = cc.detectMultiScale(g, 1.1, 6, minSize=(120, 120))
            if len(f):
                box = max(f, key=lambda r: r[2] * r[3])
        except Exception:  # noqa
            pass
        if box is None:  # жүз табылбаса: сүйлөгөн баш кадрдын ортосунда, мурун ≈ 40 %
            box = (390, 560, 300, 330)
        x, y, w, h = [int(v) for v in box]
        cx = x + w / 2
        hero = {
            "skin": _median_rgb(img, cx - 0.22 * w, y + 0.5 * h, cx + 0.22 * w, y + 0.68 * h),
            "hair": _median_rgb(img, cx - 0.25 * w, y - 0.12 * h, cx + 0.25 * w, y + 0.05 * h),
            "coat": _median_rgb(img, cx - 0.9 * w, y + 1.7 * h, cx + 0.9 * w, y + 2.5 * h),
            "pants": "#24211D",
            "hairStyle": "textured",
        }
        hero = {k: v for k, v in hero.items() if v}
        if "skin" in hero:  # бөлмөдө жүз көлөкөдө — терини бир аз ачыгыраак
            c = [int(hero["skin"][i:i + 2], 16) for i in (1, 3, 5)]
            hero["skin"] = "#%02X%02X%02X" % tuple(int(v + (b - v) * 0.3) for v, b in zip(c, (0xED, 0xB4, 0x8C)))
        save_json(hj, hero)
    tl = WORK / "timeline.json"
    if tl.exists():
        d = load_json(tl)
        d["hero"] = hero
        save_json(tl, d)
    if not (MOTION / "node_modules").exists():
        run(["npm", "install", "--no-audit", "--no-fund"], cwd=MOTION)
    props = WORK / "hero_props.json"
    save_json(props, {"photo": "hero_frame.jpg", "hero": hero, **({"palette": a.palette} if a.palette else {}),
                      **({"only": a.only} if a.only else {})})
    OUT.mkdir(exist_ok=True)
    dst = OUT / "hero_preview.jpg"
    run(["npx", "remotion", "still", "src/index.ts", "HeroPreview", dst, f"--props={props}", "--scale=0.6"], cwd=MOTION)
    print(f"түстөр: {hero}")
    print(f"OK: {dst.relative_to(ROOT)} — Claude өзү карап текшерет, анан колдонуучуга шилтеме жиберип «туурабы?» деп сурайт")


# ───────────────────────── find (интернеттен видео жана сүрөт) ─────────────────────────
def cmd_find(a):
    """Mixkit видео (Mixkit License) + Openverse сүрөт (CC0 / Public Domain) → сүрөттөр барагы work/find_<сөз>.jpg."""
    import urllib.parse
    q = a.query.strip()
    slug = re.sub(r"[^a-z0-9]+", "-", q.lower()).strip("-") or "x"
    d = WORK / "find" / slug
    shutil.rmtree(d, ignore_errors=True)
    d.mkdir(parents=True)
    ua = ["-A", "Mozilla/5.0"]          # mixkit.co
    ua2 = ["-A", "montaj-template/1.0"]  # Openverse (браузер деп айтса Cloudflare текшерүүсү чыгат)
    found = load_json(WORK / "find.json") if (WORK / "find.json").exists() else {}
    items = []
    # 1) Mixkit видео
    # /discover/<сөз>/ — чыныгы издөө; жок болсо категория баракчасы (ал башка теманы бериши мүмкүн)
    ids = []
    for url in (f"https://mixkit.co/free-stock-video/discover/{slug}/", f"https://mixkit.co/free-stock-video/{slug}/"):
        html = subprocess.run(["curl", "-sL", *ua, url], capture_output=True, text=True).stdout
        for m in re.finditer(r"assets\.mixkit\.co/videos/(\d+)/\1-360\.mp4", html):
            if m.group(1) not in ids:
                ids.append(m.group(1))
        if ids:
            if "/discover/" not in url:
                print("  эскертүү: Mixkit издөөдө жок, категория баракчасынан алынды — тема дал келбеши мүмкүн")
            break
    for vid in ids[: a.n]:
        items.append((f"v{vid}", f"https://assets.mixkit.co/videos/{vid}/{vid}-thumb-720-0.jpg"))
    # 2) Openverse сүрөттөр (CC0 / PD — автордун атын жазуу шарт эмес)
    api = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode({"q": q, "license": "cc0,pdm", "category": "photograph", "mature": "false", "page_size": a.n})
    try:
        res = json.loads(subprocess.run(["curl", "-sL", *ua2, api], capture_output=True, text=True).stdout).get("results", [])
    except Exception:  # noqa
        res = []
    k0 = len([k for k in found if k.startswith("p")])
    for i, r in enumerate(res):
        key = f"p{k0 + i + 1}"
        found[key] = {"url": r["url"], "thumb": r.get("thumbnail") or r["url"], "title": r.get("title"), "creator": r.get("creator"),
                      "license": r.get("license"), "page": r.get("foreign_landing_url"), "query": q}
        items.append((key, found[key]["thumb"]))
    save_json(WORK / "find.json", found)
    ok = []
    for key, url in items:
        f = d / f"{len(ok):02d}_{key}.jpg"
        r = subprocess.run(["curl", "-sL", "--fail", "--max-time", "30", *(ua if key.startswith("v") else ua2), "-o", str(f), url])
        if r.returncode == 0 and f.exists() and f.stat().st_size > 1000:
            g = d / f"t{len(ok):02d}.jpg"
            lab = key.replace(":", "")
            vf = (f"scale=360:360:force_original_aspect_ratio=increase,crop=360:360,"
                  f"drawbox=x=0:y=0:w=360:h=54:color=black@0.7:t=fill,drawtext=text='{lab}':x=10:y=10:fontsize=34:fontcolor=white")
            if subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(f), "-vf", vf, str(g)]).returncode != 0:
                subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(f), "-vf",
                                "scale=360:360:force_original_aspect_ratio=increase,crop=360:360", str(g)])
            ok.append(key)
    if not ok:
        sys.exit("эч нерсе табылган жок — англисче башка сөз менен издеңиз")
    cols = min(4, len(ok))
    rows = math.ceil(len(ok) / cols)
    sheet = WORK / f"find_{slug}.jpg"
    run(["ffmpeg", "-y", "-v", "error", "-pattern_type", "glob", "-i", str(d / "t*.jpg"), "-vf",
         f"tile={cols}x{rows}:padding=6:color=white", "-frames:v", "1", sheet])
    print("табылды (тартиби боюнча):", " ".join(ok))
    print(f"OK: {sheet.relative_to(ROOT)} — карап, туурасын тандаңыз: montaj.py broll <v-номери же p-номери> --name <ат>")
    print("  v… = Mixkit видео (адам болсо — жүзү кыска көрүнсүн), p… = сүрөт (CC0/Public Domain)")


# ───────────────────────── broll (Mixkit видео) ─────────────────────────
def cmd_broll(a):
    """Mixkit Stock Video (mixkit.co/free-stock-video, Mixkit License) → 1080×1920, 30 к/с, үнсүз."""
    d = PUBLIC / "broll"
    d.mkdir(parents=True, exist_ok=True)
    if str(a.id).startswith("p"):  # find'тагы сүрөт
        it = load_json(WORK / "find.json")[a.id]
        name = re.sub(r"[^\w-]+", "_", a.name or a.id)
        tmp = d / f"_{a.id}.img"
        run(["curl", "-sSL", "--fail", "-A", "montaj-template/1.0", "-o", tmp, it["url"]])
        dst = d / f"{name}.jpg"
        # сүрөт кесилбейт: кадрда толук көрүнөт, фону — ошол эле сүрөт бүдөмүк (Remotion'до)
        run(["ffmpeg", "-y", "-v", "error", "-i", tmp, "-vf",
             "scale='min(1600,iw)':-2", "-q:v", "2", dst])
        tmp.unlink(missing_ok=True)
        with open(WORK / "credits.txt", "a", encoding="utf-8") as fh:
            fh.write(f"{name}.jpg — {it.get('title')} / {it.get('creator')} / {it.get('license')} / {it.get('page')}\n")
        print(f'OK: motion/public/broll/{name}.jpg → timeline: {{"type": "broll", "src": "{name}.jpg", "t": …, "d": 2}}')
        return
    vid = re.sub(r"\D", "", str(a.id))
    name = re.sub(r"[^\w-]+", "_", a.name or f"mixkit_{vid}")
    tmp = d / f"_{vid}.mp4"
    for q in ("1080", "720", "360"):
        r = subprocess.run(["curl", "-sSL", "--fail", "-o", str(tmp), f"https://assets.mixkit.co/videos/{vid}/{vid}-{q}.mp4"])
        if r.returncode == 0 and tmp.exists() and b"ftyp" in tmp.read_bytes()[:64]:
            break
    else:
        tmp.unlink(missing_ok=True)
        sys.exit(f"Mixkit {vid}: жүктөлгөн жок")
    dst = d / f"{name}.mp4"
    run(["ffmpeg", "-y", "-v", "error", "-i", tmp, "-an", "-vf",
         "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,format=yuv420p",
         "-c:v", "libx264", "-crf", "20", "-preset", "veryfast", dst])
    tmp.unlink(missing_ok=True)
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dst)],
                               capture_output=True, text=True).stdout.strip() or 0)
    print(f'OK: motion/public/broll/{name}.mp4 ({dur:.1f} с) → timeline: {{"type": "broll", "src": "{name}.mp4", "t": …, "d": 2}}')


# ───────────────────────── sounds ─────────────────────────
def sound_index():
    p = SOUNDS_DIR / "index.json"
    return load_json(p) if p.exists() else {}


def cmd_sounds(a=None):
    import numpy as np
    SOUNDS_DIR.mkdir(parents=True, exist_ok=True)
    lst = {k: v for k, v in load_json(ROOT / "sounds" / "mixkit.json").items() if not k.startswith("_")}
    idx = sound_index()
    for name, s in lst.items():
        dst = SOUNDS_DIR / f"{name}.wav"
        if dst.exists() and name in idx:
            continue
        url = f"https://assets.mixkit.co/active_storage/sfx/{s['id']}/{s['id']}-preview.mp3"
        tmp = SOUNDS_DIR / f"_{name}.mp3"
        try:
            subprocess.run(["curl", "-sSL", "--fail", "-o", str(tmp), url], check=True, timeout=60)
            if b"<html" in tmp.read_bytes()[:400].lower():
                raise RuntimeError("html instead of audio")
            mx = s.get("max", 1.0)
            raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(tmp), "-af",
                                  "silenceremove=start_periods=1:start_threshold=-50dB",
                                  "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"],
                                 capture_output=True, check=True).stdout
            x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
            x = x[: int(mx * SR)]
            fade = min(len(x), int(0.06 * SR))
            x[-fade:] *= np.linspace(1, 0, fade)[:, None]
            peak = float(np.abs(x).max()) or 1.0
            x *= 0.89 / peak  # пик −1 дБ
            env = np.abs(x).max(axis=1)
            peak_t = float(np.argmax(env)) / SR
            import wave
            with wave.open(str(dst), "wb") as wf:
                wf.setnchannels(2)
                wf.setsampwidth(2)
                wf.setframerate(SR)
                wf.writeframes((x * 32767).astype(np.int16).tobytes())
            idx[name] = {"dur": round(len(x) / SR, 3), "peak": round(peak_t, 3)}
            print(f"  {name}: ok ({idx[name]['dur']} с)")
        except Exception as e:  # noqa
            print(f"  {name}: жүктөлгөн жок ({e}) — бул үнсүз иштейт")
        finally:
            tmp.unlink(missing_ok=True)
    save_json(SOUNDS_DIR / "index.json", idx)
    print(f"OK: {len(idx)}/{len(lst)} үн → motion/public/sounds/")


def cmd_sfx(a):
    """Mixkit'тен ылайыктуу үн издөө / тизмеге кошуу. Үндү эч качан код менен жасабайбыз."""
    path = ROOT / "sounds" / "mixkit.json"
    if a.add:
        if not a.name or not re.fullmatch(r"[a-z0-9_]+", a.name):
            sys.exit("--name керек: латын тамгалары, мисалы cash_register")
        lst = load_json(path)
        lst[a.name] = {"id": a.add, "max": a.max, "desc": a.desc or ""}
        save_json(path, lst)
        (SOUNDS_DIR / f"{a.name}.wav").unlink(missing_ok=True)
        idx = sound_index()
        idx.pop(a.name, None)
        SOUNDS_DIR.mkdir(parents=True, exist_ok=True)
        save_json(SOUNDS_DIR / "index.json", idx)
        cmd_sounds()
        print(f'OK: "{a.name}" → timeline: {{"type": "sfx", "t": …, "name": "{a.name}"}}')
        return
    if not a.query:
        sys.exit('мисалы: montaj.py sfx "coin"  же  montaj.py sfx --add 1993 --name coins --max 1.5')
    slug = re.sub(r"[^a-z0-9]+", "-", a.query.lower()).strip("-")
    found = []
    slugs = [slug] + [w for w in slug.split("-") if len(w) > 2 and w != slug]
    urls = [u for s_ in slugs for u in (f"https://mixkit.co/free-sound-effects/discover/{s_}/",
                                        f"https://mixkit.co/free-sound-effects/{s_}/")]
    for url in urls:
        r = subprocess.run(["curl", "-sSL", "-A", "Mozilla/5.0", url], capture_output=True, text=True)
        html = r.stdout
        for m in re.finditer(r'data-audio-player-item-id-value="(\d+)"', html):
            seg = html[m.end(): m.end() + 6000]
            t = re.search(r'item-grid-card__title">\s*([^<]+?)\s*<', seg)
            d = re.search(r'data-test-id="duration">\s*([\d:]+)', seg)
            found.append((m.group(1), t.group(1) if t else "?", d.group(1) if d else "?"))
        if found:
            break
    if not found:
        sys.exit(f'Mixkit\'те "{a.query}" боюнча үн табылган жок — башка англисче сөз менен издеңиз (бир сөз жакшы иштейт)')
    seen = set()
    for vid, title, dur in found:
        if vid in seen:
            continue
        seen.add(vid)
        print(f"  {vid:>5}  {dur:>5}  {title}")
        if len(seen) >= a.n:
            break
    print("Тандап кошуу: montaj.py sfx --add <id> --name <ат> --max <секунд> --desc \"качан коюлат\"")


# ───────────────────────── anim ─────────────────────────
ANIM = ROOT / "animations"


def anim_info(src):
    """«23», «7» же «23b» → каталогдогу жазуу."""
    m = re.match(r"(\d{1,2})", str(src))
    n = f"{int(m.group(1)):02d}" if m else ""
    for c in load_json(ANIM / "catalog.json"):
        if c["id"].startswith(n + "-"):
            return c
    sys.exit(f"{src}: мындай анимация жок (1…32). Тизме: montaj.py anim")


def cmd_anim(a):
    """32 даяр анимация: номери менен тандалат, тексти алмаштырылат, анан видеого коюлат."""
    if not a.id:
        for c in load_json(ANIM / "catalog.json"):
            print(f"{c['id'][:2]}  {c['dur']:>5} с  {c['ky']}  | качан: {c['use']}  | өзгөртүү: {c['params']}")
        print("Сүрөтү (номерлери менен): animations/catalog.jpg")
        return
    c = anim_info(a.id)
    name = a.name or c["id"][:2]
    if not re.fullmatch(r"\d{2}[a-z0-9_]*", name) or name[:2] != c["id"][:2]:
        sys.exit(f"--name анимациянын номеринен башталат, мисалы {c['id'][:2]}b")
    d = WORK / "anim" / name
    if not d.exists():
        d.mkdir(parents=True)
        shutil.copy(ANIM / "scenes" / f"{c['id']}.html", d / "index.html")
    shutil.copytree(ANIM / "shared", WORK / "anim" / "shared", dirs_exist_ok=True)
    if not a.render:
        print(f"OK: {(d / 'index.html').relative_to(ROOT)} — {c['ky']}, {c['dur']} с. Өзгөртүү: {c['params']}")
        print(f"Текстти алмаштырып, анан: montaj.py anim {a.id}{' --name ' + name if a.name else ''} --render")
        return
    if not (MOTION / "node_modules" / "gsap").exists() or not (MOTION / "node_modules" / "playwright-core").exists():
        run(["npm", "install", "--no-audit", "--no-fund"], cwd=MOTION)
    dst = PUBLIC / "anim" / f"{name}.mp4"
    run(["node", ANIM / "render.mjs", d, dst])
    _, _, dur = ffprobe(dst)
    print(f'OK: motion/public/anim/{name}.mp4 ({dur:.1f} с) → timeline: '
          f'{{"type": "anim", "src": "{name}", "t": …, "d": {min(dur, 3):g}, "mode": "full|half|pip"}}')


def anim_events(tl):
    """Окуяларга анимациянын узундугун жана сүрөттүн ордун кошот (Montage.tsx ушуга карап жайгаштырат)."""
    for e in tl["events"]:
        if e.get("type") != "anim":
            continue
        c = anim_info(e.get("src", ""))
        f = PUBLIC / "anim" / f"{e['src']}.mp4"
        if not f.exists():
            sys.exit(f"{f.relative_to(ROOT)} жок → адегенде: montaj.py anim {c['id'][:2]} --render")
        _, _, dur = ffprobe(f)
        rate = float(e.get("rate", 1))
        room = round((dur - float(e.get("from", 0))) / rate, 2)
        if e.get("d", 1) > room:
            print(f"  anim {e['src']}: d {e['d']} → {room} (анимация ушунча созулат)")
            e["d"] = room
        e["box"], e["bg"] = c["box"], c["bg"]


# ───────────────────────── qa: роликти жөнөтүүдөн мурунку текшерүү ─────────────────────────
VISUAL = {"big", "title", "pill", "list", "broll", "card", "chat", "versus", "scene", "anim", "stage", "follow"}
QA_TEXT = {
    "face": "жүздү жаап турат ({v} %)", "head": "башты жаап турат ({v} %)",
    "edge": "кадрдын/Reels чегинен чыгып турат ({v})", "icons": "Reels'тин оң жактагы иконкаларынын астында ({v})",
    "small": "текст өтө майда ({v} px, керек ≥ 40)", "cut": "терезеде жүз кесилип калды ({v} %)"}
QA_FIX = {
    "face": "y'ти алып сал (өзү ылдый түшөт) же stage'ге өткөр", "head": "y'ти алып сал же текстти кыскарт",
    "edge": "текстти кыскарт", "icons": "текстти кыскарт же тар карта кыл",
    "small": "текстти кыскарт (1–3 сөз) же stage кыл (чат болсо — kind: talk), mode:over болбосун", "cut": "face: башка терезе танда"}


def look_of(e):
    """Окуя көзгө эмне болуп көрүнөт — бирдейлери катар турбасын."""
    if e["type"] in ("stage", "scene"):
        k = "/".join(str(e.get(x, "")) for x in ("kind", "name") if e.get(x))
        return f"{e['type']}:{k or 'title'}" + (f"/{e['pose']}" if e.get("pose") else "")
    if e["type"] == "title":
        return "stage:title"
    return f"{e['type']}:{e.get('src', '')}" if e["type"] in ("anim", "broll") else e["type"]


def qa_plan(tl):
    """Эрежелер: ар ойго өз сахнасы, бирдейи катар эмес, бош жер жок, автор көрүнүп турсун."""
    err, warn = [], []
    dur, style = tl["duration"], tl.get("style")
    if tl.get("plain"):  # окуучу өзү «жөн гана субтитр» деген
        return err, warn
    vis = sorted((e for e in tl["events"] if e["type"] in VISUAL), key=lambda e: e["t"])
    end = lambda e: e["t"] + float(e.get("d", 1)) if e["type"] != "follow" else dur  # noqa: E731
    count = {}
    for i, e in enumerate(vis):
        k = look_of(e)
        count[k] = count.get(k, 0) + 1
        if i and look_of(vis[i - 1]) == k and k != "big" and e["type"] != "broll":
            err.append(f"{e['t']:.1f} с: «{k}» эки жолу катары менен — экинчисине башка сахна ойлоп тап")
        if e["type"] == "stage" and e.get("face") in ("right", "left") and not e.get("side"):
            err.append(f"{e['t']:.1f} с: face: {e['face']} болсо, жанына side: «чоң сөз» жаз — болбосо жарымы бош калат")
        if e["type"] == "stage" and e.get("kind") in ("prices", "steps", "flow") and e.get("times") and e["times"][0] - e["t"] > 0.5:
            err.append(f"{e['t']:.1f} с: сахна ачылды, бирок биринчи нерсе {e['times'][0] - e['t']:.1f} с кийин чыгат — t'ни {e['times'][0] - 0.2:.2f} кыл же биринчи times'ты эрте кой")
        if e["type"] == "stage" and float(e.get("d", 1)) < 1.2:
            err.append(f"{e['t']:.1f} с: «{k}» өтө кыска ({e.get('d', 1)} с) — 1,2 секунддан кем болбосун")
        if e["type"] in ("stage", "scene", "card", "versus", "chat") and e["t"] > dur - 0.6:
            err.append(f"{e['t']:.1f} с: «{k}» роликтин эң аягында — көрүнбөй калат")
        for b in vis[i + 1:]:
            if b["t"] < end(e) - 0.05 and e["type"] != "list" and b["type"] != "follow":
                err.append(f"{b['t']:.1f} с: «{look_of(b)}» мурунку «{k}» бүтө электе чыгат (ал {end(e):.1f} с бүтөт)")
            break
    for k, n in count.items():
        if n > 2 and k not in ("big",) and not k.startswith("broll"):
            err.append(f"«{k}» {n} жолу — бир роликте 2ден көп болбосун")
    if count.get("big", 0) > 4:
        err.append(f"«big» {count['big']} жолу — 4төн көп болбосун")
    if style != "paper":  # бош жер: 5 секунддан ашык эч нерсе болбосо
        t = 0.0
        for e in vis + [{"type": "end", "t": dur, "d": 0}]:
            if e["t"] - t > 5.0:
                err.append(f"{t:.1f}–{e['t']:.1f} с: {e['t'] - t:.1f} секунд экранда бир да окуя жок — сөзгө жараша сахна кош")
            t = max(t, end(e))
        board = sum(float(e.get("d", 1)) for e in vis if e["type"] in ("stage", "title") and e.get("mode") != "over")
        if board > 0.62 * dur:
            err.append(f"терезелүү сахналар роликтин {board / dur:.0%} — автор толук экранда кеминде 40 % болсун")
        if len([e for e in vis if e["type"] != "big"]) < dur / 7:
            err.append(f"сахна аз: {dur:.0f} секундга кеминде {math.ceil(dur / 7)} (big эсептелбейт)")
        tn = [e for e in vis if e["type"] == "stage" and e.get("mode") != "over"]
        for a, b in zip(tn, tn[1:]):
            if a.get("tone") and a.get("tone") == b.get("tone"):
                err.append(f"{b['t']:.1f} с: эки сахна катары менен бир фондо (tone {b['tone']})")
    # сахнанын тексти ошол учурдагы сөздөрдөнбү
    norm = lambda s: re.findall(r"[а-яёңөүa-z0-9]+", s.lower())  # noqa: E731
    for e in vis:
        txt = " ".join(str(e.get(k, "")) for k in ("text", "sub")) + " " + " ".join(e.get("items") or [])
        toks = {w[:4] for w in norm(txt)}
        near = {w[:4] for x in tl["words"] if e["t"] - 2.5 <= x["s"] <= end(e) + 2 for w in norm(x["w"])}
        if toks and not toks & near and e["type"] != "follow":
            warn.append(f"{e['t']:.1f} с: «{txt.strip()[:40]}» — ушул учурда мындай сөз айтылбайт, маанисин текшер")
    return err, warn


def write_props(tl):
    anim_events(tl)
    tl["sounds"] = sound_index()
    if (WORK / "face.json").exists():
        tl["face"] = load_json(WORK / "face.json")
    props = WORK / "props.json"
    save_json(props, tl)
    return props


def cmd_qa(a=None):
    """0 — баары жакшы, 1 — ката бар (render ошондо токтойт)."""
    tl = load_json(WORK / "timeline.json")
    err, warn = qa_plan(tl)
    if tl.get("style") != "paper" and not (WORK / "face.json").exists():
        warn.append("жүз табылган жок (work/face.json жок) — кадрларды көзүң менен кара")
    if not (MOTION / "node_modules").exists():
        run(["npm", "install", "--no-audit", "--no-fund"], cwd=MOTION)
    PUBLIC.mkdir(exist_ok=True)
    out = WORK / "qa.json"
    run(["node", "qa.mjs", write_props(tl), out, "4"], cwd=MOTION)
    q = load_json(out)
    for e in q["errors"][:3]:
        err.append("код: " + e.splitlines()[0][:300])
    if not q["frames"]:
        err.append("текшерүү бир да кадр өлчөй алган жок")
    hits = {}
    for r in q["rows"]:
        for x in r["out"]:
            h = hits.setdefault((x["err"], x["q"] if x["q"] == "sub" else x["text"][:14]), {"t": [], "x": x})
            h["t"].append(r["t"])
            if x["err"] == "small":  # туруктуу өлчөмү маанилүү, чыгып жаткандагысы эмес
                h["x"] = max(h["x"], x, key=lambda z: z["v"])
    for (k, _), h in sorted(hits.items(), key=lambda z: z[1]["t"][0]):
        if len(h["t"]) < (4 if k == "small" else 2):  # бир-эки кадр — кирүү анимациясы
            continue
        err.append(f"{h['t'][0]:.1f}–{h['t'][-1]:.1f} с: «{h['x']['text'][:30] or 'видео'}» {QA_TEXT[k].format(v=h['x']['v'])} → {QA_FIX[k]}")
    print(f"ТЕКШЕРҮҮ: {q['frames']} кадр, {len(err)} ката, {len(warn)} эскертүү")
    for e in err:
        print("  ✗ " + e)
    for w in warn:
        print("  ! " + w)
    return 1 if err else 0


def contact(src, tl, dst):
    """Ар бир окуядан бир кадр + Reels зоналары — бир сүрөт. Claude муну сөзсүз көрөт."""
    ts = sorted({round(min(tl["duration"] - 0.1, e["t"] + float(e.get("d", 1)) * 0.72), 2) for e in tl["events"] if e["type"] in VISUAL} | {0.3})[:24]
    cols = min(6, len(ts))
    inp = [x for t in ts for x in ("-ss", str(t), "-i", str(src))]
    fc = "".join(f"[{i}:v]trim=end_frame=1,{ZONES},scale=300:-2,setpts=PTS-STARTPTS[v{i}];" for i in range(len(ts)))
    lay = "|".join(f"{(i % cols) * 306}_{(i // cols) * 540}" for i in range(len(ts)))
    fc += "".join(f"[v{i}]" for i in range(len(ts))) + (f"xstack=inputs={len(ts)}:layout={lay}:fill=white" if len(ts) > 1 else "null")
    run(["ffmpeg", "-y", "-v", "error", *inp, "-filter_complex", fc, "-frames:v", "1", "-q:v", "3", dst])
    print(f"  {dst.relative_to(ROOT)} — кадрлар: {', '.join(map(str, ts))} с")


# ───────────────────────── render ─────────────────────────
def true_peak(path):
    r = subprocess.run(["ffmpeg", "-nostdin", "-i", str(path), "-vn", "-af", "ebur128=peak=true",
                        "-f", "null", "-"], capture_output=True, text=True)
    m = re.findall(r"Peak:\s*(-?[\d.]+|-inf) dBFS", r.stderr)
    lufs = re.findall(r"I:\s*(-?[\d.]+) LUFS", r.stderr)
    tp = float(m[-1]) if m and m[-1] != "-inf" else -99.0
    return tp, (float(lufs[-1]) if lufs else None)


def cmd_render(a):
    name = re.sub(r"[^\w.-]+", "_", a.name).strip("_") or "montaj"
    if not sound_index():
        cmd_sounds()
    if cmd_qa():
        sys.exit("РЕНДЕР БОЛГОН ЖОК: адегенде work/timeline.json'догу каталарды оңдо, анан кайра render.")
    tl = load_json(WORK / "timeline.json")
    props = write_props(tl)
    shutil.copy(WORK / "cut.mp4", PUBLIC / "video.mp4")
    raw = WORK / f"{name}_raw.mp4"
    conc = ["--concurrency", str(a.concurrency)] if a.concurrency else []
    run(["npx", "remotion", "render", "src/index.ts", "Montage", raw, f"--props={props}",
         "--crf", "18", "--color-space", "bt709", "--audio-bitrate", "256k", *conc], cwd=MOTION)
    final = OUT / f"{name}.mp4"
    tp, lufs = true_peak(raw)
    # голос −12 LUFS, пик не выше −1 дБ
    gain = round(-12.0 - lufs, 2) if lufs is not None else 0.0
    af = f"volume={gain}dB,alimiter=limit=0.85:attack=3:release=50:level=false"
    print(f"үн: {lufs} LUFS → −12 (+{gain} дБ), true peak {tp} dBTP")
    vcodec = ["-c:v", "copy"]
    if raw.stat().st_size / 1e6 > 95:  # GitHub 100 МБ чеги
        kbps = int(90 * 8000 / tl["duration"]) - 300
        vcodec = ["-c:v", "libx264", "-b:v", f"{kbps}k", "-maxrate", f"{kbps}k", "-bufsize", f"{2 * kbps}k",
                  "-preset", "medium"]
    for lim in (0.85, 0.75, 0.66):  # true peak ≤ −1 дБ (AAC пикти бир аз көтөрөт — керек болсо катуураак чектейбиз)
        af = f"volume={gain}dB,alimiter=limit={lim}:attack=3:release=50:level=false"
        run(["ffmpeg", "-y", "-v", "error", "-i", raw, *vcodec, "-af", af, "-c:a", "aac", "-b:a", "256k",
             "-movflags", "+faststart", final])
        tp2, lufs2 = true_peak(final)
        if tp2 <= -1.0:
            break
    print(f"даяр үн: {lufs2} LUFS, true peak {tp2} dBTP")
    raw.unlink(missing_ok=True)
    _, _, fd = ffprobe(final)
    if abs(fd - tl["duration"]) > 0.25 or (tp2 or 0) > -0.9 or lufs2 is None or abs(lufs2 + 12) > 1.5:
        print(f"ЭСКЕРТҮҮ: узундугу {fd:.2f} с (керек {tl['duration']:.2f}), {lufs2} LUFS, пик {tp2} — текшер")
    contact(final, tl, WORK / "qa.jpg")
    mark_done(final.name)
    print("work/qa.jpg'ди сөзсүз кара: ар бир кадр сөздүн маанисин көрсөтөбү?")
    print(f"OK: {final.relative_to(ROOT)} ({final.stat().st_size / 1e6:.1f} МБ)")


# ───────────────────────── check ─────────────────────────
ZONES = ("drawbox=x=0:y=0:w=1080:h=115:color=magenta@0.35:t=fill,"
         "drawbox=x=0:y=0:w=48:h=1920:color=magenta@0.35:t=fill,"
         "drawbox=x=1032:y=0:w=48:h=1920:color=magenta@0.35:t=fill,"
         "drawbox=x=887:y=1095:w=145:h=450:color=magenta@0.35:t=fill,"
         "drawbox=x=0:y=1545:w=1080:h=375:color=magenta@0.35:t=fill")


def cmd_check(a):
    src = Path(a.video) if a.video else max(OUT.glob("*.mp4"), key=os.path.getmtime, default=WORK / "cut.mp4")
    # Reels: үстү 0–115, четтер 48 px, оң жакта иконкалар x 887+ (y 1095ден), асты y ≥ 1545
    for t in a.times:
        dst = WORK / f"check_{t}.jpg"
        run(["ffmpeg", "-y", "-v", "error", "-ss", str(t), "-i", src, "-frames:v", "1",
             "-vf", ZONES + ",scale=540:-2", dst])
        print(f"  {dst.relative_to(ROOT)}")


def main():
    p = argparse.ArgumentParser()
    sp = p.add_subparsers(dest="cmd", required=True)
    x = sp.add_parser("prepare")
    g = x.add_mutually_exclusive_group(required=True)
    g.add_argument("--url")
    g.add_argument("--file")
    g.add_argument("--drive", nargs="?", const="new", help="Drive папкасынан: жаңы видео же аталышынын бөлүгү")
    x = sp.add_parser("drive")
    x.add_argument("--set", help="папканын шилтемеси (бир жолу)")
    x = sp.add_parser("cut")
    x.add_argument("--speed", type=float, default=1.1)
    x.add_argument("--no-cut", action="store_true")
    x = sp.add_parser("auto")
    x.add_argument("--accent", default="#F5D24F")
    x.add_argument("--style", choices=["sary", "coach", "glass", "neon", "krasota", "mult", "paper"])
    x.add_argument("--palette", choices=["blue", "purple", "green"])
    x.add_argument("--plain", action="store_true", help="жөн гана субтитр: сахналар талап кылынбайт")
    x.add_argument("--force", action="store_true")
    x = sp.add_parser("hero")
    x.add_argument("--t", type=float, default=1.5)
    x.add_argument("--keep", action="store_true", help="work/hero.json'ду өзгөртпөй кайра тартуу")
    x.add_argument("--palette", choices=["blue", "purple", "green"])
    x.add_argument("--only", choices=["mult", "paper"])
    x = sp.add_parser("find")
    x.add_argument("query")
    x.add_argument("--n", type=int, default=8)
    x = sp.add_parser("broll")
    x.add_argument("id")
    x.add_argument("--name")
    x = sp.add_parser("anim")
    x.add_argument("id", nargs="?", help="номери 1…32; жазбасаңыз — тизме")
    x.add_argument("--name", help="бир анимациянын экинчи көчүрмөсү, мисалы 23b")
    x.add_argument("--render", action="store_true")
    x = sp.add_parser("render")
    x.add_argument("--name", default="montaj")
    x.add_argument("--concurrency", type=int, default=0)
    x = sp.add_parser("check")
    x.add_argument("times", nargs="+", type=float)
    x.add_argument("--video")
    sp.add_parser("sounds")
    sp.add_parser("qa")
    x = sp.add_parser("sfx")
    x.add_argument("query", nargs="?")
    x.add_argument("--n", type=int, default=12)
    x.add_argument("--add", type=int)
    x.add_argument("--name")
    x.add_argument("--max", type=float, default=1.0)
    x.add_argument("--desc", default="")
    a = p.parse_args()
    {"prepare": cmd_prepare, "cut": cmd_cut, "auto": cmd_auto, "render": cmd_render, "sfx": cmd_sfx, "drive": cmd_drive,
     "check": cmd_check, "qa": lambda a: sys.exit(cmd_qa(a)), "sounds": cmd_sounds, "broll": cmd_broll, "hero": cmd_hero, "find": cmd_find, "anim": cmd_anim}[a.cmd](a)


if __name__ == "__main__":
    main()
