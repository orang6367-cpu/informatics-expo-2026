# Modul AI dan IPFS sesuai proposal

## Fitur dan batasannya

- Klasifikasi 3 kelas: **Fotografi, Ilustrasi, Tipografi**. Backend `ai_backend/main.py` membaca checkpoint **CNN ResNet18** dari `models/cnn.pt`. Jika belum ada checkpoint, API dengan benar membalas **503**, bukan prediksi palsu.
- `train_models.py` melatih CNN dan pembanding SVM pada **test split yang sama**, dengan grup sumber terpisah. Simpan metrik accuracy, precision, recall, macro-F1, confusion matrix dalam `models/metrics.json`. Hasil bergantung pada dataset asli, bukan data simulasi.
- Draf LLM menggunakan OpenAI Responses API pada backend (memerlukan API key dan nama model yang didukung akun). Draf berbasis fakta acara dan perlu diedit/disetujui admin.
- IPFS menggunakan kredensial server Pinata. Media dan JSON metadata ditulis dengan `pinFileToIPFS` dan `pinJSONToIPFS` (cek kompatibilitas API dan paket akun Anda). Metadata memuat kategori final, izin media, versi metadata, status tinjauan manusia dan bantuan AI.
- Model/dataset/log sementara tetap off-chain. `tokenURI` final dipakai saat mint, dan status NFT tetap dari kontrak.

## Mulai backend

```powershell
cd C:\dev\dapp-tiket-expo\expo-web\ai_backend
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# isi .env SECARA LOKAL, tidak diunggah ke Git
uvicorn main:app --reload --port 8000
```

Isi `.env` backend: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `LLM_MODEL`, `PINATA_JWT`, `ALLOW_ORIGIN`. **SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY, PINATA_JWT tidak boleh dimasukkan dalam kode React.**

## Dataset untuk pelatihan

Buat `ai_backend/data/manifest.csv`:

```csv
path,label,group
images/img001.jpg,Fotografi,sumber01
images/img002.jpg,Ilustrasi,sumber02
images/img003.jpg,Tipografi,sumber03
```

Tambah puluhan/lebih gambar berizin dengan label dan grup sumber. Karena proposal menargetkan minimal 30 test independen dan 10 per kelas, evaluasi baru layak setelah dataset memenuhi jumlah tersebut. Pastikan train/test terpisah menurut grup sumber.

```powershell
cd ai_backend
python train_models.py --manifest data/manifest.csv --epochs 3 --pretrained
```

`--pretrained` menggunakan bobot torchvision yang mungkin butuh unduhan. Kalau tidak memakai flag, CNN dilatih dari awal, dan performanya bisa lebih rendah. Perlu evaluasi sungguhan, jangan mengklaim CNN sudah mencapai target tertentu tanpa metrik.

Catatan: script awal hanya membandingkan CNN vs SVM; proposal memperbolehkan KNN/SVM sebagai pembanding, jadi SVM sudah mewakili satu pembanding. Masih perlu validasi independen, lisensi dataset, percobaan hyperparameter, laporan error analysis, dan uji layanan gagal sebelum presentasi.
