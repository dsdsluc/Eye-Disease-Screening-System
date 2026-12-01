# Fundas -- end-to-end model evaluation

Generated 2026-12-01 17:17 against `http://127.0.0.1:8000` (full HTTP pipeline incl. CLIP modality gate).
Script: `scripts/evaluate_models.py`. Per-image results: `per_image.csv`.

| Model | Dataset | n | Main result | Reliability |
|---|---|---|---|---|
| DR (grade 0-4) | test_images (APTOS), 4 per grade | 20 | QWK 0.952, exact 80.0%, ±1 grade 100.0% | indicative only (n=20) |
| Glaucoma | EyePACS-AIROGS-light-v2 test split (held out) | 770 | AUC 0.849, sens 85.2%, spec 68.8%, F1 0.788 | solid (held-out, n=770) |
| AMD -- false positives | same AIROGS photos (no AMD labels) | 770 | flagged AMD on 69.1% (95% CI 65.7%-72.3%) | expected true rate: a few % |
| AMD | amd_test (9 of 10 likely ODIR-sourced) | 10 | sens 100.0%, spec 100.0% | too small / possible leakage |
| Multidisease | AIROGS photos | 770 | glaucoma-prob AUC 0.840; top label: normal 399, glaucoma 150, diabetes 142, other 36 | supplementary |
| Cataract | cataract_test (same Kaggle source as training) | 10 | acc 100.0% | in-distribution only |
| Cataract -- false positives | 4 healthy adults, 16 photos (full face / upper face / eyes crops) | 22 eyes | flagged cataract on 86.4% (95% CI 66.7%-95.3%) | all subjects healthy |

## Notes
- DR confusion matrix (rows = true grade 0-4, cols = predicted): `[[4, 0, 0, 0, 0], [0, 3, 1, 0, 0], [0, 0, 4, 0, 0], [0, 0, 1, 1, 2], [0, 0, 0, 0, 4]]`.
- Glaucoma confusion: TP 328, FP 120, TN 265, FN 57 at the deployed threshold.
- AMD flagged rate: 54.8% on non-glaucoma photos, 83.4% on glaucoma photos; 55.1% of all photos get P(AMD) > 0.9 (median P = 0.952).
- Photos refused by the modality gate / errors on AIROGS: none; on face samples: 4.
- Small sets (n <= 20) are indicative only; confidence intervals are 95% Wilson intervals.
