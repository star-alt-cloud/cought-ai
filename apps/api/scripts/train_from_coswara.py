"""
Train a real baseline acoustic cough classifier directly from dataset/archive.zip (Coswara).
Extracts the exact same normalized 64x128 Mel-like STFT spectrogram statistics as
AudioProcessor so inference runs in <10ms using pure NumPy (zero PyTorch dependency).

Labels (binary respiratory risk screening prototype):
  - 0 (Normal / Low risk): covid_status in {'healthy', 'no_resp_illness_exposed', 'recovered_full'}
  - 1 (Abnormal / Respiratory risk): covid_status in {'positive_mild', 'positive_moderate',
      'positive_asymp', 'resp_illness_not_identified'} OR cld == 'True' OR pneumonia == 'True'

NOTE: Coswara does NOT contain lab-confirmed TB (TCM/Sputum BTA) labels.
This model serves as an honest, real-audio baseline prototype until a CODA-TB
model (.onnx) is trained and uploaded via /admin/models.
"""

import csv
import io
import json
import math
import zipfile
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np

# Ensure we can import AudioProcessor utilities cleanly
ROOT = Path(__file__).resolve().parents[3]
ZIP_PATH = ROOT / "dataset" / "archive.zip"
OUTPUT_DIR = ROOT / "apps" / "api" / "models_store"
OUTPUT_MODEL_PATH = OUTPUT_DIR / "tbcough_coswara_baseline.npz"
OUTPUT_META_PATH = OUTPUT_DIR / "tbcough_coswara_baseline_meta.json"

TARGET_SR = 16000
TARGET_H = 64
TARGET_W = 128

POS_STATUSES = {
    "positive_mild",
    "positive_moderate",
    "positive_asymp",
    "resp_illness_not_identified",
}
NEG_STATUSES = {
    "healthy",
    "no_resp_illness_exposed",
    "recovered_full",
}


def load_wav_mono(raw_bytes: bytes) -> Tuple[np.ndarray, int] | None:
    import wave

    try:
        with wave.open(io.BytesIO(raw_bytes), "rb") as wf:
            sr = wf.getframerate()
            ch = wf.getnchannels()
            sw = wf.getsampwidth()
            frames = wf.readframes(wf.getnframes())
        if sw == 2:
            audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
        elif sw == 4:
            audio = np.frombuffer(frames, dtype=np.int32).astype(np.float32) / 2147483648.0
        elif sw == 1:
            audio = (np.frombuffer(frames, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
        else:
            return None
        if ch > 1:
            audio = audio.reshape(-1, ch).mean(axis=1)
        if audio.size < int(sr * 0.5):
            return None
        if sr != TARGET_SR:
            dur = audio.size / float(sr)
            target_len = max(1, int(round(dur * TARGET_SR)))
            x_old = np.linspace(0.0, 1.0, num=audio.size, endpoint=False)
            x_new = np.linspace(0.0, 1.0, num=target_len, endpoint=False)
            audio = np.interp(x_new, x_old, audio).astype(np.float32)
        # Keep up to 5 seconds centered on peak energy
        max_len = TARGET_SR * 5
        if audio.size > max_len:
            peak_idx = int(np.argmax(np.abs(audio)))
            start = max(0, min(peak_idx - max_len // 2, audio.size - max_len))
            audio = audio[start : start + max_len]
        return audio, TARGET_SR
    except Exception:
        return None


def extract_feature_vector(audio: np.ndarray) -> np.ndarray:
    """
    Matches AudioProcessor's normalized 64x128 spectrogram representation and
    summarizes it into a compact, shift-invariant 154-dim acoustic descriptor:
      - 64 freq-band means
      - 64 freq-band stds
      - 16 temporal envelope percentiles (energy dynamics across cough bursts)
      - 10 global spectral/time-domain statistics
    """
    frame_size = 512
    hop = 256
    if audio.size < frame_size:
        audio = np.pad(audio, (0, frame_size - audio.size))
    n_frames = max(1, 1 + (audio.size - frame_size) // hop)
    window = np.hanning(frame_size).astype(np.float32)

    # Vectorized framing for speed
    idx = np.arange(frame_size)[None, :] + (np.arange(n_frames) * hop)[:, None]
    frames = audio[idx] * window[None, :]
    mags = np.abs(np.fft.rfft(frames, axis=1))[:, : frame_size // 2]  # (T, 256)

    # Bin into 64 frequency bands
    spec = mags.reshape(n_frames, TARGET_H, 4).mean(axis=2).T  # (64, T)
    mel_db = 20.0 * np.log10(np.maximum(spec, 1e-6))

    # Normalize exactly like AudioProcessor
    mean_db = float(np.mean(mel_db))
    std_db = float(np.std(mel_db)) + 1e-6
    norm_mel = ((mel_db - mean_db) / std_db).astype(np.float32)

    band_mean = norm_mel.mean(axis=1)  # (64,)
    band_std = norm_mel.std(axis=1)  # (64,)

    # Temporal energy envelope (16 quantiles)
    frame_rms = np.sqrt(np.mean(np.square(frames), axis=1) + 1e-12)
    qs = np.linspace(5, 95, 16)
    env_q = np.percentile(frame_rms, qs).astype(np.float32)
    env_q = env_q / (float(np.max(env_q)) + 1e-6)

    # Global statistics
    zcr = float(np.mean(np.abs(np.diff(np.signbit(audio).astype(np.float32)))))
    rms_all = float(np.sqrt(np.mean(np.square(audio)) + 1e-12))
    peak = float(np.max(np.abs(audio)) + 1e-6)
    crest = float(peak / (rms_all + 1e-6))
    freqs = np.linspace(0.0, TARGET_SR / 2.0, TARGET_H, dtype=np.float32)
    power = np.maximum(spec.mean(axis=1), 1e-9)
    power_sum = float(np.sum(power))
    centroid = float(np.sum(freqs * power) / power_sum) / (TARGET_SR / 2.0)
    bw = float(np.sqrt(np.sum(((freqs / (TARGET_SR / 2.0) - centroid) ** 2) * power) / power_sum))
    high_low = float(np.mean(power[32:]) / (np.mean(power[:32]) + 1e-9))
    flatness = float(np.exp(np.mean(np.log(power))) / (np.mean(power) + 1e-9))
    snr_est = float(
        10.0 * math.log10(max(float(np.percentile(frame_rms**2, 90)), 1e-12) / max(float(np.percentile(frame_rms**2, 15)), 1e-12))
    )

    globals_vec = np.array(
        [
            mean_db / 40.0,
            std_db / 20.0,
            zcr,
            rms_all,
            crest / 15.0,
            centroid,
            bw,
            min(high_low, 5.0) / 5.0,
            flatness,
            np.clip(snr_est, 0.0, 60.0) / 60.0,
        ],
        dtype=np.float32,
    )
    return np.concatenate([band_mean, band_std, env_q, globals_vec], axis=0)


def sigmoid(z: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-np.clip(z, -30.0, 30.0)))


def train_mlp_numpy(
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_val: np.ndarray,
    y_val: np.ndarray,
    seed: int = 42,
    hidden_dim: int = 48,
    epochs: int = 45,
    lr: float = 0.012,
    l2: float = 1e-3,
) -> Dict[str, np.ndarray]:
    rng = np.random.default_rng(seed)
    n, d = X_train.shape

    # Class balance weights
    pos = float(np.sum(y_train == 1))
    neg = float(np.sum(y_train == 0))
    w_pos = n / (2.0 * max(pos, 1.0))
    w_neg = n / (2.0 * max(neg, 1.0))
    sample_w = np.where(y_train == 1, w_pos, w_neg).astype(np.float32)

    W1 = (rng.standard_normal((d, hidden_dim)) * np.sqrt(2.0 / d)).astype(np.float32)
    b1 = np.zeros(hidden_dim, dtype=np.float32)
    W2 = (rng.standard_normal((hidden_dim, 1)) * np.sqrt(1.0 / hidden_dim)).astype(np.float32)
    b2 = np.zeros(1, dtype=np.float32)

    best_auc = -1.0
    best_weights = None
    batch_size = 64

    for _epoch in range(epochs):
        perm = rng.permutation(n)
        for start in range(0, n, batch_size):
            bi = perm[start : start + batch_size]
            xb = X_train[bi]
            yb = y_train[bi][:, None]
            wb = sample_w[bi][:, None]

            z1 = xb @ W1 + b1
            h1 = np.maximum(0.0, z1)  # ReLU
            z2 = h1 @ W2 + b2
            p = sigmoid(z2)

            diff = ((p - yb) * wb) / float(len(bi))
            dW2 = h1.T @ diff + l2 * W2
            db2 = np.sum(diff, axis=0)
            dh1 = diff @ W2.T
            dz1 = dh1 * (z1 > 0.0)
            dW1 = xb.T @ dz1 + l2 * W1
            db1 = np.sum(dz1, axis=0)

            W2 -= lr * dW2
            b2 -= lr * db2
            W1 -= lr * dW1
            b1 -= lr * db1

        # Evaluate AUC on val split
        val_p = sigmoid(np.maximum(0.0, X_val @ W1 + b1) @ W2 + b2).ravel()
        auc = compute_auc(y_val, val_p)
        if auc > best_auc:
            best_auc = auc
            best_weights = {
                "W1": W1.copy(),
                "b1": b1.copy(),
                "W2": W2.copy(),
                "b2": b2.copy(),
            }

    return best_weights  # type: ignore[return-value]


def compute_auc(y_true: np.ndarray, y_score: np.ndarray) -> float:
    pos = y_score[y_true == 1]
    neg = y_score[y_true == 0]
    if pos.size == 0 or neg.size == 0:
        return 0.5
    order = np.argsort(y_score)
    ranks = np.empty_like(order, dtype=np.float64)
    ranks[order] = np.arange(1, y_score.size + 1)
    pos_ranks = ranks[y_true == 1].sum()
    n_pos = float(pos.size)
    n_neg = float(neg.size)
    return float((pos_ranks - n_pos * (n_pos + 1.0) / 2.0) / (n_pos * n_neg))


def main() -> None:
    if not ZIP_PATH.exists():
        raise FileNotFoundError(f"Dataset not found: {ZIP_PATH}")

    print(f"[Train] Reading {ZIP_PATH.name} ...")
    labels_by_id: Dict[str, int] = {}
    with zipfile.ZipFile(ZIP_PATH, "r") as z:
        for name in z.namelist():
            if name.startswith("csvs/") and name.endswith(".csv"):
                text = z.read(name).decode("utf-8", errors="ignore")
                for row in csv.DictReader(io.StringIO(text)):
                    uid = (row.get("id") or "").strip()
                    if not uid:
                        continue
                    status = (row.get("covid_status") or "").strip()
                    cld = (row.get("cld") or "").strip().lower() == "true"
                    pneu = (row.get("pneumonia") or "").strip().lower() == "true"
                    if status in POS_STATUSES or cld or pneu:
                        labels_by_id[uid] = 1
                    elif status in NEG_STATUSES:
                        labels_by_id[uid] = 0

        wav_entries = [n for n in z.namelist() if n.endswith("/cough.wav")]
        print(f"[Train] Found {len(wav_entries)} cough.wav files, {len(labels_by_id)} labeled IDs.")

        X_list: List[np.ndarray] = []
        y_list: List[int] = []
        skipped = 0
        for idx, entry in enumerate(wav_entries):
            uid = Path(entry).parent.name
            if uid not in labels_by_id:
                continue
            loaded = load_wav_mono(z.read(entry))
            if loaded is None:
                skipped += 1
                continue
            audio, _ = loaded
            if float(np.sqrt(np.mean(np.square(audio)))) < 0.001:
                skipped += 1
                continue
            X_list.append(extract_feature_vector(audio))
            y_list.append(labels_by_id[uid])
            if (len(X_list)) % 400 == 0:
                print(f"  processed {len(X_list)} samples...")

    X = np.vstack(X_list).astype(np.float32)
    y = np.asarray(y_list, dtype=np.float32)
    print(f"[Train] Final dataset: N={len(y)} (pos={int(y.sum())}, neg={int((y==0).sum())}), skipped={skipped}")

    # Stratified 80/20 train/validation split
    rng = np.random.default_rng(42)
    pos_idx = rng.permutation(np.where(y == 1)[0])
    neg_idx = rng.permutation(np.where(y == 0)[0])
    pos_cut = int(len(pos_idx) * 0.8)
    neg_cut = int(len(neg_idx) * 0.8)
    tr_idx = np.concatenate([pos_idx[:pos_cut], neg_idx[:neg_cut]])
    va_idx = np.concatenate([pos_idx[pos_cut:], neg_idx[neg_cut:]])
    rng.shuffle(tr_idx)
    rng.shuffle(va_idx)

    mu = X[tr_idx].mean(axis=0).astype(np.float32)
    sigma = (X[tr_idx].std(axis=0) + 1e-6).astype(np.float32)
    X_tr = (X[tr_idx] - mu) / sigma
    X_va = (X[va_idx] - mu) / sigma
    y_tr = y[tr_idx]
    y_va = y[va_idx]

    weights = train_mlp_numpy(X_tr, y_tr, X_va, y_va)
    val_probs = sigmoid(np.maximum(0.0, X_va @ weights["W1"] + weights["b1"]) @ weights["W2"] + weights["b2"]).ravel()
    val_preds = (val_probs >= 0.5).astype(np.float32)

    acc = float(np.mean(val_preds == y_va)) * 100.0
    tp = float(np.sum((val_preds == 1) & (y_va == 1)))
    fp = float(np.sum((val_preds == 1) & (y_va == 0)))
    fn = float(np.sum((val_preds == 0) & (y_va == 1)))
    precision = tp / max(tp + fp, 1.0)
    recall = tp / max(tp + fn, 1.0)
    f1 = 2 * precision * recall / max(precision + recall, 1e-6)
    auc = compute_auc(y_va, val_probs)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        OUTPUT_MODEL_PATH,
        mu=mu,
        sigma=sigma,
        W1=weights["W1"],
        b1=weights["b1"],
        W2=weights["W2"],
        b2=weights["b2"],
    )
    meta = {
        "nama_model": "TBCough-Coswara-AcousticMLP",
        "versi": "v1.1.0-coswara",
        "akurasi": round(acc, 2),
        "roc_auc": round(auc, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "samples_total": int(len(y)),
        "samples_train": int(len(tr_idx)),
        "samples_val": int(len(va_idx)),
        "samples_pos": int(y.sum()),
        "samples_neg": int((y == 0).sum()),
        "dataset_source": "Coswara (dataset/archive.zip)",
        "disclaimer": (
            "Dilatih pada dataset Coswara (sehat vs keluhan pernapasan/COVID) sebagai baseline "
            "prototipe. Ganti dengan model terlatih dataset klinis TBC (mis. CODA TB) untuk produksi medis."
        ),
    }
    OUTPUT_META_PATH.write_text(json.dumps(meta, indent=2), encoding="utf-8")

    print("========================================")
    print("TRAINING COMPLETE:", json.dumps(meta, indent=2))
    print("Saved weights ->", OUTPUT_MODEL_PATH)
    print("Saved meta    ->", OUTPUT_META_PATH)


if __name__ == "__main__":
    main()
