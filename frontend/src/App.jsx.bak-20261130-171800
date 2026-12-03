import React,{useCallback,useEffect,useMemo,useState} from 'react';
import { QrCode,Wallet,Home,CalendarDays,Ticket,UserRound,Settings,ShieldCheck,ScanLine,BarChart3,History,Plus,LogOut,Search,ClipboardCopy,ExternalLink,Image as ImageIcon,Mail,Eye,EyeOff,ArrowRight,CheckCircle2,AlertTriangle,RefreshCw,Menu,X,Database,LockKeyhole,Link2,Download,Camera,Info,Users,Send } from 'lucide-react';
import {QRCodeSVG} from 'qrcode.react';
import {supabase,mustHaveDatabase,checked,getProfile,loadEvents,loadTickets,loadLogs,upsertProfile,loadVerifiedWallets,loadMyTickets,loadTicketRequests,createTicketRequest,markTicketRequestMinted} from './lib/supabase';
import {config,previewMode,contractExplorer,formatAddress,formatDate,shortTx,toText} from './lib/config';
import {previewEvents} from './lib/demo';
import {abiReady,available,method,callRead,callWrite,readTicket,connectWallet,switchSepolia,getAdmin,isVerifier,mintedTokenFromReceipt,signMessageAsWallet} from './lib/chain';
import {eventSnapshot, sendCreateEvent, syncCreateReceipt, recoverCreateReceipt} from './lib/eventPublish';

import GalleryPage from './components/GalleryPage';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { gateInvoke, latestVisitorGate, getStaffGate } from './lib/gateRealtime';

const navs={
 visitor:[['home','Beranda',Home],['events','Info Acara',CalendarDays],['gallery','Galeri Pameran',ImageIcon],['tickets','Tiket Saya',Ticket],['wallet','Dompet Digital',Wallet],['profile','Profil',UserRound]],
 admin:[['dashboard','Beranda',Home],['events-admin','Informasi Acara',CalendarDays],['mint','Penerbitan NFT',Ticket],['staff','Wallet Petugas',Users],['stats','Statistik & Riwayat',BarChart3],['ai','AI & Metadata IPFS',ImageIcon],['gallery-preview','Pratinjau Galeri',ImageIcon],['settings','Pengaturan',Settings]],
 staff:[['scan','Verifikasi Tiket',ScanLine],['history','Riwayat Scan',History],['settings','Pengaturan',Settings]],
};
const roles={visitor:'Pengunjung',admin:'Administrator',staff:'Petugas Verifikasi'};
const previewRoleStart={visitor:'home',admin:'dashboard',staff:'scan'};
const emptyEvent={name:'',location:'',start_at:'',description:'',category:'Pameran',ticket_quota:'100',status:'draft',chain_event_id:null};
function toDatetimeLocal(iso) {
 if (!iso) return '';
 const d = new Date(iso);
 if (!Number.isFinite(d.getTime())) return '';
 return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}

const btn=(handler,label,cls='button primary',disabled=false)=> <button type="button" className={cls} onClick={handler} disabled={disabled}>{label}</button>;
function Block({title,description,children,className=''}){return <section className={`block ${className}`}><div className="blockhead"><h2>{title}</h2>{description&&<p>{description}</p>}</div>{children}</section>}
function Alert({children,kind='notice'}){return <div role="status" className={`alert ${kind}`}>{children}</div>}
function Metric({label,value,sub,Icon=Ticket}){return <article className="metric"><Icon size={22}/><strong>{value}</strong><span>{label}</span>{sub&&<small>{sub}</small>}</article>}
function Modal({title,onClose,children}){return <div className="modal-shade" role="presentation" onMouseDown={onClose}><div role="dialog" aria-modal="true" aria-label={title} className="modal" onMouseDown={e=>e.stopPropagation()}><header><h2>{title}</h2>{btn(onClose,<X size={19}/>,'button subtle')}</header>{children}</div></div>}
function Field({label,name,type='text',value,onChange,placeholder,required=false,rows=0}){return <label className="field"><span>{label}</span>{rows?<textarea name={name} rows={rows} value={value??''} onChange={e=>onChange(e.target.value)} placeholder={placeholder} required={required}/>:<input name={name} type={type} value={value??''} onChange={e=>onChange(e.target.value)} placeholder={placeholder} required={required}/>}</label>}
async function copyWithFallback(value, label='Teks') {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard API tidak tersedia di HTTP lokal');
    await navigator.clipboard.writeText(String(value));
    return true;
  } catch {
    // HTTP di IP LAN sering dianggap insecure context oleh browser mobile.
    window.prompt(`Salin ${label} secara manual:`, String(value));
    return false;
  }
}
function generateChallengeNonce() {
  // crypto.randomUUID() memerlukan HTTPS/localhost, sedangkan getRandomValues()
  // tersedia juga pada HTTP LAN di browser yang mendukung Web Crypto.
  if (!window.crypto || typeof window.crypto.getRandomValues !== 'function') {
    throw new Error('Generator acak yang aman tidak tersedia di browser ini. Gunakan browser terbaru atau HTTPS.');
  }
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}
function pill(status){return <span className={`pill ${['published','Aktif','Berhasil','Valid'].includes(status)?'ok':['draft','Menunggu'].includes(status)?'warn':'bad'}`}>{status}</span>}

function AuthScreen({submit,sendRecovery,savePassword,loading,role='visitor',onChangeRole,onWallet,recoveryMode=false,onCancelRecovery}) {
 const [register,setRegister]=useState(false);
 const [forgot,setForgot]=useState(false);
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [name,setName]=useState('');
 const [visible,setVisible]=useState(false);
 const [newPassword,setNewPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [localNotice,setLocalNotice]=useState('');
 const [error,setError]=useState('');
 const internal=role==='admin'||role==='staff';
 const resetForm=recoveryMode;
 const forgotForm=forgot&&!resetForm;
 const roleTitle=roles[role];
 useEffect(()=>{setRegister(false);setForgot(false);setLocalNotice('');setError('');setEmail('');setPassword('');setNewPassword('');setConfirmPassword('');setVisible(false)},[role]);
 async function submitForm(event){
   event.preventDefault();setError('');
   try{await submit({register,email,password,name})}catch(e){setError(e.message||'Gagal masuk.')}
 }
 async function submitRecoveryEmail(event){
   event.preventDefault();setError('');setLocalNotice('');
   try{
     const result=await sendRecovery(email.trim(),role);
     setLocalNotice(result);
   }catch(e){setError(e.message||'Gagal mengirim tautan pemulihan.')}
 }
 async function submitNewPassword(event){
   event.preventDefault();setError('');setLocalNotice('');
   if(newPassword.length<8){setError('Kata sandi baru harus minimal 8 karakter.');return}
   if(newPassword!==confirmPassword){setError('Konfirmasi kata sandi tidak cocok.');return}
   try{
     await savePassword(newPassword);
     setNewPassword('');setConfirmPassword('');
   }catch(e){setError(e.message||'Gagal memperbarui kata sandi.')}
 }
 function goBack(){setForgot(false);setRegister(false);setError('');setLocalNotice('')}
 return <div className={`auth-layout ${internal?'auth-internal':'auth-visitor'}`}>
   <aside className="auth-left">
     <div className="brand-large"><strong>Informatics</strong><em>Expo 2026</em><small>NFT TICKETING SYSTEM</small></div>
     <div className="auth-statement">
       {internal?<><h1>Portal Akses Internal</h1><p>Kelola acara dan verifikasi tiket<br/>dari satu pintu masuk yang aman.</p></>:
       <><h1>Your Ticket.<br/>Your Experience.</h1><p>Akses acara dengan aman, mudah,<br/>dan transparan melalui tiket NFT.</p></>}
     </div>
     <div className="ticket-mock" aria-hidden="true">
       <span className="star">★</span>
       <div className="mock-printed"><strong>Informatics</strong><em>Expo</em><small>TICKET • 2026</small></div>
       <div className="mock-code"><QrCode size={49} strokeWidth={3}/></div>
     </div>
     {internal?<div className="auth-internal-info"><p><CheckCircle2 size={26}/> Akses khusus untuk petugas berwenang</p><p><Plus size={26}/> Satu halaman masuk untuk dua peran</p></div>:
       <div className="auth-legal"><ShieldCheck size={22}/><div><strong>Informatics Expo 2026</strong><small>Secure digital ticketing</small></div></div>}
     {internal&&<small className="internal-foot">INTERNAL ACCESS • INFORMATICS EXPO 2026</small>}
     <span className="auth-deco-star auth-top-star" aria-hidden="true">★</span>
     <span className="auth-deco-star auth-bottom-star" aria-hidden="true">★</span>
   </aside>
   <main className="auth-right">
     {!internal&&<div className="overline">INFORMATICS EXPO 2026</div>}
     <section className={`auth-card ${internal?'portal-card':'visitor-card'} ${forgotForm||resetForm?'password-recovery-card':''}`} aria-label={resetForm?'Buat kata sandi baru':forgotForm?'Lupa kata sandi':internal?'Portal Akses Internal':'Login Pengunjung'}>
       {resetForm ? <>
         <div className="recovery-header"><LockKeyhole size={28}/><p className="portal-eyebrow">PEMULIHAN AKUN • {roleTitle.toUpperCase()}</p></div>
         <h1>Buat Kata Sandi Baru</h1>
         <p className="recovery-description">Masukkan kata sandi baru untuk akun {roleTitle}. Halaman ini hanya bekerja setelah kamu membuka tautan pemulihan dari email.</p>
         <form className="recovery-form" onSubmit={submitNewPassword}>
           <label className="field auth-input-field"><span>Kata sandi baru</span><div className="auth-input-control"><input type={visible?'text':'password'} autoComplete="new-password" minLength={8} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Minimal 8 karakter"/><button type="button" className="password-visibility" aria-label={visible?'Sembunyikan sandi':'Tampilkan sandi'} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></label>
           <label className="field auth-input-field"><span>Konfirmasi kata sandi baru</span><div className="auth-input-control"><input type={visible?'text':'password'} autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Ulangi kata sandi baru"/></div></label>
           <button className="button primary full auth-submit" type="submit" disabled={loading||previewMode}>{loading?'Menyimpan…':'Simpan Kata Sandi Baru'}</button>
         </form>
         <p className="recovery-footnote">Bila tautan tidak valid atau kedaluwarsa, minta tautan baru dari halaman login.</p>
         <button type="button" className="recovery-back" onClick={onCancelRecovery}>← Kembali ke Login {roleTitle}</button>
       </> : forgotForm ? <>
         <div className="recovery-header"><Mail size={28}/><p className="portal-eyebrow">PEMULIHAN AKUN • {roleTitle.toUpperCase()}</p></div>
         <h1>Lupa Kata Sandi?</h1>
         <p className="recovery-description">Masukkan alamat email akun {roleTitle}. Jika akun tersebut terdaftar, kami akan mengirim tautan untuk membuat kata sandi baru.</p>
         <form className="recovery-form" onSubmit={submitRecoveryEmail}>
           <label className="field auth-input-field"><span>Alamat email</span><div className="auth-input-control"><input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@email.com"/></div></label>
           <button type="submit" className="button primary full auth-submit" disabled={loading}>{loading?'Mengirim…':'Kirim Link Pemulihan'}</button>
         </form>
         <button type="button" className="recovery-back" onClick={goBack}>← Kembali ke Login {roleTitle}</button>
       </> : <>
         {internal?<>
           <p className="portal-eyebrow">INTERNAL PORTAL</p>
           <h1>Masuk ke Sistem</h1>
           <p className="portal-subtitle">Pilih peran Anda, lalu masukkan kredensial.</p>
           <div className="portal-role-heading">Masuk sebagai</div>
           <div className="portal-role-tabs" role="group" aria-label="Akses internal">
              <button type="button" className={role==='admin'?'selected':''} aria-pressed={role==='admin'} onClick={()=>onChangeRole('admin')}><UserRound size={26}/> Administrator</button>
              <button type="button" className={role==='staff'?'selected':''} aria-pressed={role==='staff'} onClick={()=>onChangeRole('staff')}><UserRound size={26}/> Petugas Verifikasi</button>
           </div>
           <p className="role-hint">Pilih peran yang sesuai dengan akun yang diberikan kepada Anda.</p>
         </> : <>
           <h1>{register?'Buat Akun':'Masuk ke Akun'}</h1>
           <p className="visitor-subtitle">{register?'Daftar untuk mengakses tiket Informatics Expo 2026.':'Masuk untuk melihat tiket NFT dan profil Anda.'}</p>
         </>}
         <form onSubmit={submitForm}>
           {register&&<Field label="Nama lengkap" value={name} onChange={setName} required placeholder="Nama lengkap"/>}
           <label className="field auth-input-field"><span>{internal?'Email akun resmi':'Alamat email'}</span><div className="auth-input-control">
               {internal&&<Mail size={23} className="auth-field-icon"/>}
               <input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder={internal?'Masukkan email akun resmi':'kelompok6.polnes@email.com'} />
           </div></label>
           <label className="field auth-input-field"><span>Kata sandi</span><div className="auth-input-control">
               {internal&&<LockKeyhole size={23} className="auth-field-icon"/>}
               <input type={visible?'text':'password'} required minLength={6} autoComplete={register?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Masukkan kata sandi" />
               {internal&&<button type="button" className="password-visibility" aria-label={visible?'Sembunyikan kata sandi':'Tampilkan kata sandi'} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={23}/>:<Eye size={23}/>}</button>}
           </div></label>
           {!register&&<button type="button" className="text-button forgot" onClick={()=>{setForgot(true);setError('');setLocalNotice('')}}>Lupa kata sandi?</button>}
           <button type="submit" className="button primary full auth-submit" disabled={loading}>{loading?'Memproses…':register?'Buat Akun Pengunjung':internal?<>Masuk <ArrowRight size={22}/></>:'Masuk ke Sistem'}</button>
         </form>
         {internal ? <div className="internal-warning"><ShieldCheck size={21}/> Akses terbatas. Gunakan akun resmi yang diberikan administrator.</div> : <>
           {!register&&<><div className="divider-word">atau</div><button type="button" className="button outline full auth-metamask" onClick={onWallet}><Wallet size={24}/> Hubungkan MetaMask</button></>}
           <button className="visitor-register" type="button" onClick={()=>{setRegister(x=>!x);setLocalNotice('');setError('')}}>{register?'Sudah punya akun? Masuk':'Belum punya akun? Daftar Pengunjung'}</button>
           <p className="fineprint">{register?'Periksa email konfirmasi setelah mendaftar.':'Login ini khusus untuk akun Pengunjung.'}</p>
         </>}
       </>}
       {previewMode&&<p className="auth-demo-info">Mode demonstrasi: Supabase belum dikonfigurasi. Email pemulihan tidak dapat dikirim dan kata sandi tidak dapat diubah sampai Supabase Auth aktif.</p>}
       {localNotice&&<p role="status" className="auth-inline-notice">{localNotice}</p>}
       {error&&<p role="alert" className="auth-inline-error">{error}</p>}
     </section>
     {!internal&&<small className="copyright">© 2026 Informatics Expo • NFT Ticketing System</small>}
   </main>
 </div>;
}
function Sidebar({role,view,navigate,close}){return <aside className="sidebar"><div className="brand"><strong>Informatics</strong><em>Expo 2026</em><span>NFT TICKETING SYSTEM</span></div><nav aria-label="Menu utama">{navs[role].map(([key,label,Icon])=><button key={key} className={`navlink ${view===key?'selected':''}`} onClick={()=>{navigate(key);close?.()}}><Icon size={19}/>{label}</button>)}</nav><div className="sidefoot"><ShieldCheck size={20}/><div><strong>{roles[role]}</strong><small>{role==='visitor'?'NFT Ticket Holder':role==='admin'?'Admin Access':'Verifikasi'}</small></div></div></aside>}
function Title({title,subtitle,action}){return <div className="page-title"><div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>}
function ModeWarning({wallet,profile}){return <>{previewMode&&<Alert kind="warning"><strong>MODE PRATINJAU:</strong> data acara adalah contoh Figma. Login, penyimpanan database, dan transaksi nyata dinonaktifkan sampai Supabase dikonfigurasi.</Alert>}{!abiReady&&<Alert kind="warning"><strong>ABI belum dipasang:</strong> pembacaan status NFT dan transaksi blockchain belum dapat dipanggil. Salin ABI dari Hardhat ke <code>src/contracts/TicketNFT.abi.json</code>.</Alert>}{profile?.role==='staff'&&wallet&&!wallet.verified&&<Alert kind="warning">Wallet petugas harus terdaftar pada smart contract; peran database saja belum memberi izin melakukan transaksi.</Alert>}</>}

function VisitorHome({events,navigate}){return <><Title title="Temukan Acara" subtitle="Cari acara, lihat detail, lalu simpan tiket Anda dalam satu tempat."/>
 <section className="hero"><div><span className="eyebrow">INFORMATICS EXPO 2026 • SAMARINDA</span><h2>Informatics<br/><em>Expo 2026</em></h2><p>Pameran, karya, dan inovasi mahasiswa. Tiket digital unik berbasis blockchain.</p>{btn(()=>navigate('events'),'Lihat Informasi Acara','button light')}</div><div className="hero-emblem">★</div></section>
 <Block title="Acara Unggulan" description="Agenda Informatics Expo yang dapat ditelusuri berdasarkan kategori."><div className="event-grid">{events.filter(x=>x.status==='published').slice(0,3).map(e=><EventCard key={e.id} event={e} navigate={navigate}/>)}</div></Block>
 <Block title="Akses Tiket" description="Tiket NFT disimpan pada wallet, bukan hanya di gambar QR."><div className="row-card"><div><h3>Tiket Saya</h3><p>Masuk dan hubungkan wallet untuk melihat NFT milik Anda.</p></div>{btn(()=>navigate('tickets'),'Lihat Tiket Saya')}</div></Block></>}
function EventCard({event,navigate}){return <div className="event-card"><div className="event-art"><span>★</span><strong>Informatics<br/><em>Expo 2026</em></strong></div><div className="event-body"><span className="meta">{event.category} · {formatDate(event.start_at)}</span><h3>{event.name}</h3><p>{event.location}</p>{btn(()=>navigate('events',event.id),'Lihat detail acara','button outline small')}</div></div>}
function EventsPage({events,navigate,selectedId}){const [q,setQ]=useState(''),[category,setCategory]=useState('Semua');const found=events.filter(e=>e.status==='published').filter(e=>(category==='Semua'||e.category===category)&&`${e.name} ${e.description} ${e.location}`.toLowerCase().includes(q.toLowerCase()));const selected=events.find(e=>e.id===selectedId);return <><Title title="Informasi Acara" subtitle="Informasi kegiatan yang telah dipublikasikan penyelenggara."/><div className="search-row"><div className="searchbox"><Search size={18}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Cari nama acara, lokasi atau kategori…" /></div><select value={category} onChange={e=>setCategory(e.target.value)}>{['Semua','Pameran','Workshop','Kompetisi','Talkshow'].map(x=><option key={x}>{x}</option>)}</select></div>{selected&&<Block title={selected.name}><div className="event-detail"><div className="event-art large"><span>★</span><strong>Informatics<br/><em>Expo 2026</em></strong></div><div><h3>Tentang Acara</h3><p>{selected.description}</p><p><CalendarDays size={16} className="inline-icon"/> {formatDate(selected.start_at)}</p><p>Lokasi: {selected.location}</p><p>Kategori: {selected.category}</p>{btn(()=>navigate('tickets',selected.id),'Minta / Lihat Tiket')}</div></div></Block>}<div className="event-grid">{found.map(e=><EventCard key={e.id} event={e} navigate={navigate}/>)}{!found.length&&<Alert>Tidak ada acara yang sesuai pencarian.</Alert>}</div></>}
function WalletPage({wallet,connect,link,linkedAddresses=[]}) {
  const linked = linkedAddresses.includes(wallet.address?.toLowerCase());
  return <><Title title="Dompet Digital" subtitle="Hubungkan dan verifikasi MetaMask agar alamat penerima NFT tercatat di akun."/>
  <Block title="MetaMask"><div className="centered-panel"><div className="big-icon">🦊</div>
  {wallet.address ? <><h2>Wallet terhubung</h2><p className="mono" style={{overflowWrap:'anywhere'}}>{wallet.address}</p>
  <p>Jaringan: Ethereum Sepolia (11155111)</p>
  {btn(async()=>{const copied=await copyWithFallback(wallet.address,'alamat wallet');if(copied)window.alert('Alamat wallet berhasil disalin.')},'Salin Alamat Wallet','button outline')}
  <div>{linked?<Alert>Wallet ini sudah diverifikasi dan dikaitkan ke akun Pengunjung.</Alert>:
  btn(link,'Verifikasi & Kaitkan Wallet ke Akun','button primary')}</div>
  </> : <><h2>Hubungkan Dompet</h2><p>MetaMask diperlukan untuk membuktikan kepemilikan wallet.</p>{btn(connect,'Hubungkan MetaMask')}</>}
  {linkedAddresses.length > 0 && <div><strong>Wallet terverifikasi pada akun</strong>
    {linkedAddresses.map(a=><p key={a} className="mono" style={{overflowWrap:'anywhere'}}>{a}</p>)}
  </div>}
  <Alert kind="notice">Jangan membagikan private key atau seed phrase. Wallet baru terhubung belum otomatis membuktikan kepemilikan akun Supabase.</Alert>
  </div></Block></>;
}
function TicketsPage({tickets,tokenLookup,mode,events=[],requests=[],linkedAddresses=[],wallet,connect,link,submitRequest,selectedEventId,refresh}) {
  const [eventId,setEventId]=useState(selectedEventId||'');
  const [requesting,setRequesting]=useState(false);
  useEffect(()=>{if(selectedEventId)setEventId(selectedEventId)},[selectedEventId]);
  const published=events.filter(e=>e.status==='published' && e.chain_event_id!=null);
  const selected=published.find(e=>e.id===eventId);
  const already=requests.find(r=>r.event_id===eventId);
  const walletIsLinked=linkedAddresses.includes(wallet.address?.toLowerCase());
  async function sendRequest(){
    setRequesting(true);
    try {await submitRequest(eventId);}
    finally{setRequesting(false)}
  }
  return <><Title title="Tiket Saya" subtitle="NFT milik wallet terverifikasi akan muncul otomatis setelah Admin menerbitkan tiket."/>
  {mode&&<Alert kind="warning">Mode pratinjau tidak menampilkan NFT sungguhan.</Alert>}
  <div className="ticket-list">{tickets.map(t=><article key={t.id} className="ticket-row">
    <div className="event-art mini"><strong>Informatics<br/><em>Expo 2026</em></strong></div>
    <div className="ticket-row-content"><strong>{t.events?.name||'Tiket NFT'}</strong><span>Token ID: {t.token_id}</span><small>Wallet: {formatAddress(t.recipient_wallet)}</small></div>
    {btn(()=>tokenLookup(t.token_id),'Lihat Tiket & QR','button primary small')}
  </article>)}{!tickets.length&&<div className="empty"><Ticket size={36}/><h3>Belum memiliki tiket NFT</h3><p>Daftarkan wallet, pilih acara, lalu minta tiket. Token ID akan muncul otomatis sesudah Admin melakukan mint.</p></div>}</div>
  <Block title="Minta Tiket Pameran" description="Tanpa membeli NFT dan tanpa perlu mengetahui Token ID. Sesuai proposal, Admin tetap menerbitkan NFT." >
    <div className="form-grid">
      <label className="field"><span>Pilih acara</span><select value={eventId} onChange={e=>setEventId(e.target.value)}><option value="">Pilih acara</option>{published.map(e=><option key={e.id} value={e.id}>{e.name} (Event ID {e.chain_event_id})</option>)}</select></label>
      <div className="field"><span>Wallet penerima terhubung</span><input readOnly value={wallet.address||'Belum terhubung'} /></div>
    </div>
    {!wallet.address ? btn(connect,'1. Hubungkan MetaMask','button outline') :
      !walletIsLinked ? btn(link,'2. Verifikasi & Kaitkan Wallet','button primary') :
      <Alert>Wallet telah terverifikasi: <code>{formatAddress(wallet.address)}</code></Alert>}
    {already ? <Alert kind="notice">Permintaan untuk acara ini: <strong>{already.status==='pending'?'Menunggu penerbitan Admin':already.status==='minted'?'NFT sudah diterbitkan':already.status==='rejected'?'Ditolak Admin':already.status}</strong>{already.token_id?` (Token ID #${already.token_id})`:''}.</Alert>:
      <button type="button" className="button primary" disabled={!selected||!walletIsLinked||requesting||mode} onClick={sendRequest}>{requesting?'Mengirim…':'Ajukan Permintaan Tiket'}</button>}
    <p className="fineprint">Alamat wallet diambil dari akun terverifikasi, bukan diketik manual. Permintaan tidak memerlukan biaya gas.</p>
  </Block>
  {!!requests.length&&<Block title="Riwayat Permintaan Tiket"><div className="simple-list">{requests.map(r=><div key={r.id} className="list-row"><div><strong>{r.events?.name||'Acara'}</strong><small>{formatAddress(r.wallet_address)} · {r.status==='pending'?'Menunggu Admin':r.status==='minted'?`NFT #${r.token_id} diterbitkan`:r.status}</small></div>{pill(r.status==='pending'?'Menunggu':r.status==='minted'?'Berhasil':r.status)}</div>)}</div></Block>}
  {btn(refresh,'Perbarui Daftar Tiket','button outline')}
  </>;
}
function TicketDetail({ticket,onBack}){
 const [challenge,setChallenge]=useState(''),[signature,setSignature]=useState(''),[signing,setSigning]=useState(false);
 async function signGateChallenge(){
  setSigning(true);
  try{
   if(!challenge.startsWith('Informatics Expo 2026 Gate\n'))throw Error('Format tantangan petugas tidak dikenal.');
   if(!challenge.includes(`Token: ${ticket.tokenId}\n`) || !challenge.includes(`Contract: ${config.contractAddress.toLowerCase()}\n`))throw Error('Token ID atau kontrak tantangan tidak cocok.');
   const exp=/Expires: (\d{4}-\d\d-\d\dT[^\n]+)/.exec(challenge);
   if(!exp || !Number.isFinite(Date.parse(exp[1])) || Date.now()>Date.parse(exp[1]))throw Error('Tantangan telah kedaluwarsa. Minta tantangan baru dari petugas.');
   const result=await signMessageAsWallet(challenge);
   if(result.address.toLowerCase()!==ticket.owner?.toLowerCase())throw Error('Akun MetaMask bukan pemilik NFT saat ini.');
   setSignature(result.signature);
  }catch(e){setSignature('');alert(e.message)}finally{setSigning(false)}
 }
 if(!ticket)return <Alert>Tiket belum dibaca dari blockchain. Kembali ke Tiket Saya dan cari Token ID.</Alert>;const qr=JSON.stringify({chainId:11155111,contract:config.contractAddress,tokenId:ticket.tokenId});return <><Title title="Detail Tiket NFT" subtitle="Periksa kepemilikan serta status tiket saat ini pada blockchain." action={btn(onBack,'Kembali','button outline')}/><div className="detail-ticket"><div className="ticket-banner"><div><h2>Informatics<br/><em>Expo 2026</em></h2><span>ERC-721 • SEPOLIA</span></div><div className="hero-emblem">★</div></div><div className="ticket-details"><div><h2>Tiket Reguler</h2>{ticket.used===true?pill('Digunakan'):ticket.used===false?pill('Aktif'):pill('Status perlu verifikasi')}<p>Token ID: <strong>{ticket.tokenId}</strong></p><p>Pemilik wallet: <span className="mono">{ticket.owner||'Belum tersedia'}</span></p><a href={contractExplorer} target="_blank" rel="noreferrer">Lihat kontrak di Etherscan <ExternalLink size={14}/></a></div><div className="ticket-qr-box"><QRCodeSVG value={qr} size={196} level="M"/><small>QR berisi identitas tiket, bukan bukti identitas pengunjung. Petugas tetap wajib memeriksa wallet dan status on-chain.</small>{btn(()=>copyWithFallback(ticket.tokenId,'Token ID'),'Salin Token ID','button outline small')}</div></div></div><Block title="Bukti Pemilik Wallet di Gerbang" description="Jika petugas meminta tanda tangan, tempelkan teks tantangan dan tanda tangani dengan wallet pemilik NFT. Tidak memerlukan gas."><Field label="Tantangan dari petugas" rows={4} value={challenge} onChange={v=>{setChallenge(v);setSignature('')}} placeholder="Informatics Expo 2026 Gate…"/>{btn(signGateChallenge,signing?'Menunggu MetaMask…':'Tandatangani Tantangan', 'button primary',signing||!challenge)}{signature&&<><Field label="Tanda tangan untuk dikirim ke petugas" rows={4} value={signature} onChange={setSignature}/>{btn(()=>copyWithFallback(signature,'signature'),'Salin Signature','button outline small')}</>}<Alert kind="warning">Tanda tangan ini hanya untuk membuktikan penguasaan wallet. Jangan pernah menyetujui transaksi transfer atau membagikan seed phrase atas permintaan petugas.</Alert></Block></>}
function ProfilePage({user,profile,onSave,logout}){const [name,setName]=useState(profile?.full_name||''),[phone,setPhone]=useState(profile?.phone||'');useEffect(()=>{setName(profile?.full_name||'');setPhone(profile?.phone||'')},[profile]);return <><Title title="Profil" subtitle="Kelola informasi akun dan keamanan login."/><Block title="Informasi Profil"><form className="form-grid" onSubmit={e=>{e.preventDefault();onSave({full_name:name,phone})}}><Field label="Nama lengkap" value={name} onChange={setName} required/><Field label="Nomor telepon" value={phone} onChange={setPhone}/><div className="field"><span>Alamat email</span><input value={user?.email||'Mode pratinjau'} disabled/></div><div className="field"><span>Peran akun</span><input value={roles[profile?.role]||'Pengunjung'} disabled/></div><div className="span-all"><button type="submit" className="button primary" disabled={previewMode}>Simpan Perubahan</button> {btn(logout,'Keluar','button outline')}</div></form></Block></>}

function ContractForm({name,onSuccess,defaultValues={},label,readOnly=false}){
 const fragment=available(name)?method(name):null; const [args,setArgs]=useState({}),[busy,setBusy]=useState(false),[result,setResult]=useState(null);
 if(!fragment)return <Alert kind="warning">Fungsi <code>{name}()</code> tidak ada pada ABI yang dipasang. Pastikan ABI sesuai kontrak hasil deploy.</Alert>;
 const values=fragment.inputs.map((x,i)=>args[i]??defaultValues[x.name]??'');
 const exec=async e=>{e.preventDefault();setBusy(true);setResult(null);try{let res=readOnly?await callRead(name,values):await callWrite(name,values);setResult(readOnly?`Hasil: ${toText(res)}`:`Transaksi berhasil: ${res.hash}`);await onSuccess?.(res,values)}catch(err){setResult(`Gagal: ${err.shortMessage||err.message}`)}finally{setBusy(false)}};
 return <form className="chain-form" onSubmit={exec}><div className="abi-note"><strong>{label||name+'()'}</strong><small>Parameter diambil dari ABI asli kontrak. Jangan mengisi nilai perkiraan.</small></div>{fragment.inputs.map((x,i)=><Field key={`${name}-${i}`} label={`${x.name||'arg'+i} (${x.type})`} value={values[i]} onChange={v=>setArgs(a=>({...a,[i]:v}))} placeholder={`${x.type}`} required/>)}<button type="submit" className="button primary" disabled={busy||previewMode}>{busy?'Memproses transaksi…':readOnly?'Baca blockchain':'Konfirmasi lewat MetaMask'}</button>{result&&<Alert kind={result.startsWith('Gagal')?'error':'notice'}>{result}</Alert>}</form>
}
function Dashboard({events,tickets,logs,navigate}){const n=tickets.length;return <><Title title="Ringkasan Tiket" subtitle="Pantau penerbitan dan penggunaan tiket NFT Informatics Expo 2026."/><div className="metric-grid"><Metric label="Tiket dicatat di database" value={n}/><Metric label="Acara di database" value={events.length} Icon={CalendarDays}/><Metric label="Aktivitas verifikasi tercatat" value={logs.length} Icon={ScanLine}/><Metric label="Wallet petugas" value="Lihat" Icon={Users}/></div><Alert kind="notice">Angka di atas berasal dari database, bukan otomatis total on-chain. Untuk audit gunakan event transaksi blockchain dan baca state kontrak.</Alert><div className="two-col"><Block title="Acara Tersimpan"><div className="simple-list">{events.slice(0,5).map(e=><div key={e.id} className="list-row"><div><strong>{e.name}</strong><small>{formatDate(e.start_at)}</small></div>{pill(e.status)}</div>)}</div>{btn(()=>navigate('events-admin'),'Kelola Acara')}</Block><Block title="Aksi Cepat"><div className="action-stack">{btn(()=>navigate('events-admin'),<><Plus size={16}/> Tambah / Edit Acara</>)}{btn(()=>navigate('mint'),'Terbitkan NFT','button outline')}{btn(()=>navigate('ai'),'Proses Media AI & IPFS','button outline')}{btn(()=>navigate('stats'),'Lihat Statistik & Riwayat','button outline')}</div></Block></div></>}
function AdminCreateEvent({event,refresh,notice}) {
 const pendingKey = `informatics-expo:create-event:${config.chainId}:${config.contractAddress.toLowerCase()}:${event.id}`;
 const [pending,setPending] = useState(() => {
  try { return JSON.parse(window.sessionStorage.getItem(pendingKey) || 'null'); }
  catch { return null; }
 });
 const [busy,setBusy] = useState(false);
 const [error,setError] = useState('');
 const [result,setResult] = useState('');
 const snapshot = eventSnapshot(event);
 function savePending(record){
  window.sessionStorage.setItem(pendingKey,JSON.stringify(record));
  setPending(record);
 }
 async function sync(record,receipt){
  const eventId = await syncCreateReceipt(record,receipt,record.hash);
  window.sessionStorage.removeItem(pendingKey);
  setPending(null);
  setResult(`Berhasil! Event ID ${eventId}, tx ${record.hash}`);
  notice(`Acara sudah diterbitkan di Sepolia. Event ID ${eventId}; Supabase tersinkronkan.`);
  await refresh();
 }
 async function publish(){
  if (pending) return setError('Transaksi sebelumnya belum disinkronkan. Gunakan tombol Sinkronkan, jangan createEvent lagi.');
  setBusy(true);setError('');setResult('');
  try{
   const {hash,receipt}=await sendCreateEvent(snapshot, txHash=>savePending({...snapshot,hash:txHash}));
   // Rekam receipt sebelum memperbarui database, agar bisa dicoba lagi bila update gagal.
   await sync({...snapshot,hash},receipt);
  }catch(e){setError(e.shortMessage||e.message||'Transaksi gagal');}
  finally{setBusy(false)}
 }
 async function recover(){
  if (!pending) return;
  setBusy(true);setError('');
  try{
   const receipt=await recoverCreateReceipt(pending.hash);
   await sync(pending,receipt);
  }catch(e){setError(e.shortMessage||e.message||'Sinkronisasi gagal');}
  finally{setBusy(false)}
 }
 return <>
  <Alert>Parameter diambil otomatis dari draf Supabase, bukan diketik manual. Periksa semuanya sebelum menekan tombol transaksi.</Alert>
  <div className="simple-list">
   <div className="list-row"><span>Nama acara</span><strong>{snapshot.name}</strong></div>
   <div className="list-row"><span>Lokasi</span><strong>{snapshot.location}</strong></div>
   <div className="list-row"><span>Waktu acara (WITA)</span><strong>{formatDate(event.start_at)}</strong></div>
   <div className="list-row"><span>eventDate (Unix, detik)</span><code>{snapshot.eventDateUnix}</code></div>
   <div className="list-row"><span>Kuota maksimum</span><strong>{snapshot.maxTickets}</strong></div>
  </div>
  {pending ? <>
   <Alert kind="warning">Ada transaksi yang sudah dikirim: {pending.hash}. Jangan klik createEvent lagi! Sinkronkan transaksi tersebut tanpa membayar gas dua kali.</Alert>
   <button type="button" className="button primary" disabled={busy} onClick={recover}>
    {busy?'Memeriksa receipt…':'Sinkronkan transaksi yang sudah dikirim'}
   </button>
  </> :
   <button type="button" className="button primary" disabled={busy || previewMode} onClick={publish}>
    {busy?'Memproses transaksi…':'Buat Acara di Sepolia (MetaMask)'}
   </button>
  }
  {result&&<Alert>{result}</Alert>}
  {error&&<Alert kind="error">{error}</Alert>}
 </>;
}

function AdminEvents({events,refresh,notice,userId}){
 // Simpan isian sementara per akun & per tab, bukan ke database sebelum tombol Simpan ditekan.
 const storageKey = userId ? `informatics-expo:admin-event-draft:${userId}` : null;
 const [initialDraft] = useState(() => {
  try {
   const saved = storageKey ? JSON.parse(window.sessionStorage.getItem(storageKey) || 'null') : null;
   if (saved && typeof saved === 'object' && saved.edited && typeof saved.edited === 'object') {
    return {
     edited: {...emptyEvent, ...saved.edited},
     savedId: typeof saved.savedId === 'string' ? saved.savedId : ''
    };
   }
  } catch (err) { console.warn('Draf lokal tidak dapat dibaca:', err); }
  return {edited: {...emptyEvent}, savedId: ''};
 });
 const [edited,setEdited]=useState(initialDraft.edited),[savedId,setSavedId]=useState(initialDraft.savedId);
 useEffect(() => {
  if (!storageKey) return;
  try { window.sessionStorage.setItem(storageKey, JSON.stringify({edited, savedId})); }
  catch (err) { console.warn('Draf lokal tidak dapat disimpan:', err); }
 }, [edited, savedId, storageKey]);
 const selectedRow=events.find(e=>e.id===savedId);
 const dirty=Boolean(selectedRow && (
  edited.name !== selectedRow.name || edited.location !== selectedRow.location ||
  edited.category !== selectedRow.category || edited.description !== selectedRow.description ||
  Number(edited.ticket_quota) !== Number(selectedRow.ticket_quota) ||
  new Date(edited.start_at).getTime() !== new Date(selectedRow.start_at).getTime()
 ));
 const save=async e=>{e.preventDefault();try{
  const c=mustHaveDatabase();
  const payload={name:edited.name,location:edited.location,start_at:edited.start_at?new Date(edited.start_at).toISOString():null,description:edited.description,category:edited.category,ticket_quota:Number(edited.ticket_quota),status:'draft'};
  if(savedId){
   await checked(c.from('events').update(payload).eq('id',savedId).eq('status','draft').is('chain_event_id',null).select('id').single());
  }else{
   const d=await checked(c.from('events').insert(payload).select('id').single());setSavedId(d.id);
  }
  notice('Draf acara tersimpan di database; belum dicatat di blockchain.');await refresh();
 }catch(err){notice(err.message,'error')}};
 return <><Title title="Manajemen Informasi Acara" subtitle="Draf disimpan off-chain, publikasi on-chain dilakukan oleh wallet admin."/><div className="two-col"><Block title="Tambah / Edit Acara"><form className="form-grid" onSubmit={save}><Field label="Nama acara" value={edited.name} onChange={v=>setEdited(e=>({...e,name:v}))} required/><Field label="Kategori" value={edited.category} onChange={v=>setEdited(e=>({...e,category:v}))}/><Field label="Tanggal dan waktu lokal" type="datetime-local" value={edited.start_at} onChange={v=>setEdited(e=>({...e,start_at:v}))} required/><Field label="Kuota tiket" type="number" value={edited.ticket_quota} onChange={v=>setEdited(e=>({...e,ticket_quota:v}))} required/><Field label="Lokasi" value={edited.location} onChange={v=>setEdited(e=>({...e,location:v}))} required/><div className="span-all"><Field label="Deskripsi acara" rows={4} value={edited.description} onChange={v=>setEdited(e=>({...e,description:v}))}/></div><div className="span-all"><button className="button primary" disabled={previewMode || (selectedRow && selectedRow.status!=='draft')} type="submit">Simpan sebagai Draf</button>{btn(()=>{setEdited({...emptyEvent});setSavedId('')},'Kosongkan Form','button outline')}</div></form></Block><Block title="Publikasikan pada Smart Contract" description="Setelah draf tersimpan, isi argumen createEvent() berdasarkan ABI, lalu konfirmasi transaksi.">{savedId?<><Alert>Acara terpilih: {edited.name}. Pastikan nilai argumen sesuai nama, tanggal dan kuota.</Alert>{selectedRow ? (selectedRow.status!=='draft' || selectedRow.chain_event_id!=null) ? <Alert>Acara ini sudah dipublikasikan. Event ID: {selectedRow.chain_event_id??'belum diketahui'}. Tidak boleh createEvent dua kali.</Alert> : dirty ? <Alert kind="warning">Ada perubahan form yang belum disimpan atau waktu lokal berbeda dari draf. Klik Simpan sebagai Draf dahulu, baru buat acara on-chain.</Alert> : <AdminCreateEvent key={savedId} event={selectedRow} notice={notice} refresh={refresh}/> : <Alert kind="warning">Draf terpilih belum berhasil dimuat. Tunggu database selesai dimuat atau pilih ulang acara.</Alert>}</>:<Alert kind="warning">Pilih atau simpan draf terlebih dahulu untuk mengaitkan transaksi dengan data acara.</Alert>}</Block></div><Block title="Daftar Acara"><div className="table-wrap"><table><thead><tr><th>Acara</th><th>Tanggal</th><th>Status</th><th>Chain ID</th><th>Aksi</th></tr></thead><tbody>{events.map(e=><tr key={e.id}><td>{e.name}</td><td>{formatDate(e.start_at)}</td><td>{pill(e.status)}</td><td>{e.chain_event_id??'-'}</td><td>{btn(()=>{setEdited({...e,start_at:toDatetimeLocal(e.start_at)});setSavedId(e.id)},'Edit / Pilih','button outline small')}</td></tr>)}</tbody></table></div></Block></>
}
function AdminMint({events,refresh,notice,requests=[]}){
  const [eventId,setEventId]=useState(''),[recipient,setRecipient]=useState(''),[uri,setUri]=useState('');
  const [requestId,setRequestId]=useState(''),[status,setStatus]=useState(''),[busyMint,setBusyMint]=useState(false);
  const selected=events.find(e=>e.id===eventId);
  const pending=requests.filter(r=>r.status==='pending');
  const currentRequest=requests.find(r=>r.id===requestId);
  const pendingKey=`informatics-expo:mint-pending:${config.contractAddress.toLowerCase()}`;
  const [needsSync,setNeedsSync]=useState(()=>{try{return JSON.parse(localStorage.getItem(pendingKey)||'null')}catch{return null}});
  const normalizedUri=uri.trim().startsWith('ipfs://')?uri.trim():/^baf[a-z0-9]+$/i.test(uri.trim())?'ipfs://'+uri.trim():uri.trim();
  function selectRequest(id){
    const r=requests.find(x=>x.id===id);
    setRequestId(id);
    if(r){setEventId(r.event_id);setRecipient(r.wallet_address);}else{setRecipient('');setEventId('');}
    setStatus('');
  }
  async function syncMint(record){
    // Receipt has already succeeded on-chain. Never submit a second mint to repair DB.
    const database=mustHaveDatabase();
    const onchain=await readTicket(record.tokenId);
    if(onchain.owner?.toLowerCase()!==record.recipient.toLowerCase())throw Error('Pemilik token di blockchain berbeda dari penerima. Sinkronisasi dihentikan.');
    const actualEvent=String(await callRead('ticketEventId',[record.tokenId]));
    if(actualEvent!==String(record.chainEventId))throw Error('Event NFT berbeda dari acara yang dipilih.');
    const existing=await checked(database.from('tickets').select('id,mint_tx').eq('mint_tx',record.hash).maybeSingle());
    if(!existing){await checked(database.from('tickets').insert({event_id:record.eventId,recipient_wallet:record.recipient.toLowerCase(),token_id:record.tokenId,token_uri:record.uri,mint_tx:record.hash,contract_address:config.contractAddress.toLowerCase(),chain_id:config.chainId}));}
    try{
      const prev=await checked(database.from('chain_transactions').select('tx_hash').eq('tx_hash',record.hash).maybeSingle());
      if(!prev)await checked(database.from('chain_transactions').insert({tx_hash:record.hash,action:'mintTicket',event_id:record.eventId,recipient_wallet:record.recipient.toLowerCase(),metadata_uri:record.uri}));
    }catch(e){console.warn('Pencatatan chain_transactions gagal:',e)}
    if(record.requestId)await markTicketRequestMinted(record.requestId,record.tokenId,record.hash);
    try{localStorage.removeItem(pendingKey)}catch{}setNeedsSync(null);
    setStatus(`Mint dan sinkronisasi berhasil! Token ID #${record.tokenId}, tx ${record.hash}`);
    await refresh();
  }
  async function mint(){
    if(needsSync)return notice('Ada NFT yang sudah dicetak tetapi belum tersinkron. Klik Sinkronkan, jangan mint ulang.','error');
    if(!selected||selected.status!=='published'||selected.chain_event_id==null)return notice('Pilih acara published dengan Chain Event ID yang valid.','error');
    if(!/^0x[0-9a-f]{40}$/i.test(recipient.trim()))return notice('Alamat wallet penerima tidak valid.','error');
    if(!normalizedUri || !(normalizedUri.startsWith('ipfs://')||normalizedUri.startsWith('https://')))return notice('Masukkan URI metadata IPFS (ipfs://CID) atau HTTPS valid.','error');
    if(requestId && (!currentRequest||currentRequest.status!=='pending'||currentRequest.wallet_address.toLowerCase()!==recipient.toLowerCase()))return notice('Permintaan tidak valid. Pilih ulang permintaan.','error');
    setBusyMint(true);setStatus('');
    try{
      if(requestId){
        const fresh=await checked(mustHaveDatabase().from('ticket_requests').select('status,wallet_address,event_id').eq('id',requestId).single());
        if(fresh.status!=='pending'||fresh.wallet_address.toLowerCase()!==recipient.toLowerCase()||fresh.event_id!==eventId)
          throw Error('Permintaan sudah berubah. Klik Perbarui Data sebelum melakukan mint.');
      }
      const existingTickets=await checked(mustHaveDatabase().from('tickets').select('id').eq('event_id',selected.id).eq('recipient_wallet',recipient.toLowerCase()).limit(1));
      if(requestId&&existingTickets?.length)throw Error('Wallet ini sudah tercatat memiliki tiket untuk acara tersebut. Jangan mint lagi.');
      const owner=await getAdmin();const walletCurrent=await connectWallet();
      if(!owner||owner!==walletCurrent.address.toLowerCase())throw Error('Gunakan wallet pemilik smart contract (ADMIN EXPO), bukan PETUGAS EXPO.');
      const info=await callRead('getEventInfo',[selected.chain_event_id]);
      if(BigInt(info[4])>=BigInt(info[3]))throw Error('Kuota on-chain sudah habis.');
      const res=await callWrite('mintTicket',[recipient.trim(),String(selected.chain_event_id),normalizedUri]);
      const tokenId=mintedTokenFromReceipt(res.receipt);
      if(!tokenId){
        const unresolved={hash:res.hash,tokenId:null,eventId:selected.id,chainEventId:String(selected.chain_event_id),recipient:recipient.trim(),uri:normalizedUri,requestId:requestId||null};
        setNeedsSync(unresolved);try{localStorage.setItem(pendingKey,JSON.stringify(unresolved))}catch{console.warn('Cadangan transaksi tidak tersimpan di browser. Catat hash:',res.hash)}
        throw Error('TRANSAKSI SUKSES, tetapi Token ID belum terbaca. JANGAN mint ulang! Periksa hash ini di Etherscan: '+res.hash);
      }
      const record={hash:res.hash,tokenId,eventId:selected.id,chainEventId:String(selected.chain_event_id),recipient:recipient.trim(),uri:normalizedUri,requestId:requestId||null};
      setNeedsSync(record);try{localStorage.setItem(pendingKey,JSON.stringify(record))}catch{console.warn('Cadangan transaksi tidak tersimpan di browser. Catat hash:',res.hash)}
      try{await syncMint(record)}catch(syncErr){notice('NFT BERHASIL di blockchain tetapi sinkronisasi database gagal: '+syncErr.message+'. Jangan mint ulang! Klik Sinkronkan.','error');}
    }catch(e){notice(e.shortMessage||e.message,'error')}
    finally{setBusyMint(false)}
  }
  async function recover(){if(!needsSync)return;if(!needsSync.tokenId)return notice('Token ID belum berhasil diambil. Periksa hash di Etherscan, jangan melakukan mint ulang.','error');setBusyMint(true);try{await syncMint(needsSync)}catch(e){notice('Sinkronisasi gagal: '+e.message,'error')}finally{setBusyMint(false)}}
  return <><Title title="Penerbitan Tiket NFT" subtitle="Admin memilih permintaan wallet terverifikasi, lalu menerbitkan satu NFT menggunakan MetaMask."/>
    {needsSync&&<Alert kind="warning"><strong>JANGAN MINT ULANG:</strong> Transaksi {needsSync.hash} telah berhasil di Sepolia (Token ID {needsSync.tokenId||'belum teridentifikasi'}), tetapi DB belum sinkron. Hash: {needsSync.hash}. {btn(recover,busyMint?'Sinkronisasi…':'Sinkronkan tanpa mint ulang','button outline',busyMint)}</Alert>}
    <Block title="Permintaan Tiket dari Pengunjung" description="Alamat penerima diperoleh dari permintaan yang lolos verifikasi wallet di Supabase.">
      <label className="field"><span>Pilih permintaan (opsional jika mint manual)</span>
        <select value={requestId} onChange={e=>selectRequest(e.target.value)}><option value="">Mint manual (tanpa permintaan)</option>{pending.map(r=><option key={r.id} value={r.id}>{r.events?.name||'Acara'} — {formatAddress(r.wallet_address)} — {r.id.slice(0,8)}</option>)}</select>
      </label>
      {!pending.length&&<Alert>Belum ada permintaan tiket baru. Pengunjung dapat mengajukan melalui Tiket Saya setelah memverifikasi wallet.</Alert>}
      {!!pending.length&&<div className="simple-list">{pending.slice(0,15).map(r=><div key={r.id} className="list-row"><div><strong>{r.events?.name||'Acara'}</strong><small>{formatAddress(r.wallet_address)} · Menunggu diterbitkan</small></div>{btn(()=>selectRequest(r.id),'Pilih','button outline small')}</div>)}</div>}
    </Block>
    <div className="two-col"><Block title="Informasi Penerbitan"><label className="field"><span>Pilih acara</span>
      <select disabled={!!requestId} value={eventId} onChange={e=>setEventId(e.target.value)}><option value="">Pilih acara</option>{events.filter(x=>x.status==='published'&&x.chain_event_id!=null).map(e=><option key={e.id} value={e.id}>{e.name} (Event ID: {e.chain_event_id})</option>)}</select></label>
      <Field label="Alamat wallet penerima" value={recipient} onChange={requestId?()=>{}:setRecipient} placeholder="0x…"/>
      <Field label="tokenURI metadata IPFS" value={uri} onChange={setUri} placeholder="ipfs://bafy…"/>
      <Alert kind="warning">Hanya wallet ADMIN EXPO (owner kontrak) boleh mint. Periksa metadata, izin media, dan kuota. Mint sukses tidak dapat dibatalkan.</Alert>
    </Block><Block title="Konfirmasi Penerbitan" description="Parameter ABI diisi langsung dari form. Tidak perlu mengetik recipient dan eventId dua kali.">
      <div className="simple-list"><div className="list-row"><span>recipient</span><code style={{overflowWrap:'anywhere'}}>{recipient||'-'}</code></div>
      <div className="list-row"><span>eventId</span><strong>{selected?.chain_event_id??'-'}</strong></div>
      <div className="list-row"><span>metadataURI</span><code style={{overflowWrap:'anywhere'}}>{normalizedUri||'-'}</code></div></div>
      <button type="button" className="button primary" onClick={mint} disabled={busyMint||!!needsSync||previewMode||!selected||!recipient||!normalizedUri}>{busyMint?'Memproses…':'Terbitkan 1 NFT lewat MetaMask'}</button>
      {status&&<Alert>{status}</Alert>}
    </Block></div></>;
}
function StaffWallets({notice}){return <><Title title="Wallet Petugas" subtitle="Hanya admin kontrak dapat mengaktifkan atau menonaktifkan verifier."/><Block title="setVerifier() pada Sepolia"><p>Isikan wallet petugas dan status yang sesuai dengan ABI. Supabase <strong>role=staff</strong> harus ditetapkan oleh admin database secara terpisah.</p><ContractForm name="setVerifier" onSuccess={res=>notice('Status verifier berhasil diubah on-chain. Tx: '+res.hash)}/></Block><Block title="Verifikasi Hak Akses"><p>Peran database dan hak akses smart contract harus sama. Pendaftaran admin di Supabase tidak otomatis mengubah izin pada smart contract.</p></Block></>}
function Analytics({tickets,logs,events}){const [filter,setFilter]=useState('');const filtered=logs.filter(x=>`${x.token_id} ${x.result}`.toLowerCase().includes(filter.toLowerCase()));return <><Title title="Statistik & Riwayat" subtitle="Ringkasan aktivitas off-chain dan referensi transaksi Sepolia."/><div className="metric-grid"><Metric label="Tiket tercatat" value={tickets.length}/><Metric label="Transaksi pemeriksaan" value={logs.length} Icon={History}/><Metric label="Acara tercatat" value={events.length} Icon={CalendarDays}/></div><Alert kind="warning">Grafik penggunaan dan tingkat validasi dari Figma tidak boleh memakai angka contoh sebagai statistik nyata. Total on-chain harus direkonsiliasi dari transaksi dan state smart contract.</Alert><Block title="Riwayat Aktivitas"><div className="searchbox"><Search size={16}/><input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Cari Token ID atau hasil…"/></div><div className="table-wrap"><table><thead><tr><th>Waktu</th><th>Token ID</th><th>Hasil</th><th>Transaksi</th></tr></thead><tbody>{filtered.map(l=><tr key={l.id}><td>{formatDate(l.created_at)}</td><td>{l.token_id}</td><td>{pill(l.result)}</td><td>{l.tx_hash?<a target="_blank" rel="noreferrer" href={`https://sepolia.etherscan.io/tx/${l.tx_hash}`}>{shortTx(l.tx_hash)}</a>:'Pemeriksaan baca saja'}</td></tr>)}</tbody></table>{!filtered.length&&<p className="empty-small">Belum ada riwayat.</p>}</div></Block></>}
function SettingsPage({role,wallet,profile,logout}){return <><Title title="Pengaturan" subtitle="Preferensi dan pemeriksaan akses pengguna."/><div className="two-col"><Block title="Informasi Akun"><p>Peran database: <strong>{roles[profile?.role]||'Pratinjau'}</strong></p><p>Alamat wallet: <span className="mono">{formatAddress(wallet.address)}</span></p>{btn(logout,'Keluar Akun','button outline')}</Block><Block title="Keamanan Sistem"><p>Role admin atau petugas tidak bisa diberikan melalui tombol frontend. Gunakan Supabase Dashboard dan otorisasi on-chain.</p><a target="_blank" rel="noreferrer" href={contractExplorer}>Lihat kontrak Sepolia <ExternalLink size={14}/></a></Block></div></>}
function AIPanel({user,notice,events}) {
  const [file,setFile]=useState(null);
  const [category,setCategory]=useState('');
  const [predictedCategory,setPredictedCategory]=useState('');
  const [confidence,setConfidence]=useState(null);
  const [draft,setDraft]=useState('');
  const [facts,setFacts]=useState('');
  const [license,setLicense]=useState('');
  const [approved,setApproved]=useState(false);
  const [upload,setUpload]=useState(null);
  const [busy,setBusy]=useState(false);
  const [llmUsed,setLlmUsed]=useState(false);

  // Publikasi galeri dipisahkan dari upload IPFS. Metadata lama bisa dipilih lagi.
  const [metadataRows,setMetadataRows]=useState([]);
  const [galleryRows,setGalleryRows]=useState([]);
  const [metadataLoading,setMetadataLoading]=useState(false);
  const [metadataError,setMetadataError]=useState('');
  const [selectedMetadataId,setSelectedMetadataId]=useState('');
  const [galleryTitle,setGalleryTitle]=useState('');
  const [galleryArtist,setGalleryArtist]=useState('');
  const [galleryConsent,setGalleryConsent]=useState(false);
  const [galleryBusy,setGalleryBusy]=useState(false);
  const manuallyCorrected=React.useRef(false);
  const selectedMetadata=metadataRows.find(x=>x.id===selectedMetadataId);
  const selectedPublication=galleryRows.find(x=>x.media_metadata_id===selectedMetadataId && x.is_published);

  const token=async()=>{
    const {data,error}=await supabase.auth.getSession();
    if(error)throw error;
    if(!data.session?.access_token)throw Error('Sesi admin sudah berakhir. Masuk kembali.');
    return data.session.access_token;
  };

  async function reloadMetadata() {
    const database=mustHaveDatabase();
    setMetadataLoading(true);
    setMetadataError('');
    try {
      const recent=await checked(database.from('media_metadata')
        .select('id,category,description,license_info,media_cid,metadata_cid,metadata_uri,ai_assisted,created_at')
        .order('created_at',{ascending:false}).limit(100));
      setMetadataRows(recent||[]);
      // Kolom ini ditambahkan melalui SQL migrasi. Tanpa migrasi, tampilkan
      // keterangan, tetapi jangan hentikan fitur CNN/LLM yang sudah berjalan.
      const {data:published,error:galleryError}=await database.from('artworks')
        .select('id,media_metadata_id,is_published')
        .not('media_metadata_id','is',null);
      if(galleryError){
        setGalleryRows([]);
        setMetadataError('Fitur publikasi galeri belum aktif. Jalankan file SQL migrasi terlebih dahulu: '+galleryError.message);
      }else setGalleryRows(published||[]);
    }catch(err){setMetadataError(err.message||'Metadata gagal dimuat.');}
    finally{setMetadataLoading(false);}
  }

  useEffect(()=>{
    if(!user?.id || previewMode)return;
    void reloadMetadata();
  },[user?.id]);

  function selectImage(nextFile){
    manuallyCorrected.current=false;
    setFile(nextFile);setCategory('');setPredictedCategory('');setConfidence(null);
    setLicense('');setFacts('');setDraft('');setApproved(false);setUpload(null);setLlmUsed(false);
  }
  function selectFinalCategory(nextCategory){
    manuallyCorrected.current=true;setCategory(nextCategory);setApproved(false);
  }
  function usePredictedCategory(){
    manuallyCorrected.current=false;setCategory(predictedCategory);setApproved(false);
  }
  async function classify(){
    if(!file)throw Error('Pilih gambar dahulu.');
    const jwt=await token();const fd=new FormData();fd.append('file',file);
    const r=await fetch(`${config.aiUrl}/api/classify`,{method:'POST',headers:{Authorization:`Bearer ${jwt}`},body:fd});
    const d=await r.json();if(!r.ok)throw Error(d.detail||'AI backend gagal');
    setPredictedCategory(d.category);setConfidence(d.confidence);
    if(!manuallyCorrected.current)setCategory(d.category);
    setApproved(false);
  }
  async function draftText(){
    const jwt=await token();
    const r=await fetch(`${config.aiUrl}/api/draft`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${jwt}`},body:JSON.stringify({facts,category})});
    const d=await r.json();if(!r.ok)throw Error(d.detail||'LLM gagal');
    setDraft(d.description);setLlmUsed(true);setApproved(false);
  }
  async function publish(){
    if(!file||!category||!license.trim()||!draft.trim()||!approved)
      throw Error('Pilih gambar dan kategori, isi izin, tinjau draf dan centang persetujuan terlebih dahulu.');
    const jwt=await token();
    const form=new FormData();
    form.append('file',file);form.append('category',category);
    form.append('description',draft);form.append('license_info',license);
    form.append('source_facts',facts);form.append('ai_assisted',String(llmUsed));
    const r=await fetch(`${config.aiUrl}/api/publish`,{method:'POST',headers:{Authorization:`Bearer ${jwt}`},body:form});
    const data=await r.json();
    if(!r.ok)throw Error(data.detail||'IPFS upload gagal');
    setUpload(data);
    // Baca kembali ID metadata agar admin dapat menerbitkannya di galeri tanpa upload ulang.
    let saved;
    try{
      saved=await checked(mustHaveDatabase().from('media_metadata').insert({
        created_by:user.id,category,description:draft,license_info:license,
        media_cid:data.media_cid,metadata_cid:data.metadata_cid,
        metadata_uri:data.token_uri,ai_assisted:llmUsed
      }).select('id').single());
    }catch(err){
      throw Error('Media sudah dipin ke IPFS, tetapi pencatatan Supabase gagal: '+err.message+'. Jangan upload ulang sebelum memeriksa CID.');
    }
    setSelectedMetadataId(saved.id);setGalleryTitle('');setGalleryArtist('');setGalleryConsent(false);
    await reloadMetadata();
    notice('Metadata tersimpan di IPFS dan Supabase. Untuk muncul di galeri, lanjutkan ke langkah 3 di bawah.');
  }
  async function run(fn){
    setBusy(true);
    try{
      if(previewMode)throw Error('Konfigurasikan Supabase dahulu.');
      if(!config.aiUrl)throw Error('VITE_AI_API_URL kosong. Jalankan ai_backend dan isi .env.local.');
      await fn();
    }catch(err){notice(err.message,'error')}
    finally{setBusy(false)}
  }
  function chooseMetadata(id){
    setSelectedMetadataId(id);setGalleryTitle('');setGalleryArtist('');setGalleryConsent(false);
  }
  async function publishToGallery(){
    if(!selectedMetadata || !galleryConsent || !galleryTitle.trim() || !galleryArtist.trim()){
      notice('Pilih metadata IPFS, isi judul dan pembuat, serta setujui publikasi publik.','error');return;
    }
    setGalleryBusy(true);
    try{
      // Supabase RPC memeriksa peran admin dan membaca CID asli di database.
      // Tidak ada INSERT publik langsung ke tabel artworks.
      await checked(mustHaveDatabase().rpc('publish_ai_gallery',{
        p_metadata_id:selectedMetadataId,
        p_title:galleryTitle.trim(),
        p_artist_name:galleryArtist.trim()
      }));
      setGalleryConsent(false);
      await reloadMetadata();
      notice('Karya berhasil dipublikasikan. Pengunjung dapat membuka Galeri Pameran untuk melihatnya.');
    }catch(err){notice('Gagal memublikasikan karya: '+err.message,'error')}
    finally{setGalleryBusy(false)}
  }
  async function unpublishFromGallery(){
    if(!selectedMetadata || !selectedPublication)return;
    if(!window.confirm('Sembunyikan karya ini dari Galeri Pengunjung? Metadata di IPFS tetap ada.'))return;
    setGalleryBusy(true);
    try{
      await checked(mustHaveDatabase().rpc('unpublish_ai_gallery',{p_metadata_id:selectedMetadataId}));
      await reloadMetadata();
      notice('Karya disembunyikan dari galeri. File IPFS tidak terhapus.');
    }catch(err){notice('Gagal menyembunyikan karya: '+err.message,'error')}
    finally{setGalleryBusy(false)}
  }

  return <>
    <Title title="AI & Metadata IPFS" subtitle="Klasifikasi visual, draf LLM, tinjauan manusia, lalu publikasi media ke galeri."/>
    <Alert kind="warning">Klasifikasi CNN masih dalam mode eksperimen. Prediksi AI tidak menggantikan keputusan akhir admin dan bukan verifikasi NFT.</Alert>
    <div className="two-col">
      <Block title="1. Media dan Inferensi CNN">
        <label className="field"><span>Gambar berizin (JPG/PNG/WEBP)</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>selectImage(e.target.files?.[0]||null)} disabled={busy}/>
        </label>
        <Field label="Sumber / izin penggunaan" value={license} onChange={v=>{setLicense(v);setApproved(false)}} rows={2} placeholder="Nama pemilik, lisensi atau izin tertulis…"/>
        {btn(()=>run(classify),'Jalankan Klasifikasi CNN','button primary',busy||!file)}
        <div className="field"><span>Kategori akhir (dapat dikoreksi admin)</span>
          <select value={category} onChange={e=>selectFinalCategory(e.target.value)}>
            <option value="">Pilih kategori</option><option>Fotografi</option><option>Ilustrasi</option><option>Tipografi</option>
          </select>
        </div>
        {confidence!==null&&<p><strong>Prediksi CNN: {predictedCategory}</strong> · Confidence: {(confidence*100).toFixed(1)}%. <strong>Perlu tinjauan admin.</strong></p>}
        {predictedCategory&&category&&category!==predictedCategory&&<Alert kind="notice">Kategori akhir administrator: <strong>{category}</strong>. Prediksi AI tetap tercatat sebagai <strong>{predictedCategory}</strong>; menjalankan klasifikasi ulang tidak akan menimpa koreksi ini.</Alert>}
        {predictedCategory&&category!==predictedCategory&&btn(usePredictedCategory,'Gunakan Prediksi CNN','button outline small',busy)}
      </Block>
      <Block title="2. Draf Deskripsi LLM">
        <Field label="Fakta resmi acara / karya" value={facts} rows={5} onChange={v=>{setFacts(v);setApproved(false)}} placeholder="Hanya informasi yang dapat dibuktikan…"/>
        {btn(()=>run(draftText),'Buat Draf LLM','button outline',busy||!facts.trim())}
        <Field label="Deskripsi final (diedit admin)" value={draft} rows={7} onChange={v=>{setDraft(v);setApproved(false)}}/>
        {llmUsed&&<p className="fineprint">Deskripsi dibuat dengan bantuan LLM. Saat dipublikasikan, metadata mencatat <code>ai_assisted: true</code> meskipun telah diedit admin.</p>}
        <label className="checkbox-row"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/>Saya sudah memeriksa fakta, kategori, izin media, dan menyetujui metadata final.</label>
        {btn(()=>run(publish),'Setujui & Upload Metadata ke IPFS','button primary',busy||!approved)}
        {upload&&<Alert kind="notice">Metadata CID: <code>{upload.metadata_cid}</code><p>tokenURI: <code>{upload.token_uri}</code></p>
          <button type="button" className="button outline small" onClick={()=>copyWithFallback(upload.token_uri,'tokenURI')}>Salin tokenURI</button>
        </Alert>}
      </Block>
    </div>
    <Block title="3. Publikasi ke Galeri Pameran" description="Pilih metadata yang sudah disimpan. Tahap ini terpisah dari upload IPFS dan tidak melakukan mint NFT.">
      <Alert kind="warning">Karya yang dipublikasikan akan terlihat oleh pengunjung, dan gambar IPFS dapat diakses publik. Pastikan hak pakai, judul, pembuat, dan deskripsi sudah benar.</Alert>
      <div className="form-grid">
        <label className="field"><span>Pilih metadata yang sudah diunggah ke IPFS</span>
          <select value={selectedMetadataId} onChange={e=>chooseMetadata(e.target.value)} disabled={galleryBusy||metadataLoading}>
            <option value="">Pilih metadata dari Supabase…</option>
            {metadataRows.map(row=><option key={row.id} value={row.id}>{row.category} · {row.metadata_cid?.slice(0,14)}… · {new Date(row.created_at).toLocaleDateString('id-ID')}</option>)}
          </select>
        </label>
        <div className="field"><span>Daftar metadata</span>
          {btn(reloadMetadata,metadataLoading?'Memuat metadata…':'Perbarui Daftar Metadata','button outline',galleryBusy||metadataLoading)}
        </div>
        {selectedMetadata&&<>
          <div className="span-all"><Alert kind="notice">
            Kategori: <strong>{selectedMetadata.category}</strong> · LLM: <strong>{selectedMetadata.ai_assisted?'digunakan':'tidak tercatat'}</strong>
            <p>Deskripsi dari metadata: {selectedMetadata.description}</p>
            <p>Sumber/izin: {selectedMetadata.license_info}</p>
            {selectedPublication&&<strong>STATUS: SUDAH DIPUBLIKASIKAN</strong>}
          </Alert></div>
          <Field label="Judul karya untuk galeri" value={galleryTitle} onChange={v=>{setGalleryTitle(v);setGalleryConsent(false)}} placeholder="Contoh: Wikimania 2024 doves illustration" required/>
          <Field label="Nama pembuat / seniman" value={galleryArtist} onChange={v=>{setGalleryArtist(v);setGalleryConsent(false)}} placeholder="Contoh: Kasia Ostrowska" required/>
          <div className="span-all">
            <label className="checkbox-row"><input type="checkbox" checked={galleryConsent} onChange={e=>setGalleryConsent(e.target.checked)}/>
              Saya sudah memeriksa hak publikasi karya dan menyetujui penayangan gambar beserta informasi karya kepada pengunjung.
            </label>
            <div className="gallery-publish-actions">
              {btn(publishToGallery,galleryBusy?'Memproses…':selectedPublication?'Perbarui Publikasi Galeri':'Publikasikan ke Galeri Pengunjung','button primary',galleryBusy||!galleryConsent||!galleryTitle.trim()||!galleryArtist.trim())}
              {selectedPublication&&btn(unpublishFromGallery,'Sembunyikan dari Galeri','button outline',galleryBusy)}
            </div>
          </div>
        </>}
        {metadataError&&<div className="span-all"><Alert kind="warning">{metadataError}</Alert></div>}
        {!metadataLoading&&!metadataRows.length&&!metadataError&&<div className="span-all"><Alert>Belum ada metadata yang bisa dibaca. Lakukan upload IPFS sekali atau perbarui daftar.</Alert></div>}
      </div>
    </Block>
  </>;
}

function Scanner({onDetected, notice}) {
  const [camera, setCamera] = useState(false);
  const [manual, setManual] = useState('');
  const readerId = React.useId().replace(/:/g, '-');
  const onDetectedRef = React.useRef(onDetected);
  const noticeRef = React.useRef(notice);

  useEffect(() => { onDetectedRef.current = onDetected; }, [onDetected]);
  useEffect(() => { noticeRef.current = notice; }, [notice]);

  useEffect(() => {
    if (!camera) return;
    let active = true;
    let hasResult = false;
    const reader = new Html5Qrcode(readerId, {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      verbose: false
    });

    const startPromise = reader.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: (width, height) => {
        const size = Math.max(80, Math.min(230, width - 16, height - 16));
        return { width: size, height: size };
      }},
      (decoded) => {
        if (!active || hasResult) return;
        hasResult = true;
        setCamera(false);
        onDetectedRef.current(decoded);
      },
      () => {} // Belum ada QR pada frame kamera: normal, jangan munculkan toast.
    );

    startPromise.catch(error => {
      if (!active) return;
      noticeRef.current('Kamera QR gagal dibuka: ' +
        (error?.message || String(error)), 'error');
      setCamera(false);
    });

    return () => {
      active = false;
      // Tunggu start() selesai sebelum stop(), termasuk saat komponen unmount.
      void (async () => {
        try { await startPromise; } catch (_) { /* start gagal */ }
        try { await reader.stop(); } catch (_) { /* tidak sedang scan */ }
        try { reader.clear(); } catch (_) { /* elemen sudah hilang */ }
      })();
    };
  }, [camera, readerId]);

  return <>
    <Title title="Pemindaian Kode QR"
      subtitle="Petugas memeriksa identitas tiket menggunakan kamera atau Token ID manual." />
    <div className="two-col">
      <Block title="Kamera Pemindai">
        <div className="scanner-stage">
          {camera
            ? <div id={readerId} style={{ width: '100%', minHeight: 245 }} />
            : <QrCode size={92} />}
          <p>Posisikan QR di dalam bingkai.</p>
        </div>
        {btn(() => setCamera(value => !value),
          camera ? 'Matikan Kamera' : 'Aktifkan Kamera', 'button primary')}
      </Block>
      <Block title="Pemeriksaan Manual">
        <form onSubmit={event => { event.preventDefault(); onDetected(manual); }}>
          <Field label="Masukkan Token ID atau JSON QR"
            value={manual} onChange={setManual} required placeholder="Contoh: 1" />
          <button className="button primary" type="submit">Periksa Status Tiket</button>
        </form>
        <Alert kind="warning">
          QR saja tidak membuktikan orang yang hadir menguasai wallet pemilik.
          Periksa kepemilikan wallet secara terpisah sebelum check-in.
        </Alert>
      </Block>
    </div>
  </>;
}

function methodSafeInputLength(){return available('validateAndUseTicket')?method('validateAndUseTicket').inputs.length:0;}
// Tantangan lintas perangkat: status ditulis oleh Edge Function (backend), bukan UI.
function GateVisitorNotice({userId}) {
  const [gate,setGate]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [now,setNow]=useState(Date.now());

  useEffect(()=>{
    if(!userId||!supabase)return;
    let alive=true;
    async function reload(){
      try{
        const item=await latestVisitorGate(userId);
        if(alive){setGate(item);setError('');}
      }catch(e){if(alive)setError('Notifikasi tidak dapat dimuat: '+e.message)}
    }
    void reload();
    const channel=supabase.channel(`expo-gate-visitor-${userId}`)
      .on('postgres_changes',{
        event:'*',schema:'public',table:'gate_challenges',
        filter:`visitor_user_id=eq.${userId}`
      },()=>{void reload();})
      .subscribe();
    const interval=window.setInterval(()=>{setNow(Date.now());void reload();},15000);
    const focus=()=>{void reload()};
    window.addEventListener('focus',focus);
    return()=>{alive=false;window.clearInterval(interval);window.removeEventListener('focus',focus);void supabase.removeChannel(channel)};
  },[userId]);

  async function approve(){
    if(!gate)return;
    setBusy(true);setError('');
    try{
      if(Date.now()>=Date.parse(gate.expires_at))throw Error('Tantangan kedaluwarsa. Minta Petugas scan ulang.');
      const signed=await signMessageAsWallet(gate.message,gate.owner_wallet);
      await gateInvoke('sign',{gateId:gate.id,signature:signed.signature});
      setGate(old=>old?.id===gate.id?{...old,status:'verified'}:old);
    }catch(e){setError(e.message||String(e))}
    finally{setBusy(false)}
  }
  if(!gate&&!error)return null;
  const remaining=gate?Math.max(0,Math.ceil((Date.parse(gate.expires_at)-now)/1000)):0;
  return <Block title="Notifikasi Verifikasi Tiket" description="Permintaan Petugas akan muncul otomatis saat akun Pengunjung membuka website.">
    {gate&&<>
      <Alert kind={remaining===0?'error':'notice'}>
        <strong>Petugas meminta verifikasi NFT #{gate.token_id}.</strong><br/>
        {gate.status==='verified'?'Tanda tangan berhasil divalidasi di server. Petugas dapat memproses check-in.':
          remaining===0?'Tantangan sudah kedaluwarsa. Minta Petugas membuat tantangan baru.':
          `Berlaku ${Math.floor(remaining/60)} menit ${String(remaining%60).padStart(2,'0')} detik lagi.`}
      </Alert>
      {gate.status==='pending'&&remaining>0&&
        <button className="button primary" type="button" disabled={busy} onClick={approve}>
          <Wallet size={16}/>{busy?'Menunggu MetaMask…':'Verifikasi dengan MetaMask'}
        </button>}
      <p className="fineprint">Tanda tangan pesan tidak memerlukan gas. Hanya setujui permintaan saat Anda benar-benar berada di meja Petugas.</p>
    </>}
    {error&&<Alert kind="error">{error}</Alert>}
  </Block>;
}

function StaffVerification({ticket,onReset,confirm,waiting,onProof,staffUserId,staffWalletAddress}) {
  const [gate,setGate]=useState(null);
  const [signature,setSignature]=useState('');
  const [manual,setManual]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [now,setNow]=useState(Date.now());
  const autoStarted=React.useRef('');
  const tokenId=ticket?.tokenId;
  const owner=ticket?.owner;
  const invalid=!ticket||ticket.error||ticket.used!==false;

  const createChallenge=useCallback(async()=>{
    if(!tokenId||!staffUserId||!staffWalletAddress) {
      setError('Hubungkan wallet Petugas ke Sepolia melalui Connect Wallet di kanan atas.');
      return;
    }
    setBusy(true);setError('');setGate(null);onProof(null);
    try {
      const nonce=generateChallengeNonce();
      const issuedAt=new Date().toISOString();
      const wallet=staffWalletAddress.toLowerCase();
      const staffMessage=`Informatics Expo 2026 Staff Gate\nAccount: ${staffUserId}\nContract: ${config.contractAddress.toLowerCase()}\nToken: ${tokenId}\nStaff Wallet: ${wallet}\nNonce: ${nonce}\nIssued: ${issuedAt}`;
      // MetaMask meminta satu tanda tangan dari Petugas untuk otorisasi permintaan.
      // Ini bukan transaksi dan tidak memerlukan SepoliaETH.
      const signed=await signMessageAsWallet(staffMessage,wallet);
      const result=await gateInvoke('create',{
        tokenId, staffAddress:signed.address, staffSignature:signed.signature, nonce, issuedAt
      });
      setGate(result.gate);
    }catch(e){setError(e.message||String(e))}
    finally{setBusy(false)}
  },[tokenId,staffUserId,staffWalletAddress,onProof]);

  // Setelah QR ditemukan, minta tantangan otomatis.
  // Tidak mengulang tanda tangan setiap kali React me-render.
  useEffect(()=>{
    if(invalid||!staffWalletAddress)return;
    const key=`${tokenId}:${staffWalletAddress.toLowerCase()}`;
    if(autoStarted.current===key)return;
    autoStarted.current=key;
    void createChallenge();
  },[invalid,tokenId,staffWalletAddress,createChallenge]);

  useEffect(()=>{
    if(!gate?.id||!supabase)return;
    let alive=true;
    async function reload(){
      try {
        const current=await getStaffGate(gate.id);
        if(alive&&current)setGate(current);
      }catch(e){if(alive)setError('Pembaruan status gagal: '+e.message)}
    }
    const channel=supabase.channel(`expo-gate-staff-${gate.id}`)
      .on('postgres_changes',{
        event:'UPDATE',schema:'public',table:'gate_challenges',filter:`id=eq.${gate.id}`
      },()=>{void reload()})
      .subscribe();
    const interval=window.setInterval(()=>{setNow(Date.now());void reload();},12000);
    const focus=()=>{void reload()};
    window.addEventListener('focus',focus);
    void reload();
    return()=>{alive=false;window.clearInterval(interval);window.removeEventListener('focus',focus);void supabase.removeChannel(channel)};
  },[gate?.id]);

  const notExpired=!!gate&&now<Date.parse(gate.expires_at);
  const proof=!!gate&&gate.status==='verified'&&notExpired;
  useEffect(()=>{
    if(proof){onProof({tokenId,gateId:gate.id,expires:gate.expires_at,signer:owner,staffWallet:staffWalletAddress});}
    else onProof(null);
  },[proof,gate?.id,gate?.expires_at,tokenId,owner,staffWalletAddress,onProof]);

  async function verifyManual(){
    if(!gate?.id)return;
    setBusy(true);setError('');
    try{
      // Bahkan mode manual tetap diverifikasi oleh backend terhadap ownerOf.
      await gateInvoke('sign',{gateId:gate.id,signature:signature.trim()});
      const current=await getStaffGate(gate.id);
      setGate(current);
    }catch(e){setError(e.message||String(e))}
    finally{setBusy(false)}
  }
  const remaining=gate?Math.max(0,Math.ceil((Date.parse(gate.expires_at)-now)/1000)):0;
  if(!ticket)return <Alert>Tidak ada tiket yang sedang diperiksa.</Alert>;
  return <>
    <Title title={ticket.error?'Tiket Tidak Ditemukan':ticket.used?'Tiket Sudah Digunakan':'Pemeriksaan Tiket'}
      subtitle="Status NFT di Sepolia, tanda tangan diperiksa server, check-in dilakukan Petugas."/>
    <Block title="Informasi Tiket NFT">
      <div className="result-card">
        <span className={`result-icon ${invalid?'negative':'positive'}`}>{invalid?'!':'✓'}</span>
        <h2>{ticket.error?'Tidak ditemukan':ticket.used?'Sudah digunakan':'Tiket ditemukan'}</h2>
        {ticket.error?<p>{ticket.error}</p>:<>
          <p>Token ID: <strong>{ticket.tokenId}</strong></p>
          <p>Pemilik: <code>{ticket.owner}</code></p>
          <p>Status: {ticket.used===null?'Tidak dapat dibaca':ticket.used?'used = true':'used = false'}</p>
        </>}
        {invalid?<Alert kind="error">Jangan izinkan masuk.</Alert>:
          <Alert>Periksa kehadiran Pengunjung di depan meja sebelum menyelesaikan check-in.</Alert>}
      </div>
    </Block>
    {!invalid&&<Block title="Verifikasi Otomatis Antarperangkat (5 menit)"
      description="Setelah scan, MetaMask Petugas meminta tanda tangan otorisasi. Notifikasi muncul di akun Pengunjung yang sedang terbuka.">
      {!staffWalletAddress&&<Alert kind="warning">Wallet Petugas belum terhubung. Klik Connect Wallet di kanan atas.</Alert>}
      {busy&&<Alert>Memproses permintaan keamanan…</Alert>}
      {gate&&<>
        <Alert kind={proof?'notice':remaining===0?'error':'notice'}>
          <strong>{proof?'Signature pemilik NFT berhasil diverifikasi oleh backend.':
            gate.status==='pending'&&remaining>0?'Menunggu Pengunjung menyetujui tanda tangan MetaMask.':
            `Status permintaan: ${gate.status}`}</strong><br/>
          Sisa waktu: {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}
        </Alert>
        <button type="button" className="button outline small"
          onClick={async()=>{try{setGate(await getStaffGate(gate.id))}catch(e){setError(e.message)}}}>
          <RefreshCw size={15}/> Perbarui Status
        </button>
        <button type="button" className="button outline small" onClick={()=>setManual(v=>!v)}>
          {manual?'Tutup Cara Manual':'Cadangan: Salin / Tempel Manual'}
        </button>
        {manual&&<>
          <Alert>Jika Realtime tidak terhubung, salin tantangan berikut ke Pengunjung. Pengunjung dapat menandatanganinya pada Detail Tiket. Tempel signature hasilnya di sini.</Alert>
          <Field label="Tantangan (dibuat oleh backend)" rows={5} value={gate.message} onChange={()=>{}}/>
          {btn(()=>copyWithFallback(gate.message,'tantangan'),'Salin Tantangan','button outline small')}
          <Field label="Signature dari Pengunjung" rows={3} value={signature} onChange={setSignature}/>
          <button type="button" className="button outline small" disabled={!signature.trim()||busy||remaining===0||proof} onClick={verifyManual}>Verifikasi Signature di Backend</button>
        </>}
      </>}
      {error&&<Alert kind="error">{error}</Alert>}
      <button type="button" className="button outline" disabled={!staffWalletAddress||busy}
        onClick={()=>{autoStarted.current='';void createChallenge()}}>
        {gate?'Ulangi / Perbarui Tantangan':'Kirim Tantangan ke Pengunjung'}
      </button>
      {methodSafeInputLength()===1?
        <button type="button" className="button primary" disabled={waiting||busy||!proof}
          onClick={()=>confirm(proof)}>
          Tandai Tiket Digunakan
        </button>:
        <Alert kind="warning">Fungsi validateAndUseTicket tidak cocok dengan ABI. Check-in dinonaktifkan.</Alert>}
    </Block>}
    {btn(onReset,'Periksa Tiket Berikutnya','button outline')}
  </>;
}

export default function App(){
 const [session,setSession]=useState(null),[user,setUser]=useState(null),[profile,setProfile]=useState(null),[role,setRole]=useState(()=>{const requested=new URLSearchParams(window.location.search).get('role');return Object.prototype.hasOwnProperty.call(roles,requested)?requested:'visitor'}),[view,setView]=useState('home'),[selectedEvent,setSelectedEvent]=useState(null),[events,setEvents]=useState(previewMode?previewEvents:[]),[tickets,setTickets]=useState([]),[requests,setRequests]=useState([]),[linkedAddresses,setLinkedAddresses]=useState([]),[logs,setLogs]=useState([]),[wallet,setWallet]=useState({address:'',verified:false}),[ticket,setTicket]=useState(null),[toast,setToast]=useState(null),[busy,setBusy]=useState(false),[drawer,setDrawer]=useState(false),[aiNotice,setAiNotice]=useState(false),[gateProof,setGateProof]=useState(null),[demoSession,setDemoSession]=useState(false),[recoveryMode,setRecoveryMode]=useState(()=>new URLSearchParams(window.location.search).get('password_reset')==='1');
 const notice=useCallback((message,kind='notice')=>{setToast({message,kind});},[]);
 const navigate=useCallback((newView,selected)=>{
  // Catat menu terakhir hanya untuk halaman navigasi yang sah bagi role saat ini.
  if (user?.id && navs[role]?.some(([page]) => page === newView)) {
   try { window.sessionStorage.setItem(`informatics-expo:last-view:${user.id}`,newView); }
   catch (err) { console.warn('Halaman terakhir tidak dapat disimpan:', err); }
  }
  setView(newView);setSelectedEvent(selected||null);setDrawer(false);
  window.scrollTo({top:0,behavior:'smooth'});
 },[user?.id,role]);
 const refresh=useCallback(async (r=profile?.role||role)=>{
    if(previewMode){setEvents(previewEvents);setTickets([]);setRequests([]);setLinkedAddresses([]);setLogs([]);return;}
    try{
      setEvents(await loadEvents(r==='admin'));
      if(!user?.id){setTickets([]);setRequests([]);setLinkedAddresses([]);return;}
      const addresses=await loadVerifiedWallets(user.id);
      setLinkedAddresses(addresses);
      setWallet(w=>({...w,verified:!!w.address&&addresses.includes(w.address.toLowerCase())}));
      setTickets(r==='admin'?await loadTickets():r==='visitor'?await loadMyTickets(addresses):[]);
      setRequests(r==='admin'||r==='visitor'?await loadTicketRequests(r==='admin',user.id):[]);
      if(r==='staff'||r==='admin')setLogs(await loadLogs());
    }catch(e){notice('Pengambilan data: '+e.message,'error')}
  },[role,profile?.role,user?.id,notice]);
 useEffect(()=>{if(!supabase)return;let active=true;supabase.auth.getSession().then(async ({data})=>{if(!active)return;setSession(data.session);setUser(data.session?.user||null)});const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{if(event==='PASSWORD_RECOVERY')setRecoveryMode(true);setSession(next);setUser(next?.user||null)});return()=>{active=false;subscription.unsubscribe()}},[]);
 useEffect(()=>{
  if (recoveryMode) return;
  if (!user?.id || previewMode) { setProfile(null); return; }
  let cancelled = false;
  getProfile(user).then(p=>{
   if (cancelled) return;
   const actualRole = p?.role || 'visitor';
   let savedView = null;
   try { savedView = window.sessionStorage.getItem(`informatics-expo:last-view:${user.id}`); }
   catch (err) { console.warn('Halaman terakhir tidak dapat dibaca:', err); }
   // Jangan pernah menerima menu role lain dari penyimpanan browser.
   const safeView = navs[actualRole]?.some(([page]) => page === savedView)
    ? savedView : previewRoleStart[actualRole];
   setProfile(p);setRole(actualRole);setView(safeView);
  }).catch(e=>{if(!cancelled)notice('Profil gagal dibaca: '+e.message,'error')});
  return ()=>{cancelled = true};
 // Bergantung pada ID, bukan object user: refresh token tidak boleh mereset halaman.
 },[user?.id,notice,recoveryMode]);
 useEffect(()=>{refresh()},[refresh]);
 useEffect(()=>{if(!window.ethereum)return;const acc=(a)=>setWallet(w=>({...w,address:a[0]||'',verified:false}));const network=()=>{notice('Jaringan MetaMask berubah. Pastikan Sepolia aktif.','warning');setTicket(null)};window.ethereum.on?.('accountsChanged',acc);window.ethereum.on?.('chainChanged',network);return()=>{window.ethereum?.removeListener?.('accountsChanged',acc);window.ethereum?.removeListener?.('chainChanged',network)}},[notice]);
 const preview=previewMode;
 // Halaman login boleh dipilih sebelum autentikasi.
 // Hak akses sesungguhnya tetap berasal dari profil Supabase dan kontrak.
 const changePreviewRole=useCallback((nextRole)=>{
  if(!Object.prototype.hasOwnProperty.call(roles,nextRole) || (!previewMode && user))return;
  setRole(nextRole);
  const url = new URL(window.location.href); url.searchParams.set('role',nextRole); window.history.replaceState({},'',url);
  setDemoSession(false);
  setView(previewRoleStart[nextRole]);
  setSelectedEvent(null);
  setTicket(null);
  setGateProof(null);
  setDrawer(false);
  setToast(null);
  window.scrollTo({top:0,behavior:'smooth'});
 },[user]);
 useEffect(()=>{
  if(!previewMode)return;
  const onKeyDown=(event)=>{
   if(event.ctrlKey||event.metaKey||event.altKey)return;
   const target=event.target;
   if(target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(target?.tagName))return;
   const nextRole=({'1':'visitor','2':'admin','3':'staff'})[event.key];
   if(nextRole){event.preventDefault();changePreviewRole(nextRole);}
  };
  window.addEventListener('keydown',onKeyDown);
  return ()=>window.removeEventListener('keydown',onKeyDown);
 },[changePreviewRole]);
 async function submitAuth({register,email,password,name}){
 if(preview){
   if(register)return notice('Pendaftaran hanya bisa disimpan setelah Supabase dikonfigurasi.','warning');
   if(!email?.trim()||!password?.trim())return notice('Masukkan email dan kata sandi untuk mencoba pratinjau.','warning');
   setDemoSession(true);setView(previewRoleStart[role]);
   return notice('MODE DEMO: dashboard contoh dibuka. Email dan password tidak diverifikasi; akses asli memerlukan Supabase.','warning');
 }
 setBusy(true);
 try{
   const r=register?await 
supabase.auth.signUp({
  email,
  password,
  options: {
    data: {
      full_name: name
    },
    emailRedirectTo: window.location.origin + '/'
  }
})
:await supabase.auth.signInWithPassword({email,password});
   if(r.error)throw r.error;
   if(register){notice('Pendaftaran dikirim. Periksa email konfirmasi sebelum masuk.');return}
   const actual=await getProfile(r.data.user);
   if(actual?.role!==role){await supabase.auth.signOut();setUser(null);setProfile(null);throw Error('Akun ini tidak memiliki hak akses untuk halaman '+roles[role]+'.')}
   setProfile(actual);setRole(actual.role);setView(previewRoleStart[actual.role]);
   notice('Login berhasil sebagai '+roles[actual.role]+'.');
 }catch(e){notice(e.message,'error')}finally{setBusy(false)}
}
 async function sendRecovery(email,requestedRole){
   if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Masukkan alamat email yang valid.');
   if(!supabase)throw Error('Supabase belum dikonfigurasi. Email pemulihan belum bisa dikirim.');
   setBusy(true);
   try{
     // Setiap peran diarahkan kembali ke halaman login yang benar.
     const target=new URL(window.location.pathname,window.location.origin);
     target.searchParams.set('role',requestedRole);
     target.searchParams.set('password_reset','1');
     const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:target.toString()});
     if(error)throw error;
     // Jangan mengungkapkan apakah email terdaftar.
     return 'Jika email terdaftar, tautan pemulihan akan dikirim. Periksa Kotak Masuk dan Spam.';
   }finally{setBusy(false)}
 }
 async function savePassword(newPassword){
   if(!supabase)throw Error('Supabase belum dikonfigurasi.');
   if(!recoveryMode)throw Error('Silakan buka tautan pemulihan kata sandi dari email terlebih dahulu.');
   setBusy(true);
   try{
     const {data,error:sessionError}=await supabase.auth.getSession();
     if(sessionError)throw sessionError;
     if(!data.session)throw Error('Tautan pemulihan tidak valid atau kedaluwarsa. Minta tautan baru.');
     const {error}=await supabase.auth.updateUser({password:newPassword});
     if(error)throw error;
     await supabase.auth.signOut();
     setSession(null);setUser(null);setProfile(null);setDemoSession(false);
     setRecoveryMode(false);
     const current=new URL(window.location.href);
     current.searchParams.delete('password_reset');
     window.history.replaceState({},'',current.pathname+current.search);
     notice('Kata sandi berhasil diubah. Silakan masuk kembali menggunakan kata sandi baru.');
   }finally{setBusy(false)}
 }
 async function cancelRecovery(){
   try{if(supabase)await supabase.auth.signOut()}catch(e){console.warn('Sesi pemulihan tidak bisa ditutup:',e)}
   setRecoveryMode(false);setSession(null);setUser(null);setProfile(null);setDemoSession(false);
   const current=new URL(window.location.href);
   current.searchParams.delete('password_reset');
   window.history.replaceState({},'',current.pathname+current.search);
 }
 async function logout(){
  // Bersihkan draf lokal serta menu terakhir saat logout agar tak tersisa di komputer bersama.
  if (user?.id) {
   try {
    window.sessionStorage.removeItem(`informatics-expo:last-view:${user.id}`);
    window.sessionStorage.removeItem(`informatics-expo:admin-event-draft:${user.id}`);
   } catch (err) { console.warn('Penyimpanan sesi tidak dapat dibersihkan:', err); }
  }
  setDemoSession(false);
  if(supabase){await supabase.auth.signOut();setUser(null);setProfile(null)}
  setWallet({address:'',verified:false});setLinkedAddresses([]);setRequests([]);setTickets([]);setTicket(null);setView('home');
  notice('Sesi aplikasi berakhir. Wallet masih dapat terhubung secara terpisah di ekstensi MetaMask.');
 }
 async function connect(){setBusy(true);try{let w=await connectWallet();const verified=linkedAddresses.includes(w.address.toLowerCase());setWallet({address:w.address,verified});notice(verified?'Wallet terverifikasi berhasil terhubung.':'Wallet terhubung ke Sepolia. Kaitkan ke akun dengan tanda tangan.')}catch(e){notice(e.shortMessage||e.message,'error')}finally{setBusy(false)}}
 async function linkWallet(){try{
    if(!user)throw Error('Login Supabase dahulu.');
    if(!wallet.address)throw Error('Hubungkan wallet.');
    const session=(await supabase.auth.getSession()).data.session;
    if(!session)throw Error('Sesi login habis.');
    let resp=await supabase.functions.invoke('link-wallet',{body:{step:'challenge',address:wallet.address}});
    if(resp.error)throw resp.error;
    if(!resp.data?.message)throw Error('Edge Function tidak mengembalikan pesan challenge.');
    const signed=await signMessageAsWallet(resp.data.message);
    if(signed.address.toLowerCase()!==wallet.address.toLowerCase())throw Error('Akun MetaMask berubah. Hubungkan ulang wallet yang benar.');
    resp=await supabase.functions.invoke('link-wallet',{body:{step:'verify',address:wallet.address,signature:signed.signature}});
    if(resp.error)throw resp.error;
    setWallet(w=>({...w,verified:true}));
    notice('Wallet berhasil diverifikasi dan dikaitkan dengan akun.');
    await refresh();
  }catch(e){notice(e.message,'error')}}
  async function submitTicketRequest(eventId){
    try {
      if(!user?.id||profile?.role!=='visitor')throw Error('Hanya akun Pengunjung dapat meminta tiket.');
      if(!wallet.address||!linkedAddresses.includes(wallet.address.toLowerCase()))throw Error('Hubungkan dan verifikasi wallet Pengunjung terlebih dahulu.');
      if(requests.some(r=>r.event_id===eventId))throw Error('Permintaan untuk acara ini sudah pernah diajukan.');
      const event=events.find(e=>e.id===eventId&&e.status==='published'&&e.chain_event_id!=null);
      if(!event)throw Error('Pilih acara yang telah dipublikasikan di blockchain.');
      if(tickets.some(t=>t.event_id===eventId))throw Error('Akun ini sudah memiliki tiket untuk acara tersebut.');
      await createTicketRequest(eventId,user.id,wallet.address);
      notice('Permintaan tiket terkirim. Admin sekarang dapat melihat wallet penerima secara otomatis.');
      await refresh();
    }catch(e){notice('Gagal meminta tiket: '+e.message,'error')}
  }
 async function onSave(values){try{let p=await upsertProfile(user,values);setProfile(p);notice('Profil tersimpan di Supabase.')}catch(e){notice(e.message,'error')}}
 async function lookup(id){setBusy(true);try{let cleaned=id;if(typeof id==='string'&&id.trim().startsWith('{')){let obj=JSON.parse(id);if(obj.chainId!==11155111||obj.contract?.toLowerCase()!==config.contractAddress.toLowerCase())throw Error('QR dari kontrak atau jaringan yang berbeda.');cleaned=String(obj.tokenId)}const result=await readTicket(cleaned);
    if(roleToUse==='visitor' && (!result.owner||!linkedAddresses.includes(result.owner.toLowerCase())))throw Error('NFT ini tidak dimiliki oleh wallet terverifikasi pada akun Anda.');
    setGateProof(null);setTicket(result);navigate(roleToUse==='staff'?'verification':'ticket-detail');}catch(e){const msg=e.message||'Pemeriksaan gagal';if(/tidak ditemukan/i.test(msg)){setTicket({tokenId:String(id),error:msg});if(role==='staff')navigate('verification');else notice(msg,'error')}else notice('Tidak bisa memverifikasi on-chain: '+msg,'error')}finally{setBusy(false)}}
 async function confirmUse(proven){
    if(!proven||!gateProof?.gateId||gateProof.tokenId!==ticket?.tokenId||Date.now()>=Date.parse(gateProof.expires))
      return notice('Bukti wallet tidak valid atau kedaluwarsa.','error');
    if(!ticket||ticket.used!==false)return notice('Tiket belum valid untuk check-in.','error');
    if(preview)return notice('Tidak ada transaksi pada mode pratinjau.','error');
    setBusy(true);
    try {
      // Keputusan final berasal dari backend yang memeriksa signature EIP-191 & on-chain NFT.
      const checkedGate=await gateInvoke('check',{gateId:gateProof.gateId});
      if(checkedGate.tokenId!==String(ticket.tokenId))throw Error('Token ID tantangan dan tiket berbeda.');
      const active=await connectWallet();
      if(active.address.toLowerCase()!==checkedGate.staffWallet?.toLowerCase())
        throw Error('Wallet MetaMask Petugas berubah. Pilih wallet verifier yang digunakan saat tantangan dibuat.');
      if(!(await isVerifier(active.address)))throw Error('Wallet Petugas tidak terdaftar pada kontrak.');
      const reread=await readTicket(ticket.tokenId);
      if(reread.used!==false||reread.owner?.toLowerCase()!==ticket.owner?.toLowerCase())
        throw Error('Tiket telah digunakan atau pemilik NFT berubah.');
      if(!available('validateAndUseTicket')||method('validateAndUseTicket').inputs.length!==1)
        throw Error('ABI validateAndUseTicket tidak sesuai.');
      const tx=await callWrite('validateAndUseTicket',[ticket.tokenId]);
      // Jika transaksi berhasil tetapi sinkronisasi gagal, jangan ulangi transaksi NFT!
      const verified=await readTicket(ticket.tokenId);
      setTicket(verified);
      if(verified.used!==true)notice('Tx terkonfirmasi; verifikasi ulang status used di Sepolia. Hash: '+tx.hash,'warning');
      else notice('Check-in NFT berhasil. Tx: '+tx.hash);
      try {await gateInvoke('complete',{gateId:gateProof.gateId,txHash:tx.hash})}
      catch(err){notice('Check-in on-chain berhasil, tetapi penyelesaian notifikasi gagal. JANGAN transaksi ulang. Hash: '+tx.hash+'; '+err.message,'warning')}
      try {await checked(mustHaveDatabase().from('verification_logs').insert({staff_id:user.id,token_id:ticket.tokenId,result:'Digunakan',tx_hash:tx.hash}))}
      catch(err){notice('Check-in berhasil, log database gagal: '+err.message,'warning')}
      setGateProof(null);
      await refresh();
    }catch(e){notice(e.shortMessage||e.message,'error')}
    finally{setBusy(false)}
  }

 
const roleToUse = preview
  ? role
  : (profile?.role === 'admin' ||
     profile?.role === 'staff'
      ? profile.role
      : 'visitor');

 const authorized=!preview&&!!user;
 const accessView=useMemo(()=>{if(roleToUse==='admin'&&['home','events','tickets','wallet','profile'].includes(view))return 'dashboard';if(roleToUse==='staff'&&['home','events','tickets','wallet','profile'].includes(view))return 'scan';if(roleToUse==='visitor'&&navs.admin.some(([v])=>v===view))return 'home';if(roleToUse==='visitor'&&navs.staff.some(([v])=>v===view))return 'home';return view},[roleToUse,view]);
 let page;
 if(roleToUse==='visitor')switch(accessView){case 'home':page=<VisitorHome events={events} navigate={navigate}/>;break;case 'events':page=<EventsPage events={events} navigate={navigate} selectedId={selectedEvent}/>;break;case 'gallery':page=<GalleryPage supabase={supabase}/>;break;case 'wallet':page=<WalletPage wallet={wallet} connect={connect} link={linkWallet} linkedAddresses={linkedAddresses}/>;break;case 'tickets':page=<TicketsPage tickets={tickets} tokenLookup={lookup} mode={preview} events={events} requests={requests} linkedAddresses={linkedAddresses} wallet={wallet} connect={connect} link={linkWallet} submitRequest={submitTicketRequest} selectedEventId={selectedEvent} refresh={refresh}/>;break;case 'ticket-detail':page=<TicketDetail ticket={ticket} onBack={()=>navigate('tickets')}/>;break;default:page=<ProfilePage user={user} profile={profile} onSave={onSave} logout={logout}/>}
 else if(roleToUse==='admin')switch(accessView){case 'dashboard':page=<Dashboard events={events} tickets={tickets} logs={logs} navigate={navigate}/>;break;case 'events-admin':page=<AdminEvents key={user?.id || 'no-user'} userId={user?.id} events={events} refresh={refresh} notice={notice}/>;break;case 'mint':page=<AdminMint events={events} refresh={refresh} notice={notice} requests={requests}/>;break;case 'staff':page=<StaffWallets notice={notice}/>;break;case 'stats':page=<Analytics events={events} tickets={tickets} logs={logs}/>;break;case 'ai':page=<AIPanel events={events} user={user} notice={notice}/>;break;case 'gallery-preview':page=<GalleryPage supabase={supabase} preview/>;break;default:page=<SettingsPage role={role} profile={profile} wallet={wallet} logout={logout}/>}
 else switch(accessView){case 'scan':page=<Scanner onDetected={lookup} notice={notice}/>;break;case 'verification':page=<StaffVerification ticket={ticket} onReset={()=>{setGateProof(null);navigate('scan')}} confirm={confirmUse} onProof={setGateProof} waiting={busy} staffUserId={user?.id} staffWalletAddress={wallet.address}/>;break;case 'history':page=<Analytics events={events} tickets={tickets} logs={logs}/>;break;default:page=<SettingsPage role={role} profile={profile} wallet={wallet} logout={logout}/>}
 if(recoveryMode||(preview&&!demoSession)||(!preview&&(!user||!profile)))return <><AuthScreen submit={submitAuth} sendRecovery={sendRecovery} savePassword={savePassword} loading={busy} role={role} onChangeRole={changePreviewRole} onWallet={connect} recoveryMode={recoveryMode} onCancelRecovery={cancelRecovery}/>{toast&&<div role="alert" className={`toast ${toast.kind}`} onClick={()=>setToast(null)}>{toast.message} <X size={15}/></div>}</>;
 return <div className="shell"><Sidebar role={role} view={accessView} navigate={navigate} close={()=>setDrawer(false)}/>{drawer&&<div className="drawer-shade"><Sidebar role={role} view={accessView} navigate={navigate} close={()=>setDrawer(false)}/><button className="drawer-dismiss" onClick={()=>setDrawer(false)}>Tutup</button></div>}<div className="main-area"><header className="topbar"><button className="hamburger" onClick={()=>setDrawer(true)} aria-label="Buka menu"><Menu/></button><span className="breadcrumb">Informatics Expo 2026 <span> / </span> {roles[role]}</span><div className="top-actions">{wallet.address?<span className="wallet-chip"><Wallet size={15}/>{formatAddress(wallet.address)}</span>:btn(connect,<><Wallet size={16}/> Connect Wallet</>,'button outline small',busy)}<div className="user-chip"><UserRound size={17}/>{user?.email?.split('@')[0]||'Pratinjau'}</div></div></header><main className="page"><ModeWarning wallet={wallet} profile={profile}/>{roleToUse==='visitor'&&user?.id&&!preview&&<GateVisitorNotice userId={user.id}/>} {page}</main><footer className="main-footer"><span>© 2026 Informatics Expo • POLNES</span><span>Ethereum Sepolia Testnet • ERC-721</span></footer></div>{toast&&<div role="alert" className={`toast ${toast.kind}`} onClick={()=>setToast(null)}>{toast.message}<X size={17}/></div>}</div>;
}
