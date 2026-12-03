# Pemetaan proposal → implementasi proyek

| Kebutuhan | Lokasi/fitur | Status jujur |
|---|---|---|
| Informasi acara publik + pencarian | Pengunjung / Info Acara | Berjalan dengan data Supabase setelah konfigurasi; mode pratinjau berlabel |
| Registrasi, login, profil | Supabase Auth + profiles | Berfungsi setelah database diatur, email konfirmasi sesuai konfigurasi |
| Hak admin/staff | RLS + SQL role | Ada skema; masih harus buat akun & tetapkan role lewat SQL |
| Hubungkan MetaMask Sepolia | Dompet Digital | Implementasi kode siap; perlu MetaMask browser & uji |
| Link wallet ke user | Edge Function + signature | Kode siap; deploy function sebelum dipakai |
| Admin membuat / mengedit draf acara | Form + tabel events | Implementasi tersambung Supabase jika role admin |
| Admin createEvent() on-chain | ContractForm + ABI dinamis | Memerlukan ABI aktual dan wallet admin; belum live-tested |
| Mint NFT to wallet | ContractForm + receipt parsing | Memerlukan ABI & wallet admin; sinkronisasi DB bila tokenId terbaca |
| Baca pemilik/status tiket | ownerOf / getTicketStatus | Memerlukan ABI yang benar; jika `used` tidak dapat diparsing, sistem menolak klaim valid |
| Tiket Saya + QR | Supabase tickets + QR code token ID | QR identifier bekerja; **belum bukti identitas pemegang** |
| Scan kamera / input manual | BarcodeDetector + input ID | BarcodeDetector tergantung browser; fallback manual |
| Petugas validateAndUseTicket() | Check-in on-chain | Perlu verifier wallet, ABI, dan status valid; belum uji live |
| Cegah check-in ulang | smart contract | Sumber otoritas kontrak; frontend tidak mengklaim berhasil jika read gagal |
| Statistik dan riwayat | tabel DB | Data aktual jika DB dikonfigurasi; bukan hitungan lengkap event on-chain |
| Klasifikasi CNN 3 kelas | ai_backend /api/classify | Endpoint nyata tetapi **503** sebelum model dilatih dari dataset |
| Pembanding SVM | train_models.py | Script training/evaluasi, belum ada data / metrik hasil |
| Draf deskripsi LLM | ai_backend /api/draft | Memerlukan OPENAI_API_KEY & LLM_MODEL; tidak aktif tanpa kunci |
| Persetujuan admin + IPFS | ai_backend /api/publish | Memerlukan JWT admin & Pinata JWT; belum uji live |
| Test ≥12 dan coverage >80% | proyek Hardhat lama | Target proposal, **belum diverifikasi di paket ini** |
| Gerbang: bukti pemegang wallet | challenge-response signature 90 detik | Alur kode tersedia; tukar challenge/signature manual antar perangkat, belum diuji langsung dengan MetaMask dan transaksi |

Bagian yang memerlukan layanan, model, ABI, atau otorisasi **tidak diisi angka/prediksi/tiket fiktif**. UI pratinjau tidak dianggap bukti integrasi berhasil.
