TAHAP 6 - FIGMA ASLI KE REACT
INFORMATICS EXPO 2026 - KELOMPOK 6
===========================================

A. PENTING
File ini memakai SELURUH 30 PNG hasil ekspor Figma asli tim, tanpa mendesain ulang.
Layar dibuat sebagai latar resolusi 1440 x 1000 dengan area tombol React transparan
(clickable) di atasnya. Ini adalah prototipe fidelitas tinggi untuk pengecekan UI/UX.
Bukan komponen UI HTML yang sepenuhnya editable, dan belum siap dipakai produksi.

Data angka pada dashboard, teks tiket, dan QR di frame merupakan CONTOH dari Figma.
Login, daftar akun, tambah/edit acara, penerbitan, QR dan verifikasi belum tersambung
ke backend/transaksi asli; fitur tersebut tidak boleh dianggap sudah berhasil.
Tombol mint / tandai digunakan tidak mengirim transaksi. Untuk uji transaksi asli
pakai halaman integration-test.html yang sudah kalian buat pada Tahap 7.
MetaMask bisa meminta koneksi browser. Input ID Manual (tokenId numerik) dapat membaca
status NFT dari smart contract Sepolia; isi lain pada layar adalah contoh statis.

B. PEMASANGAN KE PROYEK VITE YANG SUDAH ADA
1. Ekstrak ZIP.
2. Salin 'figma-asli.html' ke C:\\dev\\dapp-tiket-expo\\frontend\\
3. Salin folder 'src\\figma-original' ke folder
   C:\\dev\\dapp-tiket-expo\\frontend\\src\\
4. Salin folder 'public\\figma-original' ke folder
   C:\\dev\\dapp-tiket-expo\\frontend\\public\\
5. Buka terminal VS Code:
   cd C:\\dev\\dapp-tiket-expo\\frontend
   npm install
   npm install ethers
   npm run dev
6. Buka http://localhost:5173/figma-asli.html

JANGAN hapus App.jsx, integration-test.html, src/integration, atau src/blockchain.

C. CARA MENJALANKAN ALUR
Klik tombol/side menu pada gambar Figma (overlay transparan).
Tekan keyboard: 1=login Pengunjung, 2=login Admin, 3=login Petugas,
D=lihat area klik berwarna untuk debugging.

Tautan langsung:
  http://localhost:5173/figma-asli.html?role=admin
  http://localhost:5173/figma-asli.html?role=petugas
  http://localhost:5173/figma-asli.html?role=pengunjung

Halaman ini memang tidak mengubah bentuk atau susunan visual hasil ekspor Figma.
Kekurangannya: teks dan komponen pada gambar tidak bisa diedit satu-satu, dan
penskalaan mobile mempertahankan rasio kanvas Figma. Pengembangan berikutnya
adalah mengimplementasikan komponen React native dari frame-frame asli.

D. SECURITY
Jangan memasukkan password asli pada layar login prototipe: tidak ada autentikasi.
Jangan menaruh PRIVATE KEY, seed phrase atau API key rahasia di frontend.
Alamat kontrak testnet publik ada di source untuk uji baca status tiket.
