"""Train CNN ResNet18 and HOG+SVM using the same dataset split.

Pilot mode is ONLY for testing the pipeline. It splits images by class, not by
independent creator/source, and cannot establish real-world generalization.

Examples (from project root):
    python ai_backend/train_models.py --manifest ai_backend/data/manifest_GROUP_CANDIDATE_31.csv --mode pilot --epochs 3
    python ai_backend/train_models.py --manifest ai_backend/data/manifest_GROUP_CANDIDATE_31.csv --mode group --epochs 3

The second example intentionally fails if the source groups are insufficient.
Outputs are stored under ai_backend/models/experiments/ (pilot) or
ai_backend/models/grouped/ (group). Neither overwrites production cnn.pt.
"""

import argparse
import csv
import copy
import json
import time
from collections import Counter
from pathlib import Path

import joblib
import numpy as np
import torch
from PIL import Image
from skimage.color import rgb2gray
from skimage.feature import hog
from sklearn.metrics import (
    accuracy_score, confusion_matrix, precision_recall_fscore_support,
)
from sklearn.model_selection import GroupShuffleSplit, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
from torchvision import models, transforms

CATS = ["Fotografi", "Ilustrasi", "Tipografi"]
HERE = Path(__file__).resolve().parent
MODEL_ROOT = HERE / "models"
SEED = 42


def get_args():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", required=True, type=Path)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument(
        "--mode", choices=["pilot", "group"], required=True,
        help="pilot=class-stratified exploratory split; group=source-disjoint split",
    )
    parser.add_argument("--batch-size", type=int, default=4)
    return parser.parse_args()


def read_manifest(manifest):
    if not manifest.is_file():
        raise FileNotFoundError(f"Manifest tidak ditemukan: {manifest}")
    with manifest.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames or not {"path", "label", "group"}.issubset(reader.fieldnames):
            raise ValueError("Manifest wajib memiliki kolom: path,label,group")
        rows = list(reader)
    if not rows:
        raise ValueError("Manifest kosong")
    for row in rows:
        if row["label"] not in CATS:
            raise ValueError(f"Label tidak dikenal: {row['label']}")
        if not row["group"].strip():
            raise ValueError(f"Kelompok sumber kosong: {row['path']}")
        if not (manifest.parent / row["path"]).is_file():
            raise FileNotFoundError(f"Gambar tidak ditemukan: {manifest.parent / row['path']}")
    return rows


def class_counts(labels, idx):
    counts = Counter(labels[idx])
    return {cat: int(counts.get(cat, 0)) for cat in CATS}


def all_classes_present(labels, idx):
    return all(value > 0 for value in class_counts(labels, idx).values())


def make_splits(labels, groups, mode):
    indices = np.arange(len(labels))
    if mode == "pilot":
        trainval, test = train_test_split(
            indices, test_size=0.20, stratify=labels, random_state=SEED
        )
        train, val = train_test_split(
            trainval, test_size=0.25,
            stratify=labels[trainval], random_state=SEED,
        )
    else:
        # At least one independent group of each class per subset is necessary.
        for category in CATS:
            group_count = len(set(groups[labels == category]))
            if group_count < 3:
                raise ValueError(
                    f"Kategori {category} hanya memiliki {group_count} kelompok "
                    "sumber; minimal 3 kelompok independen diperlukan untuk "
                    "train/validation/test. Tambahkan sumber autentik, bukan "
                    "memecah kelompok secara acak."
                )
        # GroupShuffleSplit is not class-stratified: search for a valid class-covered
        # group-disjoint allocation, or fail rather than save misleading results.
        found = None
        for seed in range(SEED, SEED + 250):
            first = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=seed)
            trainval, test = next(first.split(indices, labels, groups))
            if not all_classes_present(labels, test):
                continue
            for seed2 in range(SEED, SEED + 50):
                second = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=seed2)
                a, b = next(second.split(trainval, labels[trainval], groups[trainval]))
                train, val = trainval[a], trainval[b]
                if all(all_classes_present(labels, subset) for subset in (train, val, test)):
                    found = (train, val, test)
                    break
            if found is not None:
                break
        if found is None:
            raise ValueError(
                "Tidak ditemukan pembagian berbasis sumber yang mencakup ketiga "
                "kategori di seluruh subset. Tambahkan kelompok data independen."
            )
        train, val, test = found

    if not all(all_classes_present(labels, idx) for idx in (train, val, test)):
        raise ValueError("Pembagian data tidak mencakup ketiga kelas di setiap subset")
    if len(set(train) & set(val)) or len(set(train) & set(test)) or len(set(val) & set(test)):
        raise RuntimeError("Ada gambar yang muncul di lebih dari satu subset")

    train_groups, val_groups, test_groups = (set(groups[idx]) for idx in (train, val, test))
    group_disjoint = not (
        train_groups & val_groups or train_groups & test_groups or val_groups & test_groups
    )
    if mode == "group" and not group_disjoint:
        raise RuntimeError("Group leakage pada mode group")
    return train, val, test, group_disjoint


class ImageDataset(torch.utils.data.Dataset):
    def __init__(self, rows, indices, base, labels, transform):
        self.rows = rows
        self.indices = list(indices)
        self.base = base
        self.labels = labels
        self.transform = transform

    def __len__(self):
        return len(self.indices)

    def __getitem__(self, offset):
        idx = self.indices[offset]
        with Image.open(self.base / self.rows[idx]["path"]) as im:
            img = self.transform(im.convert("RGB"))
        return img, int(self.labels[idx])


def predict(model, loader, device):
    model.eval()
    out = []
    with torch.inference_mode():
        for images, _ in loader:
            result = model(images.to(device))
            out.extend(result.argmax(1).cpu().tolist())
    return np.array(out, dtype=int)


def hog_vector(base, rows, idx):
    with Image.open(base / rows[idx]["path"]) as im:
        arr = np.asarray(im.convert("RGB").resize((128, 128)), dtype=np.uint8)
    return hog(
        rgb2gray(arr), orientations=9, pixels_per_cell=(8, 8),
        cells_per_block=(2, 2), feature_vector=True,
    )


def score(true, predicted):
    p, r, f1, _ = precision_recall_fscore_support(
        true, predicted, labels=[0, 1, 2], average="macro", zero_division=0,
    )
    return {
        "accuracy": float(accuracy_score(true, predicted)),
        "precision_macro": float(p),
        "recall_macro": float(r),
        "macro_f1": float(f1),
        "confusion_matrix": confusion_matrix(
            true, predicted, labels=[0, 1, 2]
        ).tolist(),
    }


def main():
    args = get_args()
    if args.epochs < 1 or args.batch_size < 1:
        raise ValueError("--epochs dan --batch-size harus minimal 1")

    rows = read_manifest(args.manifest.resolve())
    base = args.manifest.resolve().parent
    labels = np.array([CATS.index(row["label"]) for row in rows])
    labels_text = np.array([row["label"] for row in rows])
    groups = np.array([row["group"] for row in rows])
    train, val, test, group_disjoint = make_splits(labels_text, groups, args.mode)
    print("\n=== PEMBAGIAN DATA ===", flush=True)
    for name, indices in (("Train", train), ("Validation", val), ("Test", test)):
        print(f"{name}: {len(indices)} | {class_counts(labels_text, indices)}", flush=True)
    print("Kelompok sumber terpisah:", group_disjoint, flush=True)
    if args.mode == "pilot":
        print("PERINGATAN: HANYA EKSPERIMEN, BUKAN EVALUASI FINAL.", flush=True)

    torch.manual_seed(SEED)
    np.random.seed(SEED)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print("Device:", device, flush=True)

    # MUST agree with /api/classify in main.py, to prevent inference drift.
    transform = transforms.Compose([
        transforms.Resize((224, 224)), transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    def loader(indices, shuffle=False):
        dataset = ImageDataset(rows, indices, base, labels, transform)
        return torch.utils.data.DataLoader(
            dataset, batch_size=args.batch_size, shuffle=shuffle, num_workers=0,
        )
    train_loader = loader(train, shuffle=True)
    val_loader = loader(val)
    test_loader = loader(test)

    # Pretrained ResNet18; train the 3-class classifier head only.
    pretrained = models.ResNet18_Weights.DEFAULT
    model = models.resnet18(weights=pretrained)
    for parameter in model.parameters():
        parameter.requires_grad = False
    model.fc = torch.nn.Linear(model.fc.in_features, len(CATS))
    model = model.to(device)
    optimizer = torch.optim.Adam(model.fc.parameters(), lr=0.001)

    best_val = -1.0
    best_head = None
    for epoch in range(args.epochs):
        model.eval()  # Preserve the pretrained batch-normalization statistics.
        loss_sum = 0.0
        for images, y in train_loader:
            images, y = images.to(device), y.to(device)
            optimizer.zero_grad()
            logits = model(images)
            loss = torch.nn.functional.cross_entropy(logits, y)
            loss.backward()
            optimizer.step()
            loss_sum += float(loss.detach().item())
        val_pred = predict(model, val_loader, device)
        val_accuracy = float(accuracy_score(labels[val], val_pred))
        print(
            f"Epoch {epoch + 1}/{args.epochs}: "
            f"loss={loss_sum/max(1,len(train_loader)):.4f}, "
            f"validation={val_accuracy:.2%}", flush=True,
        )
        if val_accuracy > best_val:
            best_val = val_accuracy
            best_head = copy.deepcopy(model.fc.state_dict())

    model.fc.load_state_dict(best_head)
    cnn_pred = predict(model, test_loader, device)
    cnn_score = score(labels[test], cnn_pred)

    start = time.perf_counter()
    clf = make_pipeline(StandardScaler(), SVC(kernel="rbf"))
    clf.fit(np.stack([hog_vector(base, rows, i) for i in train]), labels[train])
    svm_training_seconds = time.perf_counter() - start
    start = time.perf_counter()
    svm_pred = clf.predict(np.stack([hog_vector(base, rows, i) for i in test]))
    svm_inference_seconds = time.perf_counter() - start
    svm_score = score(labels[test], svm_pred)

    folder = MODEL_ROOT / ("experiments" if args.mode == "pilot" else "grouped")
    folder.mkdir(parents=True, exist_ok=True)
    torch.save(model.cpu().state_dict(), folder / "cnn.pt")
    joblib.dump(clf, folder / "baseline_svm.joblib")
    metrics = {
        "evaluation_mode": args.mode,
        "experimental_only": args.mode == "pilot",
        "generalization_to_new_sources_validated": False,
        "group_disjoint": bool(group_disjoint),
        "classes": CATS,
        "seed": SEED,
        "manifest": str(args.manifest.resolve()),
        "train_size": len(train),
        "validation_size": len(val),
        "test_size": len(test),
        "class_counts": {
            "train": class_counts(labels_text, train),
            "validation": class_counts(labels_text, val),
            "test": class_counts(labels_text, test),
        },
        "split_files": {
            "train": [rows[i]["path"] for i in train],
            "validation": [rows[i]["path"] for i in val],
            "test": [rows[i]["path"] for i in test],
        },
        "cnn_pretrained": True,
        "cnn_best_validation_accuracy": best_val,
        "cnn": cnn_score,
        "svm": svm_score,
        "svm_training_seconds": svm_training_seconds,
        "svm_test_feature_extraction_and_inference_seconds": svm_inference_seconds,
        "warning": (
            "Pilot: possible source leakage, small test set, NOT a final research result."
            if args.mode == "pilot" else
            "Grouped split is exploratory until provenance and dataset adequacy are verified."
        ),
    }
    (folder / "metrics.json").write_text(
        json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print("\n=== HASIL EKSPERIMEN ===")
    print(json.dumps({"cnn": cnn_score, "svm": svm_score}, indent=2))
    print("Model dan laporan tersimpan di:", folder)
    print("Model produksi ai_backend/models/cnn.pt TIDAK diubah.")


if __name__ == "__main__":
    main()
