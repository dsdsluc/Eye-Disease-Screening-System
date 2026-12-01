import pytest

from conftest import AUTH, image

FUNDUS_ENDPOINTS = ["/predict", "/multidisease-screen", "/glaucoma-screen", "/amd-screen"]


@pytest.mark.parametrize("path, keys", [
    ("/predict", {"grade", "score", "backbone_scores", "per_fold_scores", "quality"}),
    ("/multidisease-screen", {"top_label", "top3", "probs", "is_experimental", "quality"}),
    ("/glaucoma-screen", {"label", "prob_glaucoma", "optic_disc_center", "is_experimental", "quality"}),
    ("/amd-screen", {"label", "prob_amd", "is_experimental", "quality"}),
    ("/explain", {"heatmap_png"}),
    ("/quality-check", {"label", "level", "probs", "gate_mode", "blocked"}),
])
def test_fundus_endpoints_return_contract(client, path, keys):
    r = client.post(path, files=image(), headers=AUTH)
    assert r.status_code == 200, r.text
    assert keys <= r.json().keys()


@pytest.mark.parametrize("path", FUNDUS_ENDPOINTS)
def test_quality_is_attached_by_default(client, fakes, path):
    r = client.post(path, files=image(), headers=AUTH)
    assert r.json()["quality"]["level"] == "good"
    assert len(fakes["quality"].calls) == 1


@pytest.mark.parametrize("path", FUNDUS_ENDPOINTS)
def test_skip_quality_skips_quickqual_but_not_modality_gate(client, fakes, path):
    r = client.post(f"{path}?skip_quality=true", files=image(), headers=AUTH)
    assert r.status_code == 200
    assert r.json()["quality"] is None
    assert fakes["quality"].calls == []
    assert len(fakes["modality_gate"].calls) == 1


def test_poor_quality_warns_but_does_not_block(client, fakes):
    fakes["quality"].level = "reject"
    r = client.post("/predict", files=image(), headers=AUTH)
    assert r.status_code == 200
    assert r.json()["quality"]["level"] == "reject"


def test_explain_never_runs_quality(client, fakes):
    client.post("/explain", files=image(), headers=AUTH)
    assert fakes["quality"].calls == []


@pytest.mark.parametrize("path", FUNDUS_ENDPOINTS + ["/explain", "/quality-check"])
def test_non_fundus_photo_is_rejected_before_the_model(client, fakes, path):
    fakes["modality_gate"].verdict = "external_eye"
    r = client.post(path, files=image(), headers=AUTH)
    assert r.status_code == 422
    assert "đáy mắt" in r.json()["detail"]
    assert all(not f.calls for name, f in fakes.items() if name != "modality_gate")


@pytest.mark.parametrize("path", ["/cataract-screen", "/cataract-crop-preview"])
def test_cataract_rejects_fundus_photo(client, fakes, path):
    fakes["modality_gate"].verdict = "fundus"
    r = client.post(path, files=image(), headers=AUTH)
    assert r.status_code == 422
    assert "mắt ngoài" in r.json()["detail"]
    assert fakes["cataract"].calls == []


def test_cataract_gate_asks_for_external_eye_and_skips_quality(client, fakes):
    client.post("/cataract-screen", files=image(), headers=AUTH)
    assert fakes["modality_gate"].calls[0][2] == "external_eye"
    assert fakes["quality"].calls == []


def test_cataract_crop_preview_returns_both_eyes(client):
    r = client.post("/cataract-crop-preview", files=image(), headers=AUTH)
    assert r.status_code == 200
    assert [c["side"] for c in r.json()["crops"]] == ["image_left", "image_right"]


@pytest.mark.parametrize("query, expected_call", [
    ("", ("predict", "both")),
    ("?side=image_right", ("predict", "image_right")),
    ("?side=whole", ("predict", "both")),
    ("?already_cropped=true&side=image_left&eye_crop_applied=false",
     ("predict_precropped", False, "image_left")),
    ("?already_cropped=true&side=both", ("predict_precropped", True, "whole")),
])
def test_cataract_screen_routes_side_options(client, fakes, query, expected_call):
    r = client.post(f"/cataract-screen{query}", files=image(), headers=AUTH)
    assert r.status_code == 200, r.text
    method, _path, *args = fakes["cataract"].calls[0]
    assert (method, *args) == expected_call


def test_cataract_both_sides_returns_one_result_per_eye(client):
    r = client.post("/cataract-screen", files=image(), headers=AUTH)
    assert [e["side"] for e in r.json()["results"]] == ["image_left", "image_right"]


@pytest.mark.parametrize("name", ["scan.gif", "scan", "scan.JPG.exe"])
def test_unsupported_file_type_is_400(client, name):
    r = client.post("/predict", files=image(name=name), headers=AUTH)
    assert r.status_code == 400


def test_uppercase_extension_is_accepted(client):
    assert client.post("/predict", files=image(name="SCAN.PNG"), headers=AUTH).status_code == 200


def test_missing_file_is_422(client):
    assert client.post("/predict", headers=AUTH).status_code == 422


def test_temp_file_is_deleted_after_success_and_failure(client, fakes):
    client.post("/predict", files=image(), headers=AUTH)
    fakes["modality_gate"].verdict = "other"
    client.post("/amd-screen", files=image(), headers=AUTH)
    seen = [call[1] for call in fakes["modality_gate"].calls]
    assert len(seen) == 2
    assert not any(p.exists() for p in seen)


def test_engine_error_becomes_clean_400(client, fakes):
    fakes["dr"].error = ValueError("cv2.imread returned None")
    r = client.post("/predict", files=image(), headers=AUTH)
    assert r.status_code == 400
    assert "Không thể xử lý ảnh" in r.json()["detail"]
