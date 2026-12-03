# Website DApp Tiket NFT Informatics Expo 2026

**Website React + Vite** berdasarkan kode 30 frame Figma kelompok, proposal terpadu AI dan Blockchain, dan kontrak TicketNFT yang sudah di-deploy ke Ethereum Sepolia.

> **Status penting:** kode ini adalah implementasi dasar yang menyatukan frontend, skema database dan integrasi. **Belum siap untuk digunakan sebagai sistem tiket acara sesungguhnya** sampai penyetelan Supabase, pengisian ABI yang persis, pelatihan CNN, koneksi LLM/IPFS, pengujian keamanan wallet/QR dan pengujian integrasi dilakukan. **Jangan gunakan akun atau uang sungguhan.**

## Mulai cepat (Windows / VS Code)

Sebaiknya letakkan folder ZIP ini sebagai **folder baru** `C:\dev\dapp-tiket-expo\expo-web` sehingga `blockchain` dan `frontend` lama tidak tertimpa.

1. Buka folder `expo-web` dengan VS Code.
2. Buka terminal di sana, jalankan `npm install` lalu `npm run dev`.
3. Buka alamat lokal dari Vite (biasanya `http://localhost:5173/`).
4. Secara default halaman **mode pratinjau** menggunakan acara contoh Figma yang ditandai sebagai contoh. Tidak ada akun, tiket, atau transaksi palsu yang disimpan.
5. Buat Supabase project dan jalankan `supabase/schema.sql` di SQL Editor, ikuti `docs/SETUP_WINDOWS.md`.
6. Salin `.env.example` menjadi `.env.local`, isi URL dan **publishable key** Supabase, serta alamat kontrak.
7. Masukkan ABI kontrak asli Hardhat ke `src/contracts/TicketNFT.abi.json`. TANPA file ABI, panggilan kontrak dinonaktifkan.
8. Untuk wallet binding yang diverifikasi di server, deploy `supabase/functions/link-wallet`.
9. Untuk klasifikasi CNN, draf LLM dan upload ke IPFS, jalankan `ai_backend` di terminal terpisah setelah mengisi kredensial server dan melatih model. Lihat `docs/AI_SETUP.md`.

### File penting

- `src/App.jsx`: halaman pengunjung, admin, petugas, formulir, QR, dan navigasi
- `src/styles/app.css`: styling responsif navy, cream, aksen merah ala Figma
- `src/lib/chain.js`: MetaMask + pemanggilan kontrak berdasarkan ABI Hardhat
- `src/lib/supabase.js`: Supabase Auth dan database PostgreSQL
- `supabase/schema.sql`: tabel dan Row Level Security / RLS
- `supabase/functions/link-wallet`: bukti penguasaan wallet dengan tanda tangan
- `ai_backend`: CNN, SVM, LLM, IPFS, validasi akses admin
- `docs/FITUR_STATUS.md`: fitur yang berfungsi versus membutuhkan konfigurasi
- `reference/code-figma-original.zip`: berkas sumber pengguna disimpan sebagai referensi, tidak dijalankan langsung.

### Hal yang perlu dipahami

1. **Tampilan**: dikerjakan ulang sebagai elemen JSX/CSS yang dapat diedit, **bukan gambar Figma sebagai background**. Referensi ekspor Figma sebagian memiliki absolute positioning dan beberapa gambar SVG hilang; karena itu hasil ini tidak dijamin identik pixel-perfect.
2. **User/password**: disimpan oleh **Supabase Auth**, bukan di source code atau blockchain. Profil/role di database PostgreSQL.
3. **Admin/staff**: peran ditetapkan lewat SQL Dashboard oleh pengelola, bukan pilihan role pada form login. Selain role DB, transaksi admin/staff wajib diizinkan kontrak.
4. **On-chain**: kuota, owner, verifikasi, dan status tiket tetap dari smart contract. Database bukan pengganti state on-chain.
5. **AI**: prediksi bukan bukti kepemilikan tiket. Hasil AI harus diedit/disetujui admin sebelum metadata ke IPFS.
6. **QR**: QR ini berisi identifier (chain, contract, tokenId). **Sudah ada alur tantangan 90 detik + signature EIP-191** antara petugas dan pemegang wallet secara manual, tetapi masih perlu uji keamanan end-to-end, audit binding tampilan dan uji operasional sebelum dipakai nyata.
7. **IPFS**: Pinata perlu JWT di backend (server), bukan di React. API akun/paket Pinata harus diverifikasi.
8. **Metadata**: kontrak yang sudah di-deploy tidak dapat diubah begitu saja. Parameter fungsi di UI dibaca dari ABI, dan event logs digunakan untuk mencari tokenId. Jika signature/hasil berbeda dari proposal, gunakan ABI aktual sebagai kebenaran.
9. **Privasi**: jangan unggah foto identitas/personal, seed phrase, private key, atau kredensial asli. Gunakan materi visual berizin.

## Test awal

- `npm run build` untuk kompilasi React ketika dependensi tersedia.
- `npx hardhat test test/TicketNFT.ts` pada folder `blockchain` lama; perbaiki semua kegagalan (proposal menargetkan ≥12 tes bermakna & coverage >80%, bukan klaim sudah tercapai).
- Gunakan `docs/TEST_PLAN.md` untuk uji login, izin, wallet, mint, validasi, duplikasi tiket, AI, IPFS dan transaksi ditolak.

## Catatan pengujian paket

Sintaks JSX diperiksa menggunakan TypeScript parser, dan Python module dikompilasi secara sintaksis. `npm install` di lingkungan penyusunan tidak berhasil selesai sehingga **build Vite langsung belum terverifikasi**. Lakukan `npm install && npm run build` di laptop dan catat error jika muncul.
