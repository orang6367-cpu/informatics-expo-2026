
from pathlib import Path
import csv

root = Path(__file__).resolve().parent / "data"

categories = [
    "Fotografi",
    "Ilustrasi",
    "Tipografi"
]

records = []

for category in categories:
    folder = root / category
    folder.mkdir(parents=True, exist_ok=True)

    for image in sorted(folder.rglob("*")):
        if not image.is_file():
            continue

        if image.suffix.lower() not in [
            ".jpg", ".jpeg", ".png", ".webp"
        ]:
            continue

        relative_path = image.relative_to(root).as_posix()

        source_group = image.stem.split("__")[0]

        records.append({
            "path": relative_path,
            "label": category,
            "group": f"{category}_{source_group}"
        })

output = root / "manifest.csv"

with output.open(
    "w", newline="", encoding="utf-8"
) as file:
    writer = csv.DictWriter(
        file,
        fieldnames=["path", "label", "group"]
    )
    writer.writeheader()
    writer.writerows(records)

print("Manifest berhasil dibuat:", output)

for category in categories:
    total = sum(
        r["label"] == category
        for r in records
    )
    print(f"{category}: {total} gambar")

print("Total dataset:", len(records))

if not records:
    print("PERHATIAN: Dataset masih kosong.")
    print("Masukkan gambar sebelum training AI.")
