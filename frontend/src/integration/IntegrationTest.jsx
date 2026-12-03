import { useEffect, useState } from "react";
import { isAddress } from "ethers";
import {
  connectTicketContract,
  explainError,
  switchToSepolia,
  TICKET_CONTRACT_ADDRESS,
} from "../blockchain/ticketContract.js";

const etherscan = "https://sepolia.etherscan.io";
const initialEvent = {
  name: "Informatics Expo 2026",
  location: "POLNES Samarinda",
  date: "2026-11-24T08:30",
  quota: "10",
};

export default function IntegrationTest() {
  const [account, setAccount] = useState("");
  const [adminAddress, setAdminAddress] = useState("");
  const [verifierRole, setVerifierRoleState] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("Hubungkan MetaMask untuk menguji kontrak yang sudah di-deploy.");
  const [result, setResult] = useState("");
  const [txHash, setTxHash] = useState("");
  const [eventData, setEventData] = useState(initialEvent);
  const [eventId, setEventId] = useState("1");
  const [recipient, setRecipient] = useState("");
  const [metadataURI, setMetadataURI] = useState("");
  const [tokenId, setTokenId] = useState("1");
  const [verifierAddress, setVerifierAddress] = useState("");

  const isAdmin = Boolean(account && adminAddress && account.toLowerCase() === adminAddress.toLowerCase());

  useEffect(() => {
    if (!window.ethereum?.on) return;
    function resetWallet() {
      setAccount("");
      setAdminAddress("");
     setVerifierRoleState(false);
      setNotice("Wallet atau jaringan berubah. Hubungkan MetaMask kembali.");
    }
    window.ethereum.on("accountsChanged", resetWallet);
    window.ethereum.on("chainChanged", resetWallet);
    return () => {
      window.ethereum.removeListener?.("accountsChanged", resetWallet);
      window.ethereum.removeListener?.("chainChanged", resetWallet);
    };
  }, []);

  async function updateRoles(context) {
    const [ownerAddress, verifier] = await Promise.all([
      context.contract.owner(),
      context.contract.verifiers(context.account),
    ]);
    setAccount(context.account);
    setAdminAddress(ownerAddress);
    setVerifierRoleState(verifier);
  }

  async function connect() {
    setBusy(true);
    setNotice("Menghubungkan MetaMask...");
    try {
      const context = await connectTicketContract();
      await updateRoles(context);
      setNotice("Wallet terhubung. Fungsi dapat diuji dengan akun sesuai hak aksesnya.");
    } catch (error) {
      setNotice(explainError(error));
    } finally {
      setBusy(false);
    }
  }

  async function read(label, callback) {
    setBusy(true);
    setResult("");
    setNotice(`${label} sedang diproses...`);
    try {
      const context = await connectTicketContract();
      await updateRoles(context);
      const output = await callback(context.contract);
      setResult(output);
      setNotice(`${label} berhasil dibaca dari Sepolia.`);
    } catch (error) {
      setNotice(`${label} gagal: ${explainError(error)}`);
    } finally {
      setBusy(false);
    }
  }

  async function write(label, callback) {
    setBusy(true);
    setResult("");
    setTxHash("");
    setNotice(`Konfirmasikan transaksi ${label} di MetaMask...`);
    try {
      const context = await connectTicketContract();
      await updateRoles(context);
      const tx = await callback(context.contract);
      setTxHash(tx.hash);
      setNotice("Transaksi dikirim. Menunggu satu konfirmasi jaringan...");
      const receipt = await tx.wait(1);
      if (!receipt || receipt.status !== 1) {
        throw new Error("Transaksi tidak berhasil dikonfirmasi.");
      }
      setNotice(`${label} berhasil di Sepolia. Periksa transaction hash di Etherscan.`);
      await updateRoles(context);
    } catch (error) {
      setNotice(`${label} gagal: ${explainError(error)}`);
    } finally {
      setBusy(false);
    }
  }

  function validPositiveId(id) {
    return /^\d+$/.test(id) && BigInt(id) > 0n;
  }

  async function createEvent() {
    if (!eventData.name.trim() || !eventData.date || !validPositiveId(eventData.quota)) {
      setNotice("Isi nama, tanggal acara, dan kuota positif.");
      return;
    }
    const timestamp = Math.floor(new Date(eventData.date).getTime() / 1000);
    if (!Number.isFinite(timestamp)) {
      setNotice("Format tanggal tidak valid.");
      return;
    }
    await write("Membuat acara", (c) => c.createEvent(
      eventData.name, eventData.location, BigInt(timestamp), BigInt(eventData.quota)
    ));
  }

  async function mintTicket() {
    if (!isAddress(recipient) || !validPositiveId(eventId) || !metadataURI.trim()) {
      setNotice("Isi alamat penerima, Event ID positif, dan URI metadata yang valid.");
      return;
    }
    await write("Mint tiket NFT", (c) => c.mintTicket(recipient, BigInt(eventId), metadataURI));
  }

  async function setVerifierRole(allowed) {
    if (!isAddress(verifierAddress)) {
      setNotice("Alamat petugas harus berupa alamat Ethereum yang valid.");
      return;
    }
    await write(allowed ? "Mendaftarkan petugas" : "Menonaktifkan petugas",
      (c) => c.setVerifier(verifierAddress, allowed));
  }

  async function getEventInfo() {
    if (!validPositiveId(eventId)) return setNotice("Event ID harus lebih dari nol.");
    await read("Informasi acara", async (c) => {
      const [name, location, date, max, minted] = await c.getEventInfo(BigInt(eventId));
      return `Nama: ${name}\nLokasi: ${location}\nWaktu: ${new Date(Number(date) * 1000).toLocaleString("id-ID")}\nKuota: ${max}\nSudah dicetak: ${minted}`;
    });
  }

  async function getTicketStatus() {
    if (!validPositiveId(tokenId)) return setNotice("Token ID harus lebih dari nol.");
    await read("Status tiket", async (c) => {
      const [owner, used, belongingEventId] = await c.getTicketStatus(BigInt(tokenId));
      const uri = await c.tokenURI(BigInt(tokenId));
      return `Token ID: ${tokenId}\nPemilik: ${owner}\nAcara ID: ${belongingEventId}\nSudah dipakai: ${used ? "YA" : "BELUM"}\nMetadata: ${uri}`;
    });
  }

  async function getCounters() {
    await read("Counter smart contract", async (c) => {
      const [nextEventId, nextTokenId] = await Promise.all([c.nextEventId(), c.nextTokenId()]);
      return `Event ID berikutnya: ${nextEventId}\nToken ID berikutnya: ${nextTokenId}\nMint kumulatif: ${nextTokenId - 1n}`;
    });
  }

  async function useTicket() {
    if (!validPositiveId(tokenId)) return setNotice("Token ID harus lebih dari nol.");
    const ok = window.confirm(
      `Tandai tiket #${tokenId} sebagai SUDAH DIGUNAKAN di Sepolia?\n\nHanya untuk uji terkendali: verifikasi pemegang wallet belum diterapkan pada halaman ini.`
    );
    if (!ok) return;
    await write("Memakai tiket", (c) => c.validateAndUseTicket(BigInt(tokenId)));
  }

  return (
    <div className="integration-shell">
      <header className="topbar">
        <div>
          <span className="eyebrow">INFORMATICS EXPO 2026 • POLNES</span>
          <h1>Uji Integrasi Smart Contract</h1>
          <p>Halaman sementara untuk Tahap 7. Desain utama milik teman tidak diubah.</p>
        </div>
        <a href={`${etherscan}/address/${TICKET_CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">Lihat kontrak ↗</a>
      </header>

      <section className="panel connect-panel">
        <div className="row spaced">
          <div>
            <strong>Jaringan Ethereum Sepolia</strong>
            <small>Chain ID 11155111 • Wallet menandatangani transaksi melalui MetaMask</small>
          </div>
          <div className="button-row">
            <button disabled={busy} onClick={connect}>Hubungkan / refresh wallet</button>
            <button className="outline" disabled={busy} onClick={async () => {
              try { await switchToSepolia(); setNotice("Jaringan sudah beralih. Klik hubungkan lagi."); }
              catch (e) { setNotice(explainError(e)); }
            }}>Pindah Sepolia</button>
          </div>
        </div>
        <div className="kv"><span>Wallet</span><code>{account || "Belum terhubung"}</code></div>
        <div className="kv"><span>Admin kontrak</span><code>{adminAddress || "Belum dibaca"}</code></div>
        <div className="kv"><span>Peran saat ini</span><b>{account ? (isAdmin ? "ADMIN" : verifierRole ? "PETUGAS" : "PENGUNJUNG") : "-"}</b></div>
      </section>

      <section className="panel message-panel" aria-live="polite">
        <strong>Status:</strong> {notice}
        {txHash && <div><a href={`${etherscan}/tx/${txHash}`} target="_blank" rel="noreferrer">Lihat transaksi: {txHash} ↗</a></div>}
        {result && <pre>{result}</pre>}
      </section>

      <div className="cards">
        <section className="panel">
          <h2>1. Baca data kontrak</h2>
          <p>Tidak mengubah blockchain, tetapi perlu jaringan Sepolia.</p>
          <label>Event ID<input value={eventId} onChange={e=>setEventId(e.target.value)} inputMode="numeric" placeholder="1" /></label>
          <div className="button-row">
            <button disabled={busy} onClick={getEventInfo}>Baca info acara</button>
            <button className="outline" disabled={busy} onClick={getCounters}>Baca jumlah tiket</button>
          </div>
          <label>Token ID<input value={tokenId} onChange={e=>setTokenId(e.target.value)} inputMode="numeric" placeholder="1" /></label>
          <button className="outline" disabled={busy} onClick={getTicketStatus}>Cek status NFT</button>
        </section>

        <section className="panel">
          <h2>2. Buat acara (admin)</h2>
          <p>Memanggil <code>createEvent()</code> • transaksi testnet memerlukan gas.</p>
          <label>Nama acara<input value={eventData.name} onChange={e=>setEventData({...eventData,name:e.target.value})}/></label>
          <label>Lokasi<input value={eventData.location} onChange={e=>setEventData({...eventData,location:e.target.value})}/></label>
          <label>Tanggal & jam acara<input type="datetime-local" value={eventData.date} onChange={e=>setEventData({...eventData,date:e.target.value})}/></label>
          <label>Kuota tiket<input value={eventData.quota} onChange={e=>setEventData({...eventData,quota:e.target.value})} inputMode="numeric"/></label>
          <button disabled={busy || !isAdmin} onClick={createEvent}>Buat acara di Sepolia</button>
          {!isAdmin && <small>Khusus wallet admin kontrak.</small>}
        </section>

        <section className="panel">
          <h2>3. Mint tiket NFT (admin)</h2>
          <p>Memanggil <code>mintTicket()</code>. Buat acara dahulu jika belum ada.</p>
          <label>Wallet pengunjung<input value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="0x..." /></label>
          <label>URI metadata NFT<input value={metadataURI} onChange={e=>setMetadataURI(e.target.value)} placeholder="ipfs://... atau https://.../ticket.json" /></label>
          <small>Gunakan URI JSON metadata yang benar. URI tidak bisa diedit ulang melalui kontrak awal ini.</small>
          <button disabled={busy || !isAdmin} onClick={mintTicket}>Mint Tiket NFT</button>
          <small>Menggunakan Event ID yang diisi di bagian Baca data kontrak.</small>
        </section>

        <section className="panel">
          <h2>4. Kelola petugas (admin)</h2>
          <p>Memanggil <code>setVerifier()</code>.</p>
          <label>Wallet petugas<input value={verifierAddress} onChange={e=>setVerifierAddress(e.target.value)} placeholder="0x..." /></label>
          <div className="button-row">
            <button disabled={busy || !isAdmin} onClick={()=>setVerifierRole(true)}>Daftarkan</button>
            <button className="outline" disabled={busy || !isAdmin} onClick={()=>setVerifierRole(false)}>Nonaktifkan</button>
          </div>
        </section>

        <section className="panel full">
          <h2>5. Gunakan tiket (petugas)</h2>
          <p>Memanggil <code>validateAndUseTicket()</code> untuk Token ID di bagian 1. Setelah berhasil, token yang sama tidak dapat digunakan ulang.</p>
          <div className="caution">⚠️ Mode pengujian saja. Kontrak awal belum membuktikan bahwa pengunjung yang menunjukkan ID/QR adalah pemilik wallet. Sebelum dipakai sebagai gate sungguhan, implementasikan verifikasi tanda tangan wallet dan pemeriksaan ulang kepemilikan.</div>
          <button className="danger" disabled={busy || !verifierRole} onClick={useTicket}>Tandai Tiket Sudah Digunakan</button>
          {!verifierRole && <small>Hanya wallet yang terdaftar sebagai petugas bisa memanggil fungsi ini.</small>}
        </section>
      </div>

      <footer>Halaman ini untuk development lokal, bukan dashboard acara final. MetaMask akan meminta konfirmasi untuk setiap transaksi tulis.</footer>
    </div>
  );
}
