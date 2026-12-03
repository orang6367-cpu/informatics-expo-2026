# Panduan setup bertahap — Windows 11 + VS Code

## A. Jangan merusak proyek lama

Ekstrak ZIP ini ke `C:\dev\dapp-tiket-expo\expo-web`. Struktur yang benar:

```
dapp-tiket-expo/
  blockchain/               # proyek Hardhat lama, jangan hapus
  frontend/                 # proyek frontend lama, jangan hapus
  expo-web/                 # proyek website baru dari paket ini
```

Buka VS Code → **File → Open Folder → expo-web**. Buka terminal:

```powershell
npm install
npm run dev
```

Jika port 5173 sudah dipakai frontend lama, Vite bisa berpindah ke 5174. Ikuti URL di terminal.

## B. Supabase: database nyata

1. Buat proyek di https://supabase.com/dashboard.
2. SQL Editor → jalankan isi `supabase/schema.sql`. Jalankan pada DB baru, jangan sembarang pada DB lama.
3. Dashboard → Connect / API keys → salin Project URL dan **publishable key** (boleh di frontend).
4. Salin `.env.example` menjadi `.env.local`, isi `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_CONTRACT_ADDRESS`.
5. Restart Vite setelah mengubah .env.local.
6. Buat akun Pengunjung dengan **Buat Akun**; jika konfirmasi email aktif, buka tautan email dulu.
7. Buka Table Editor → profiles. Profile otomatis dibuat saat user sign up (trigger).
8. Untuk akun Admin/Staff: daftarkan akun via Supabase Auth, lalu hanya admin database via SQL editor mengubah role. Contoh:

```sql
-- Ganti email di bawah dengan email uji yang benar.
update public.profiles set role='admin' where id=(select id from auth.users where email='admin-contoh@example.com');
update public.profiles set role='staff' where id=(select id from auth.users where email='petugas-contoh@example.com');
```

**Jangan** membuat tombol frontend untuk menaikkan role. Pengunjung tak boleh menulis role admin.

## C. ABI kontrak Sepolia

Buka terminal lain:

```powershell
cd C:\dev\dapp-tiket-expo\blockchain
npx hardhat build
node -e "const fs=require('fs');const a=require('./artifacts/contracts/TicketNFT.sol/TicketNFT.json');fs.writeFileSync('../expo-web/src/contracts/TicketNFT.abi.json',JSON.stringify(a.abi,null,2))"
```

Jika path artifact berbeda, cari output JSON dari kompilasi `TicketNFT.sol` dan copy **hanya field `abi`** ke `src/contracts/TicketNFT.abi.json`. Jangan menyalin keystore, private key atau secret. Smart contract sudah deploy: **jangan deploy ulang** kecuali memang perlu mengubah kontrak dan mencatat alamat baru.

Setelah ABI ada, restart Vite, sambungkan MetaMask Sepolia, lalu lihat `createEvent`, `mintTicket`, `setVerifier`, `getTicketStatus`, `validateAndUseTicket` dan parameter yang muncul. **Gunakan signature ABI aktual**, tidak menebak.

## D. Wallet terhubung vs wallet terkait akun

`Connect Wallet` memakai MetaMask dan Sepolia. Untuk mengaitkan wallet dengan akun Supabase secara aman:

```powershell
npx supabase login
npx supabase link --project-ref ID_PROYEK
npx supabase functions deploy link-wallet
```

Edge Function `link-wallet` membuat nonce kedaluwarsa dan memeriksa signature sebelum menyimpan `wallets.verified=true`. Supabase project URL dan JWT diverifikasi oleh function. Jika function belum deployed, sambungan MetaMask tetap bisa berjalan, tetapi daftar tiket akun melalui DB belum dapat dikaitkan ke alamat wallet secara aman.

## E. Admin/petugas benar-benar berwenang

- Role `admin` Supabase **bukan** izin `createEvent` atau `mintTicket`. Wallet admin harus memiliki hak kontrak.
- Role `staff` Supabase **bukan** izin `validateAndUseTicket`. Admin wallet kontrak harus lebih dahulu menjalankan `setVerifier()` terhadap wallet petugas.
- Pengujian tiket harus dilakukan di testnet dengan ETH testnet.

## F. Hubungkan media AI/IPFS

Buka `docs/AI_SETUP.md`, jalankan service lokal di port 8000 dan isi `VITE_AI_API_URL=http://127.0.0.1:8000`. Konfigurasi OpenAI/Pinata di file **server** `ai_backend/.env`, jangan di `.env.local` browser.

## G. Integrasi final

Urutan ideal: login DB → verifikasi wallet → admin menyetujui konten AI → IPFS memberi tokenURI → admin mint NFT → DB mencatat tx & token ID → pengunjung melihat tiket → petugas verifikasi owner dan used on-chain → petugas menandai used → kontrak menolak check-in kedua.

**Penting untuk penggunaan acara nyata:** gunakan alur challenge 90 detik pada halaman detail tiket dan halaman petugas. Uji dua perangkat, waktu kedaluwarsa, pemegang wallet salah dan transfer tiket sebelum digunakan. Jangan menjalankan check-in riil hanya dengan QR statis.
