"""Жүздү кармоо: мурундун учу кадрда бир жерде турат (көрсөтмө эмес — код өзү кылат).

YuNet (OpenCV Zoo, MIT, scripts/face_yunet.onnx, 230 КБ) + оптикалык агым: жүз ар бир кадрда табылат,
кадрлар арасындагы кыймыл так өлчөнөт, экөө бириктирилет — калтырабайт. Кошумча эч нерсе орнотулбайт
(opencv-python-headless setup.sh'те бар).

plan(...)  — ар бир кесим үчүн чоңойтуу жана мурундун орду;
render(...) — баштапкы видеодон түз кадрлап чыгат (бир гана кодировка);
face.json   — даяр кадрдагы жүздүн орду: баштын үстү, ээк, туурасы (карталар ушуга карап коюлат).
"""
import subprocess
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
W, H = 1080, 1920
TW, TH = 540, 960          # из какого размера ищем лицо
NOSE_X, NOSE_Y = 540, 768  # центр по ширине, 40 % высоты
FACE_AIM = 400             # желаемая высота лица (лоб — подбородок), px
FACE_MAX = 640             # крупнее не приближаем (селфи с руки, где лицо и так крупное, — до 1,15 обычного)
CROP = "scale={w}:{h}:force_original_aspect_ratio=increase:flags=area,crop={w}:{h}"


def gauss(x, s):
    r = max(1, int(3 * s))
    g = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2)
    return np.convolve(np.pad(x, r, mode="edge"), g / g.sum(), "valid")


def envelope(v, r):
    """Кыймылдуу максимум + жылмалоо: v'ден төмөн түшпөйт, бирок секирбейт."""
    w = np.lib.stride_tricks.sliding_window_view(np.pad(v, r, mode="edge"), 2 * r + 1).max(1)
    k = np.ones(r) / r
    q = np.pad(w, r, mode="edge")
    q = np.convolve(q, k, "same")
    return np.convolve(q, k, "same")[r:-r]


def _frames(src, vf, w, h):
    p = subprocess.Popen(["ffmpeg", "-nostdin", "-v", "error", "-i", str(src), "-an", "-sn", "-dn", "-vf", vf,
                          "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"],
                         stdout=subprocess.PIPE, bufsize=10 ** 8)
    size = w * h * 3
    try:
        while True:
            b = p.stdout.read(size)
            if len(b) < size:
                break
            yield np.frombuffer(b, np.uint8).reshape(h, w, 3)
    finally:
        p.kill()
        p.wait()


def track(src):
    """Жүз 30 к/с торунда: (N, 6) — мурун x, y, кутунун борбору x, туурасы, үстү, асты (кадр 1080×1920). Жүз жок → None."""
    import cv2
    det = cv2.FaceDetectorYN.create(str(HERE / "face_yunet.onnx"), "", (TW, TH), 0.6)
    box, path, flow, prev, last = [], [], np.zeros(2), None, None
    for f in _frames(src, f"fps=30,{CROP.format(w=TW, h=TH)}", TW, TH):
        g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
        _, q = det.detect(f)
        r = None
        if q is not None:
            c = [z for z in q if z[2] > 45]
            if c:  # самый уверенный и ближайший к прошлому кадру
                r = max(c, key=lambda z: 2 * z[14] + z[3] / TH -
                        (0 if last is None else np.hypot(z[8] - last[8], z[9] - last[9]) / 120))
        if prev is not None and last is not None:
            x, y, w, h = last[:4]
            m = np.zeros_like(g)
            cv2.ellipse(m, (int(x + w / 2), int(y + h / 2)), (int(w * .42), int(h * .42)), 0, 0, 360, 255, -1)
            p0 = cv2.goodFeaturesToTrack(prev, 120, 0.01, 5, mask=m)
            if p0 is not None and len(p0) > 8:
                lk = dict(winSize=(21, 21), maxLevel=3)
                p1, s1, _ = cv2.calcOpticalFlowPyrLK(prev, g, p0, None, **lk)
                b, s2, _ = cv2.calcOpticalFlowPyrLK(g, prev, p1, None, **lk)
                k = (s1.ravel() > 0) & (s2.ravel() > 0) & (np.abs(b - p0).reshape(-1, 2).max(1) < 1)
                if k.sum() > 6:
                    A, _ = cv2.estimateAffinePartial2D(p0[k], p1[k], ransacReprojThreshold=1.5)
                    if A is not None:
                        flow = flow + (A @ np.array([last[8], last[9], 1.0]) - last[8:10])
        path.append(flow.copy())
        if r is not None:
            last = r
        box.append(r[:15] if r is not None else np.full(15, np.nan))
        prev = g
    if not box:
        return None
    D, P = np.array(box, float), np.array(path)
    ok = ~np.isnan(D[:, 0])
    if ok.mean() < 0.5:
        return None
    i = np.arange(len(D))

    def clean(v, dev, s):
        v = np.interp(i, i[ok], v[ok])
        pad = np.pad(v, 15, mode="edge")
        med = np.median(np.lib.stride_tricks.sliding_window_view(pad, 31), axis=1)
        return gauss(np.where(np.abs(v - med) > dev, med, v), s)

    k = W / TW
    nose = [P[:, c] + clean(D[:, 8 + c] - P[:, c], 8, 12) for c in (0, 1)]
    nose = [gauss(v, 2) for v in nose]  # сглаживание σ = 2 кадра
    dx = clean(D[:, 0] + D[:, 2] / 2 - D[:, 8], 12, 12)
    top = clean(D[:, 9] - D[:, 1], 14, 12)
    bot = clean(D[:, 1] + D[:, 3] - D[:, 9], 14, 12)
    wid = clean(D[:, 2], 14, 12)
    return np.stack([nose[0], nose[1], nose[0] + dx, wid, nose[1] - top, nose[1] + bot], 1) * k


def plan(tr, pieces, src_t, piece_of, src_w, hook):
    """Ар бир чыгуучу кадр үчүн чоңойтуу z жана мурундун максаттуу орду (tx, ty)."""
    n = len(src_t)
    grid = np.arange(len(tr)) / 30
    nx, ny = (np.interp(src_t, grid, tr[:, c]) for c in (0, 1))
    fh = np.interp(src_t, grid, tr[:, 5] - tr[:, 4])
    med = float(np.median(fh))
    cap = max(FACE_MAX, 1.15 * med)                      # предельная высота лица в готовом кадре
    zsrc = 1.5 if src_w >= 2 * W else 1.25               # больше — видно мыло
    close = med > 560                                    # лицо крупное: выравниваем размер, без ступенек
    aim = min(max(FACE_AIM, med if close else 0), cap)
    idx = [np.flatnonzero(piece_of == k) for k in range(len(pieces))]
    z, step = np.ones(n), 0
    for k, j in enumerate(idx):
        if not len(j):
            continue
        if k and pieces[k][0] - pieces[k - 1][1] > 0.12:  # чыныгы кесим — план алмашат, секирик билинбейт
            step = 1 - step
        x, y, f = nx[j], ny[j], float(np.percentile(fh[j], 90))
        need = max(NOSE_X / max(x.min(), 1), (W - NOSE_X) / max(W - x.max(), 1),
                   NOSE_Y / max(y.min(), 1), (H - NOSE_Y) / max(H - y.max(), 1))
        zk = min(max(aim / f, need, 1.0), max(1.0, cap / f), zsrc)
        z[j] = zk * (1.07 if step and not close else 1.0)
        if close:  # телефон колдо: аралык өзгөрөт — чоңдукту ар бир кадрда жай теңдейбиз
            nd = np.maximum.reduce([NOSE_X / np.maximum(x, 1), (W - NOSE_X) / np.maximum(W - x, 1),
                                    NOSE_Y / np.maximum(y, 1), (H - NOSE_Y) / np.maximum(H - y, 1), aim / fh[j]])
            z[j] = np.clip(envelope(np.clip(nd, 1.0, np.clip(cap / fh[j], 1.0, zsrc)), 12), 1.0, zsrc)
    # общая точка носа: та, до которой дотягивается большинство кадров; дальше — плавно следуем
    out = []
    for v, size, c in ((nx, W, NOSE_X), (ny, H, NOSE_Y)):
        lo, hi = size - (size - v) * z, v * z             # куда нос можно поставить, не показав край кадра
        t = np.empty(n)
        for j in idx:
            if len(j):
                a_, b_ = lo[j].max(), hi[j].min()
                if a_ <= b_:
                    t[j] = np.clip(c, a_, b_)            # лицо стоит на месте весь кусок
                else:                                    # не дотянуться: плавно ведём, край кадра не показываем
                    l_, h_ = envelope(lo[j], 12), -envelope(-hi[j], 12)
                    t[j] = np.where(l_ <= h_, np.clip(c, l_, np.maximum(l_, h_)), (l_ + h_) / 2)
        out.append(t)
    tx, ty = out
    if hook > 0:  # хук: жалпы пландан негизги планга, биринчи сөздүн аягына чейин
        m = max(3, int(round(hook * 30)))
        u = 1 - (1 - np.clip(np.arange(min(m, n)) / m, 0, 1)) ** 3
        z0 = max(1.0, z[0] * 0.84)
        z[:len(u)] = z0 + (z[:len(u)] - z0) * u
    # край кадра не показываем
    tx = np.clip(tx, W - (W - nx) * z, nx * z)
    ty = np.clip(ty, H - (H - ny) * z, ny * z)
    return z, tx, ty, nx, ny


def track_cached(src, work):
    """Кармоо бир жолу эсептелет: кайра кескенде work/face_track.npz окулат."""
    st = Path(src).stat()
    key = np.array([st.st_size, int(st.st_mtime)])
    p = Path(work) / "face_track.npz"
    if p.exists():
        d = np.load(p)
        if (d["key"] == key).all():
            return d["tr"] if len(d["tr"]) else None
    tr = track(src)
    np.savez(p, key=key, tr=tr if tr is not None else np.zeros((0, 6)))
    return tr


def render(src, out, pieces, speed, fps_src, src_wh, color, hook, audio_args):
    """pieces — [(баштоо с, аягы с), …] баштапкы убакытта. Видео исходниктен бир жолу коддолот."""
    import cv2
    tr = track_cached(src, Path(out).parent)
    total = sum(b - a for a, b in pieces)
    n = max(1, int(round(total / speed * 30)))
    starts = np.cumsum([0.0] + [b - a for a, b in pieces])
    tau = np.minimum(np.arange(n) * speed / 30, total - 1e-3)
    piece_of = np.clip(np.searchsorted(starts, tau, side="right") - 1, 0, len(pieces) - 1)
    src_t = np.array([pieces[k][0] + t - starts[k] for k, t in zip(piece_of, tau)])
    rate = 60 if fps_src > 45 else 30
    big = src_wh[0] >= 1300
    DW, DH = (1350, 2400) if big else (W, H)
    if tr is not None:
        z, tx, ty, nx, ny = plan(tr, pieces, src_t, piece_of, src_wh[0], hook)
    else:
        print("ЭСКЕРТҮҮ: видеодо жүз табылган жок — кадр ортосунан кесилди", flush=True)
    want = np.round(src_t * rate).astype(int)
    lim = [(int(a * rate) - 1, int(b * rate) + 2) for a, b in pieces]
    sel = "+".join(f"between(n\\,{max(0, a)}\\,{b})" for a, b in lim)
    nums = sorted({i for a, b in lim for i in range(max(0, a), b + 1)})
    enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", "30",
                            "-i", "-", *audio_args, "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709",
                            "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-colorspace", "bt709",
                            "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", str(out)],
                           stdin=subprocess.PIPE)
    it = zip(nums, _frames(src, f"fps={rate},select='{sel}',{color}{CROP.format(w=DW, h=DH)}", DW, DH))
    cur, img = -1, None
    for j in range(n):
        while cur < want[j]:
            nxt = next(it, None)
            if nxt is None:
                break
            cur, img = nxt
        if img is None:
            break
        if tr is None:
            o = img if (DW, DH) == (W, H) else cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
        else:
            s = z[j] * W / DW
            M = np.float32([[s, 0, tx[j] - nx[j] * z[j]], [0, s, ty[j] - ny[j] * z[j]]])
            o = cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR if s > 0.8 and s <= 1 else cv2.INTER_CUBIC,
                               borderMode=cv2.BORDER_REPLICATE)
        enc.stdin.write(o.tobytes())
    enc.stdin.close()
    if enc.wait():
        raise SystemExit("ffmpeg: видео жазылган жок")
    if tr is None:
        return n, None
    # жүздүн даяр кадрдагы орду — ар бир кадр
    grid = np.arange(len(tr)) / 30
    g = {c: np.interp(src_t, grid, tr[:, i]) for i, c in enumerate(("nx", "ny", "cx", "w", "top", "bot"))}
    X = lambda v: tx + (v - nx) * z  # noqa: E731
    Y = lambda v: ty + (v - ny) * z  # noqa: E731
    fh = (g["bot"] - g["top"]) * z
    rows = np.stack([X(g["nx"]), Y(g["ny"]), X(g["cx"]), g["w"] * z, Y(g["top"]) - 0.30 * fh, Y(g["bot"])], 1)
    off = np.abs(tx - NOSE_X)
    print(f"жүз: чоңойтуу {z.min():.2f}–{z.max():.2f}, мурун борбордон эң көп {off.max():.0f} px четтейт, "
          f"бийиктиги {np.median(fh):.0f} px", flush=True)
    return n, {"step": 1, "fps": 30, "cols": ["nose_x", "nose_y", "cx", "w", "head_top", "chin"],
               "rows": np.round(rows, 1).tolist()}
