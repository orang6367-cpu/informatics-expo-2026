// Tahap 5.5: sinkronisasi createEvent Sepolia ke Supabase.
// Tidak pernah menebak ID dengan nextEventId - 1.
import { contractWithProvider, contractWithSigner } from './chain.js';
import { config } from './config.js';
import { mustHaveDatabase, checked } from './supabase.js';

const sameAddress = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

export function eventSnapshot(event) {
  if (!event?.id || !event?.name?.trim() || !event?.location?.trim())
    throw Error('Nama, lokasi, dan ID draf harus tersedia.');
  const unix = Date.parse(event.start_at);
  if (!Number.isFinite(unix)) throw Error('Tanggal dan jam draf tidak valid.');
  if (!Number.isSafeInteger(Number(event.ticket_quota)) || Number(event.ticket_quota) <= 0)
    throw Error('Kuota tiket harus bilangan bulat positif.');
  return {
    dbId: event.id,
    name: event.name,
    location: event.location,
    eventDateUnix: String(Math.floor(unix / 1000)),
    maxTickets: String(event.ticket_quota),
  };
}

export async function assertDraftUnchanged(snapshot) {
  const dbEvent = await checked(
    mustHaveDatabase().from('events')
      .select('id,name,location,start_at,ticket_quota,status,chain_event_id')
      .eq('id', snapshot.dbId).single()
  );
  if (dbEvent.status !== 'draft' || dbEvent.chain_event_id !== null)
    throw Error('Acara tidak lagi berstatus draft atau sudah memiliki Chain Event ID. Jangan membuat acara baru.');
  const now = eventSnapshot(dbEvent);
  if (['name','location','eventDateUnix','maxTickets'].some(k => now[k] !== snapshot[k]))
    throw Error('Data draf berubah di Supabase. Muat ulang dan periksa sebelum transaksi.');
  return dbEvent;
}

// Hanya menerima satu event EventCreated dari kontrak target dalam receipt transaksi sukses.
export function eventIdFromCreateReceipt(contract, receipt, expectedName) {
  if (!receipt || Number(receipt.status) !== 1)
    throw Error('Receipt transaksi belum tersedia atau transaksi gagal.');
  if (!sameAddress(receipt.to, config.contractAddress))
    throw Error('Transaksi bukan menuju alamat kontrak Informatics Expo yang dikonfigurasi.');
  const found = [];
  for (const log of receipt.logs || []) {
    if (!sameAddress(log.address, config.contractAddress)) continue;
    let parsed;
    try { parsed = contract.interface.parseLog(log); } catch { continue; }
    if (parsed?.name !== 'EventCreated') continue;
    if (String(parsed.args.name ?? parsed.args[1]) !== expectedName)
      throw Error('Nama pada EventCreated tidak cocok dengan draf Supabase.');
    const id = parsed.args.eventId ?? parsed.args[0];
    if (typeof id !== 'bigint' || id <= 0n)
      throw Error('EventCreated tidak berisi Event ID yang valid.');
    found.push(id.toString());
  }
  if (found.length !== 1)
    throw Error(`Harus ada tepat satu event EventCreated, ditemukan ${found.length}. Jangan membuat transaksi baru.`);
  return found[0];
}

export async function syncCreateReceipt(snapshot, receipt, hash) {
  const contract = await contractWithProvider();
  if (receipt?.hash && !sameAddress(receipt.hash, hash))
    throw Error('Hash receipt tidak sama dengan hash transaksi yang disimpan.');
  const eventId = eventIdFromCreateReceipt(contract, receipt, snapshot.name);
  // Baca ulang state on-chain, jangan hanya percaya pada event log.
  const actual = await contract.getEventInfo(BigInt(eventId));
  const matched = String(actual[0]) === snapshot.name
    && String(actual[1]) === snapshot.location
    && String(actual[2]) === snapshot.eventDateUnix
    && String(actual[3]) === snapshot.maxTickets;
  if (!matched) throw Error('Isi acara di blockchain tidak cocok dengan draf. Sinkronisasi dibatalkan.');

  const db = mustHaveDatabase();
  const current = await checked(db.from('events')
    .select('id,name,location,start_at,ticket_quota,status,chain_event_id,create_tx')
    .eq('id', snapshot.dbId).single());
  if (current.status === 'published'
      && String(current.chain_event_id) === eventId
      && sameAddress(current.create_tx, hash)) return eventId; // idempotent
  await assertDraftUnchanged(snapshot);

  // .select() memastikan tidak terjadi false success akibat 0 row ter-update.
  await checked(db.from('events')
    .update({ status:'published', chain_event_id:eventId, create_tx:hash })
    .eq('id', snapshot.dbId).eq('status', 'draft').is('chain_event_id', null)
    .select('id').single());
  return eventId;
}

// Penerbitan, simpan tx hash SEGERA setelah wallet menyiarkan tx.
// Jika pengujian tertutup, hash bisa dipakai untuk sinkronisasi ulang TANPA transaksi baru.
export async function sendCreateEvent(snapshot, onBroadcast) {
  await assertDraftUnchanged(snapshot);
  const { contract, address } = await contractWithSigner();
  const owner = await contract.owner();
  if (!sameAddress(address, owner))
    throw Error('Wallet MetaMask ini bukan owner smart contract. Masuk menggunakan wallet Administrator pemilik kontrak.');
  await assertDraftUnchanged(snapshot);
  const tx = await contract.createEvent(
    snapshot.name, snapshot.location,
    BigInt(snapshot.eventDateUnix), BigInt(snapshot.maxTickets)
  );
  onBroadcast(tx.hash);
  const receipt = await tx.wait(1);
  return { hash:tx.hash, receipt };
}

export async function recoverCreateReceipt(hash) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) throw Error('Hash transaksi tidak valid.');
  const contract = await contractWithProvider();
  const receipt = await contract.runner.getTransactionReceipt(hash);
  if (!receipt) throw Error('Receipt belum ditemukan. Jangan mengirim transaksi baru; periksa hash di Sepolia Etherscan.');
  return receipt;
}
