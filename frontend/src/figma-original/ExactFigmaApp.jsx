import { useCallback, useEffect, useMemo, useState } from 'react';
import './exact.css';

// Setiap PNG di bawah ini adalah ekspor asli dari Figma kelompok; tidak didesain ulang.
const screens = {
  'v-login': ['pengunjung', '01', 'Masuk Pengunjung'],
  'v-register': ['pengunjung', '02', 'Daftar Pengunjung'],
  'v-home': ['pengunjung', '03', 'Beranda Pengunjung'],
  'v-info': ['pengunjung', '04', 'Informasi Acara'],
  'v-wallet': ['pengunjung', '05', 'Hubungkan Dompet'],
  'v-wallet-ok': ['pengunjung', '06', 'Dompet Terhubung'],
  'v-tickets': ['pengunjung', '07', 'Tiket Saya'],
  'v-ticket': ['pengunjung', '08', 'Detail Tiket'],
  'v-profile': ['pengunjung', '09', 'Profil'],
  'a-login': ['admin', '01', 'Masuk Administrator'],
  'a-home': ['admin', '02', 'Dashboard Admin'],
  'a-events': ['admin', '03', 'Manajemen Informasi Acara'],
  'a-new': ['admin', '04', 'Tambah Acara'],
  'a-edit': ['admin', '05', 'Edit Acara'],
  'a-mint': ['admin', '06', 'Penerbitan Tiket NFT'],
  'a-mint-ok': ['admin', '07', 'Pratinjau Penerbitan Berhasil'],
  'a-verifiers': ['admin', '08', 'Wallet Petugas'],
  'a-stats': ['admin', '09', 'Statistik Tiket'],
  'a-history': ['admin', '10', 'Riwayat Penerbitan'],
  'a-settings': ['admin', '11', 'Pengaturan Admin'],
  'p-login': ['petugas', '12', 'Masuk Petugas'],
  'p-scan': ['petugas', '13', 'Pindai QR'],
  'p-manual': ['petugas', '14', 'Input ID Tiket'],
  'p-valid': ['petugas', '15', 'Tiket Belum Digunakan'],
  'p-confirm': ['petugas', '16', 'Konfirmasi Pemeriksaan'],
  'p-success': ['petugas', '17', 'Pratinjau Tiket Berhasil'],
  'p-missing': ['petugas', '18', 'Tiket Tidak Ditemukan'],
  'p-used': ['petugas', '19', 'Tiket Sudah Digunakan'],
  'p-history': ['petugas', '20', 'Riwayat Scan'],
  'p-settings': ['petugas', '21', 'Pengaturan Petugas'],
};

// Koordinat hotspot diukur pada kanvas Figma asli berukuran 1440 x 1000.
const area = (x, y, w, h, label, target, action) => ({ x, y, w, h, label, target, action });
const baseNav = {
  v: [
    [170, 'Beranda', 'v-home'], [225, 'Info Acara', 'v-info'],
    [280, 'Tiket Saya', 'v-tickets'], [335, 'Dompet Digital', 'v-wallet'],
    [390, 'Profil', 'v-profile'],
  ],
  a: [
    [165, 'Beranda', 'a-home'], [220, 'Informasi Acara', 'a-events'],
    [275, 'Penerbitan NFT', 'a-mint'], [330, 'Wallet Petugas', 'a-verifiers'],
    [385, 'Statistik & Riwayat', 'a-stats'], [440, 'Pengaturan', 'a-settings'],
  ],
  p: [
    [165, 'Beranda', 'p-scan'], [220, 'Verifikasi Tiket', 'p-scan'],
    [275, 'Riwayat Scan', 'p-history'], [330, 'Pengaturan', 'p-settings'],
  ],
};

const customAreas = {
  'v-login': [
    area(650, 502, 615, 62, 'Masuk ke Sistem', 'v-home', 'demo-login'),
    area(650, 616, 615, 53, 'Hubungkan MetaMask', null, 'wallet-login'),
    area(800, 680, 310, 42, 'Daftar Pengunjung', 'v-register'),
  ],
  'v-register': [
    area(650, 598, 615, 60, 'Buat Akun Pengunjung', 'v-login', 'demo-register'),
    area(840, 666, 235, 43, 'Masuk Pengunjung', 'v-login'),
  ],
  'v-home': [
    area(310, 738, 340, 47, 'Detail pameran', 'v-info'),
    area(690, 738, 330, 47, 'Detail workshop', 'v-info'),
    area(1050, 738, 347, 47, 'Detail kompetisi', 'v-info'),
    area(1140, 863, 265, 55, 'Masuk Pengunjung', 'v-login'),
    area(1220, 190, 200, 57, 'Cari acara', null, 'filter'),
    ...[[298, 'Semua'], [405, 'Pameran'], [525, 'Workshop'], [654, 'Talkshow'], [779, 'Kompetisi']].map(([x, label]) => area(x, 267, 113, 43, 'Filter '+label, null, 'filter')),
  ],
  'v-info': [area(1000, 785, 403, 57, 'Akses Tiket', 'v-tickets')],
  'v-wallet': [area(520, 505, 630, 67, 'Hubungkan MetaMask', null, 'wallet')],
  'v-wallet-ok': [
    area(660, 548, 270, 55, 'Lihat Tiket Saya', 'v-tickets'),
    area(945, 548, 235, 55, 'Putuskan Wallet', 'v-wallet', 'disconnect'),
  ],
  'v-tickets': [
    area(1160, 328, 210, 55, 'Lihat tiket pertama', 'v-ticket'),
    area(1160, 520, 210, 55, 'Lihat tiket kedua', 'v-ticket'),
    area(1160, 708, 210, 55, 'Lihat tiket ketiga', 'v-ticket'),
    area(1160, 175, 227, 56, 'Filter status', null, 'filter'),
  ],
  'v-ticket': [
    // Posisi tombol sesuai PNG Figma asli 1440×1000; jangan menutupi area QR.
    area(730, 716, 270, 48, 'Unduh tiket PDF', null, 'pdf-not-ready'),
    area(1016, 716, 280, 48, 'Salin ID tiket', null, 'copy-ticket'),
    area(1245, 542, 38, 39, 'Salin ID dari ikon', null, 'copy-ticket'),
  ],
  'v-profile': [
    area(306, 628, 520, 57, 'Simpan perubahan profil', null, 'demo-save'),
    area(1030, 355, 307, 56, 'Kelola wallet', 'v-wallet'),
  ],
  'a-login': [
    area(692, 330, 290, 70, 'Masuk sebagai Administrator', null, 'choose-admin'),
    area(991, 330, 295, 70, 'Masuk sebagai Petugas Verifikasi', 'p-login'),
    area(685, 739, 605, 79, 'Masuk Admin', 'a-home', 'demo-login'),
  ],
  'a-home': [
    area(1115, 392, 253, 51, 'Kelola acara', 'a-events'),
    area(1115, 443, 253, 53, 'Terbitkan NFT', 'a-mint'),
    area(1200, 841, 165, 49, 'Lihat semua riwayat', 'a-history'),
  ],
  'a-events': [
    area(1150, 90, 225, 54, 'Tambah acara', 'a-new'),
    area(1180, 339, 208, 65, 'Edit acara', 'a-edit'),
    area(1190, 188, 192, 53, 'Terapkan filter', null, 'filter'),
  ],
  'a-new': [
    area(1010, 630, 345, 62, 'Simpan sebagai Draft', null, 'demo-save'),
    area(1010, 696, 345, 61, 'Publikasikan Acara', 'a-events', 'demo-publish'),
  ],
  'a-edit': [
    area(1010, 630, 345, 62, 'Simpan sebagai Draft', null, 'demo-save'),
    area(1010, 696, 345, 61, 'Publikasikan Acara', 'a-events', 'demo-publish'),
  ],
  'a-mint': [
    area(318, 684, 310, 56, 'Pratinjau tiket', null, 'preview'),
    area(651, 682, 315, 56, 'Terbitkan NFT', null, 'mint-not-connected'),
  ],
  'a-mint-ok': [
    area(485, 592, 150, 55, 'Terbitkan tiket lain', 'a-mint'),
    area(650, 592, 178, 55, 'Daftar Tiket', 'a-history'),
    area(852, 592, 215, 55, 'Unduh Bukti', null, 'pdf-not-ready'),
  ],
  'a-verifiers': [area(1180, 92, 190, 53, 'Tambah petugas', null, 'verifier-not-connected')],
  'a-stats': [area(1150, 849, 227, 56, 'Riwayat lengkap', 'a-history')],
  'a-history': [area(1130, 709, 245, 58, 'Ekspor CSV', null, 'csv-not-ready')],
  'a-settings': [area(1040, 685, 310, 60, 'Keluar dari akun', 'a-login')],
  'p-login': [
    area(690, 332, 292, 67, 'Pilih Administrator', 'a-login'),
    area(994, 332, 292, 67, 'Pilih Petugas', null, 'choose-petugas'),
    area(684, 738, 605, 75, 'Masuk Petugas', 'p-scan', 'demo-login'),
  ],
  'p-scan': [
    area(575, 618, 365, 61, 'Aktifkan kamera', null, 'camera-not-connected'),
    area(1060, 496, 315, 62, 'Masukkan ID tiket', 'p-manual'),
  ],
  'p-manual': [area(723, 463, 498, 64, 'Periksa status tiket', null, 'check-ticket')],
  'p-valid': [area(1092, 373, 290, 60, 'Lanjutkan pemeriksaan', 'p-confirm')],
  'p-confirm': [
    area(1082, 377, 303, 60, 'Ya, tandai digunakan', null, 'usage-not-connected'),
    area(1082, 441, 303, 50, 'Kembali', 'p-valid'),
  ],
  'p-success': [
    area(1090, 377, 290, 60, 'Pindai tiket berikutnya', 'p-scan'),
    area(1090, 442, 290, 54, 'Lihat riwayat scan', 'p-history'),
  ],
  'p-missing': [
    area(1080, 375, 305, 59, 'Coba periksa lagi', 'p-manual'),
    area(1080, 443, 305, 53, 'Input manual', 'p-manual'),
  ],
  'p-used': [
    area(1080, 376, 302, 57, 'Tolak dan blokir tiket', 'p-scan'),
    area(1080, 440, 302, 52, 'Hubungi koordinator', null, 'demo-contact'),
  ],
  'p-history': [area(1180, 789, 205, 50, 'Kembali ke Pemindaian', 'p-scan')],
  'p-settings': [area(1060, 671, 286, 58, 'Keluar dari Akun', 'p-login')],
};

const fields = {
  'v-login': [
    { id: 'email', x: 650, y: 337, w: 615, h: 44, type: 'email', label: 'Alamat email' },
    { id: 'password', x: 650, y: 419, w: 615, h: 44, type: 'password', label: 'Kata sandi' },
  ],
  'v-register': [
    { id: 'name', x: 650, y: 257, w: 615, h: 45, label: 'Nama lengkap' },
    { id: 'email', x: 650, y: 337, w: 615, h: 46, type: 'email', label: 'Alamat email' },
    { id: 'password', x: 650, y: 416, w: 615, h: 45, type: 'password', label: 'Kata sandi' },
    { id: 'passwordConfirm', x: 650, y: 493, w: 615, h: 46, type: 'password', label: 'Konfirmasi password' },
  ],
  'a-login': [
    { id: 'loginUser', x: 684, y: 497, w: 605, h: 59, label: 'Nama pengguna' },
    { id: 'loginPassword', x: 684, y: 620, w: 605, h: 59, type: 'password', label: 'Kata sandi' },
  ],
  'p-login': [
    { id: 'loginUser', x: 684, y: 497, w: 605, h: 59, label: 'Nama pengguna' },
    { id: 'loginPassword', x: 684, y: 620, w: 605, h: 59, type: 'password', label: 'Kata sandi' },
  ],
  'v-home': [{ id: 'search', x: 352, y: 194, w: 840, h: 46, label: 'Cari acara' }],
  'a-events': [{ id: 'search', x: 300, y: 175, w: 580, h: 42, label: 'Cari acara' }],
  'a-mint': [
    { id: 'visitor', x: 320, y: 338, w: 310, h: 41, label: 'Nama pengunjung' },
    { id: 'email', x: 655, y: 338, w: 308, h: 41, label: 'Email pengunjung' },
    { id: 'wallet', x: 320, y: 493, w: 645, h: 42, label: 'Alamat wallet penerima' },
  ],
  'p-manual': [{ id: 'ticketId', x: 718, y: 390, w: 505, h: 51, label: 'Token ID tiket (angka)' }],
};

const pct = (n, dim) => `${(n / dim) * 100}%`;
const initialScreen = () => {
  const params = new URLSearchParams(window.location.search);
  const screen = params.get('screen');
  if (screen && screens[screen]) return screen;
  const role = params.get('role');
  return role === 'admin' ? 'a-login' : role === 'petugas' ? 'p-login' : 'v-login';
};

export default function ExactFigmaApp() {
  const [screen, setScreen] = useState(initialScreen);
  const [wallet, setWallet] = useState('');
  const [chainOk, setChainOk] = useState(false);
  const [notice, setNotice] = useState('');
  const [values, setValues] = useState({});
  const [isChecking, setIsChecking] = useState(false);

  const navigate = useCallback((next) => {
    if (!screens[next]) return;
    setScreen(next);
    const url = new URL(window.location.href);
    url.searchParams.set('screen', next);
    window.history.replaceState({}, '', url);
  }, []);

  const notify = useCallback((msg) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'Escape') setNotice('');
      if (e.key === '1') navigate('v-login');
      if (e.key === '2') navigate('a-login');
      if (e.key === '3') navigate('p-login');
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  useEffect(() => {
    const eth = window.ethereum;
    if (!eth?.request) return;
    eth.request({ method: 'eth_accounts' }).then((accounts) => setWallet(accounts?.[0] || '')).catch(() => {});
    eth.request({ method: 'eth_chainId' }).then((c) => setChainOk(c === '0xaa36a7')).catch(() => {});
    const accountChanged = (accounts) => setWallet(accounts?.[0] || '');
    const chainChanged = (c) => setChainOk(c === '0xaa36a7');
    eth.on?.('accountsChanged', accountChanged);
    eth.on?.('chainChanged', chainChanged);
    return () => {
      eth.removeListener?.('accountsChanged', accountChanged);
      eth.removeListener?.('chainChanged', chainChanged);
    };
  }, []);

  async function connectWallet(fromLogin = false) {
    if (!window.ethereum?.request) {
      notify('MetaMask belum terpasang. Buka browser yang memiliki ekstensi MetaMask.');
      return;
    }
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      const chainId = await window.ethereum.request({ method: 'eth_chainId' });
      const account = accounts?.[0] || '';
      setWallet(account);
      setChainOk(chainId === '0xaa36a7');
      if (chainId !== '0xaa36a7') {
        notify('Wallet terhubung, tetapi jaringan bukan Sepolia. Pilih Ethereum Sepolia (11155111) di MetaMask.');
        return;
      }
      navigate('v-wallet-ok');
      notify(`MetaMask terhubung: ${account.slice(0, 6)}…${account.slice(-4)}`);
    } catch (e) {
      notify(`Koneksi dibatalkan/gagal: ${e.shortMessage || e.message || 'Tidak diketahui'}`);
    }
  }

  async function checkTicket() {
    const text = String(values.ticketId || '').trim();
    if (!/^\d+$/.test(text)) {
      notify('Gunakan tokenId numerik dari smart contract (contoh: 1). ID contoh pada gambar Figma bukan ID on-chain.');
      return;
    }
    if (!window.ethereum?.request) {
      notify('Hubungkan MetaMask Sepolia untuk memeriksa status tiket di blockchain.');
      return;
    }
    setIsChecking(true);
    try {
      const { BrowserProvider, Contract } = await import('ethers');
      const provider = new BrowserProvider(window.ethereum);
      const net = await provider.getNetwork();
      if (net.chainId !== 11155111n) throw Error('Jaringan harus Sepolia');
      const contract = new Contract(
        '0xbD5e16d7Fe103a624d6426FA42F44BaaF5553227',
        ['function getTicketStatus(uint256 tokenId) view returns (address ticketOwner, bool isUsed, uint256 eventId)'],
        provider
      );
      const [, used] = await contract.getTicketStatus(BigInt(text));
      navigate(used ? 'p-used' : 'p-valid');
      notify('Status tiket dibaca dari blockchain Sepolia. Rincian teks/QR pada gambar masih data contoh Figma.');
    } catch (e) {
      const msg = String(e.shortMessage || e.reason || e.message || '');
      if (/nonexistent|invalid token|ERC721Nonexistent|revert/i.test(msg)) {
        navigate('p-missing');
        notify('Token ID tidak ditemukan di kontrak. Rincian layar merupakan contoh Figma.');
      } else {
        notify(`Gagal memeriksa kontrak: ${msg.slice(0, 170)}`);
      }
    } finally { setIsChecking(false); }
  }

  function act(hotspot) {
    setNotice('');
    switch (hotspot.action) {
      case 'wallet':
      case 'wallet-login': return connectWallet(hotspot.action === 'wallet-login');
      case 'disconnect':
        setWallet('');
        notify('UI kembali ke layar wallet. Untuk mencabut izin situs, gunakan pengaturan Connected Sites MetaMask.');
        break;
      case 'check-ticket': return checkTicket();
      case 'demo-login':
        notify('Mode pratinjau: halaman dibuka tanpa autentikasi. Login asli belum diimplementasikan.');
        break;
      case 'demo-register':
        notify('Mode pratinjau: pendaftaran belum tersambung ke backend/email.');
        break;
      case 'demo-publish':
      case 'demo-save':
      case 'preview':
      case 'filter':
        notify('Ini prototipe Figma: tampilan masih berisi data contoh dan belum tersambung ke backend.');
        break;
      case 'mint-not-connected':
        notify('Mint NFT belum aktif pada halaman desain. Gunakan integration-test.html untuk uji transaksi asli (Tahap 7).');
        return;
      case 'usage-not-connected':
        notify('Tandai tiket tidak dilakukan di prototipe. Gunakan integration-test.html sebagai petugas yang diizinkan.');
        return;
      case 'verifier-not-connected':
        notify('Pengaturan petugas belum terhubung di Tahap 6. Gunakan halaman integrasi Tahap 7.');
        return;
      case 'camera-not-connected':
        notify('Layar pemindaian mengikuti Figma, tetapi akses kamera/QR belum diimplementasikan. Silakan gunakan Input ID Manual.');
        return;
      case 'copy-ticket':
        navigator.clipboard?.writeText('INFEX2026-00012345').then(() => notify('ID contoh Figma disalin, bukan ID NFT asli.')).catch(() => notify('Gagal menyalin.'));
        return;
      case 'pdf-not-ready':
      case 'csv-not-ready':
        notify('Ekspor belum diimplementasikan. Tampilan mengikuti desain Figma.');
        return;
      case 'demo-contact':
        notify('Kontak koordinator belum dikonfigurasi.');
        return;
      default: break;
    }
    if (hotspot.target) navigate(hotspot.target);
  }

  const item = screens[screen];
  const rolePrefix = screen[0];
  const isLogin = screen.endsWith('-login') || screen === 'v-register';
  const hotspots = useMemo(() => {
    const common = isLogin ? [] : baseNav[rolePrefix].map(([y, label, target]) =>
      area(12, y, rolePrefix === 'v' ? 238 : 235, 49, label, target)
    ).concat(area(1205, 0, 230, 86, 'Profil / menu akun', rolePrefix === 'v' ? 'v-profile' : (rolePrefix === 'a' ? 'a-settings' : 'p-settings')));
    return [...common, ...(customAreas[screen] || [])];
  }, [screen, isLogin, rolePrefix]);

  return (
    <main className="figma-site" aria-label="Prototipe Figma asli Informatics Expo 2026">
      <div className="figma-stage" role="region" aria-label={item[2]}>
        <img className="figma-art" src={`/figma-original/${item[0]}/${item[1]}.png`} alt={`Frame asli Figma: ${item[2]}`} draggable="false" />
        {hotspots.map((h, i) => (
          <button
            key={`${screen}-${i}`}
            type="button"
            className="figma-hotspot"
            style={{ left: pct(h.x, 1440), top: pct(h.y, 1000), width: pct(h.w, 1440), height: pct(h.h, 1000) }}
            aria-label={h.label}
            onClick={() => act(h)}
          />
        ))}
        {(fields[screen] || []).map((f) => (
          <input
            key={`${screen}-${f.id}`}
            className={`figma-input${values[f.id] ? ' filled' : ''}`}
            style={{ left: pct(f.x, 1440), top: pct(f.y, 1000), width: pct(f.w, 1440), height: pct(f.h, 1000) }}
            aria-label={f.label}
            type={f.type || 'text'}
            autoComplete="off"
            value={values[f.id] || ''}
            onChange={(e) => setValues((v) => ({ ...v, [f.id]: e.target.value }))}
            spellCheck="false"
          />
        ))}
        {notice && (
          <div className="figma-toast" role="status">
            <span>{notice}</span>
            <button type="button" aria-label="Tutup pemberitahuan" onClick={() => setNotice('')}>×</button>
          </div>
        )}
        {isChecking && <div className="figma-loading" role="status">Memeriksa tiket di Sepolia…</div>}
      </div>
      <p className="figma-caption">Pratinjau interaktif dari 30 frame Figma asli kelompokmu. Angka, QR, nama, dan contoh tiket pada desain adalah data contoh, bukan transaksi blockchain nyata. Tekan <kbd>1</kbd> Pengunjung, <kbd>2</kbd> Admin, atau <kbd>3</kbd> Petugas untuk berpindah tampilan.</p>
    </main>
  );
}
