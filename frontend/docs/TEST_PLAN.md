# Checklist pengujian sebelum demo final

## UI (manual)

- [ ] Semua peran membuka halaman tanpa blank/console error.
- [ ] Mobile 375px / laptop 1440px: sidebar, tabel, kartu tidak menumpuk.
- [ ] Cari acara, kategori, detail, navigasi dan tombol back bekerja.
- [ ] Tidak ada status palsu ditandai sukses.

## Auth, DB, Wallet

- [ ] Register, verifikasi email, login, logout, reset password.
- [ ] RLS mencegah visitor membaca tiket orang lain.
- [ ] Visitor tidak dapat menjadi admin dengan mengubah request JS.
- [ ] Admin dan petugas dari database bukan penetapan lewat dropdown publik.
- [ ] Wallet di Sepolia, salah chain, ganti wallet, tolak koneksi.
- [ ] Signature link-wallet salah/expired/telah digunakan ditolak.

## NFT/Blockchain

- [ ] ABI hasil Hardhat sesuai deployed bytecode/contract.
- [ ] createEvent dari wallet admin berhasil; non-admin ditolak.
- [ ] mintTicket berhasil; kuota habis ditolak.
- [ ] Token ID unik, owner sesuai wallet penerima.
- [ ] Konfirmasi receipt sebelum UI menyatakan berhasil.
- [ ] setVerifier admin, wallet belum didaftarkan ditolak.
- [ ] getTicketStatus & ownerOf sesuai kontrak.
- [ ] Check-in pertama berhasil, kedua ditolak.
- [ ] Token tidak ditemukan ditolak.
- [ ] Jaringan salah, user menolak transaksi, RPC timeout ditangani.
- [ ] Uji pembuktian wallet saat gate; screenshot QR saja tidak memberi akses.

## AI/IPFS

- [ ] Klasifikasi tiga kelas dataset uji independen; simpan precision/recall/macro F1/confusion matrix.
- [ ] SVM baseline menggunakan test split sama.
- [ ] File rusak/oversize/tanpa izin ditolak.
- [ ] Draf LLM tidak mengarang fakta; admin koreksi sebelum publikasi.
- [ ] Simulasikan OpenAI API gagal dan Pinata gagal.
- [ ] URI metadata `ipfs://CID` tersedia dan konsisten.
- [ ] Tidak ada API key/private key dalam frontend atau repository.
- [ ] Setidaknya enam skenario integrasi gabungan dijalankan dan dicatat bukti.

## Hasil

Catat status PASS/FAIL, waktu, screenshot, transaction hash, CID, versi model, serta akar masalah tiap kegagalan. **Jangan menulis hasil 8/8 atau 12/12 tanpa hasil terminal sebenarnya.**
