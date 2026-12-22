from dataclasses import dataclass
from typing import List, Optional

from app.core.config import settings
from app.models.enums import RiskCategory


@dataclass
class RiskScoringResult:
    audio_probability: float  # 0.0 - 1.0
    symptom_score: float  # 0.0 - 100.0
    risk_factor_score: float  # 0.0 - 100.0
    final_risk_score: float  # 0.0 - 100.0
    kategori_risiko: RiskCategory
    catatan_medis: str
    rekomendasi: List[str]
    rujukan_faskes: bool


class RiskScoringService:
    """
    Multimodal Risk Score Calculator combining:
      - Acoustic CNN probability (w_a = 0.50)
      - Clinical symptom score (w_s = 0.30)
      - Risk factor score (w_r = 0.20)
    Category thresholds:
      - < 40  : RENDAH
      - 40-70 : SEDANG
      - > 70  : TINGGI
    """

    def __init__(self) -> None:
        total_w = settings.AUDIO_WEIGHT + settings.SYMPTOM_WEIGHT + settings.RISK_FACTOR_WEIGHT
        if total_w <= 0:
            self.w_audio, self.w_symptom, self.w_risk = 0.50, 0.30, 0.20
        else:
            self.w_audio = settings.AUDIO_WEIGHT / total_w
            self.w_symptom = settings.SYMPTOM_WEIGHT / total_w
            self.w_risk = settings.RISK_FACTOR_WEIGHT / total_w

    @staticmethod
    def compute_symptom_score(
        batuk_dahak: bool,
        demam: bool,
        keringat_malam: bool,
        bb_turun: bool,
    ) -> float:
        # Weighted clinical TB symptom relevance (total = 1.0)
        score = 0.0
        if batuk_dahak:
            score += 0.35
        if demam:
            score += 0.20
        if keringat_malam:
            score += 0.25
        if bb_turun:
            score += 0.20
        return round(min(score, 1.0) * 100.0, 2)

    @staticmethod
    def compute_risk_factor_score(
        kontak_tbc: bool,
        merokok: bool,
        riwayat_tbc: bool,
        faktor_lingkungan: Optional[str] = None,
    ) -> float:
        score = 0.0
        if kontak_tbc:
            score += 0.40
        if merokok:
            score += 0.20
        if riwayat_tbc:
            score += 0.25
        if faktor_lingkungan and faktor_lingkungan.strip():
            # Non-empty risky environmental context adds mild weight unless explicitly "baik"
            text_l = faktor_lingkungan.lower()
            healthy_markers = ("ventilasi baik", "sehat", "bersih", "tidak ada")
            if not any(m in text_l for m in healthy_markers):
                score += 0.15
        return round(min(score, 1.0) * 100.0, 2)

    @staticmethod
    def categorize(final_score: float) -> RiskCategory:
        if final_score < 40.0:
            return RiskCategory.RENDAH
        if final_score <= 70.0:
            return RiskCategory.SEDANG
        return RiskCategory.TINGGI

    @staticmethod
    def build_guidance(
        category: RiskCategory,
        batuk_dahak: bool,
        kontak_tbc: bool,
    ) -> tuple[str, List[str], bool]:
        if category == RiskCategory.RENDAH:
            catatan = (
                "Risiko awal rendah. Tidak terdeteksi indikasi kuat TBC pada pemeriksaan "
                "mandiri ini. Tetap jaga pola hidup sehat dan pantau kondisi pernapasan Anda."
            )
            rekomendasi = [
                "Pastikan rumah memiliki ventilasi udara dan pencahayaan matahari yang cukup.",
                "Terapkan etika batuk dan konsumsi makanan bergizi untuk menjaga imunitas.",
                "Lakukan pemeriksaan ke fasilitas kesehatan apabila batuk berlangsung lebih dari 2 minggu.",
            ]
            return catatan, rekomendasi, False

        if category == RiskCategory.SEDANG:
            catatan = (
                "Risiko awal sedang. Terdapat kombinasi gejala, faktor risiko, atau pola akustik "
                "yang perlu dipantau. Disarankan berkonsultasi dengan tenaga kesehatan untuk evaluasi lanjut."
            )
            rekomendasi = [
                "Catat perkembangan gejala (durasi batuk, demam, keringat malam, atau perubahan berat badan).",
                "Jadwalkan kunjungan konsultasi ke Puskesmas atau klinik dokter umum terdekat.",
                "Gunakan masker saat batuk untuk mencegah penularan infeksi saluran pernapasan.",
                "Ulangi pre-screening dalam beberapa hari apabila gejala belum membaik.",
            ]
            if kontak_tbc:
                rekomendasi.append(
                    "Karena terdapat riwayat kontak erat TBC, sampaikan informasi ini kepada petugas medis."
                )
            return catatan, rekomendasi, False

        # TINGGI
        catatan = (
            "PERINGATAN: Skor risiko awal TINGGI terdeteksi. Segera kunjungi Puskesmas atau "
            "Rumah Sakit terdekat untuk pemeriksaan medis definitif (Tes Cepat Molekuler / TCM atau "
            "Sputum BTA) oleh dokter. Hasil ini bukan diagnosis pasti."
        )
        rekomendasi = [
            "Segera lakukan pemeriksaan lanjutan di Puskesmas, klinik paru, atau RS terdekat.",
            "Sampaikan hasil pre-screening dan riwayat gejala Anda kepada dokter atau tenaga kesehatan.",
            "Gunakan masker medis saat berada di ruang tertutup atau berinteraksi dengan keluarga.",
            "Buka jendela/ventilasi ruangan dan hindari merokok atau paparan asap.",
        ]
        if batuk_dahak:
            rekomendasi.append(
                "Siapkan riwayat lama batuk berdahak untuk memudahkan dokter menentukan pemeriksaan dahak (BTA/TCM)."
            )
        return catatan, rekomendasi, True

    def calculate(
        self,
        audio_probability: float,
        batuk_dahak: bool,
        demam: bool,
        keringat_malam: bool,
        bb_turun: bool,
        kontak_tbc: bool,
        merokok: bool,
        riwayat_tbc: bool,
        faktor_lingkungan: Optional[str] = None,
    ) -> RiskScoringResult:
        p_audio = max(0.0, min(1.0, float(audio_probability)))
        symptom_score = self.compute_symptom_score(
            batuk_dahak, demam, keringat_malam, bb_turun
        )
        risk_factor_score = self.compute_risk_factor_score(
            kontak_tbc, merokok, riwayat_tbc, faktor_lingkungan
        )

        final_raw = (
            self.w_audio * p_audio
            + self.w_symptom * (symptom_score / 100.0)
            + self.w_risk * (risk_factor_score / 100.0)
        ) * 100.0
        final_risk_score = round(max(0.0, min(100.0, final_raw)), 2)

        kategori = self.categorize(final_risk_score)
        catatan, rekomendasi, rujukan_faskes = self.build_guidance(
            kategori, batuk_dahak, kontak_tbc
        )

        return RiskScoringResult(
            audio_probability=round(p_audio, 4),
            symptom_score=symptom_score,
            risk_factor_score=risk_factor_score,
            final_risk_score=final_risk_score,
            kategori_risiko=kategori,
            catatan_medis=catatan,
            rekomendasi=rekomendasi,
            rujukan_faskes=rujukan_faskes,
        )


risk_scorer = RiskScoringService()
