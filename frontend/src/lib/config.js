export const config = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL?.trim() || '',
  supabaseKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || '',
  contractAddress: import.meta.env.VITE_CONTRACT_ADDRESS?.trim() || '0xbD5e16d7Fe103a624d6426FA42F44BaaF5553227',
  aiUrl: import.meta.env.VITE_AI_API_URL?.trim() || '',
  chainId: 11155111,
};
export const previewMode = !config.supabaseUrl || !config.supabaseKey;
export const contractExplorer = `https://sepolia.etherscan.io/address/${config.contractAddress}`;
export function formatAddress(v=''){return v ? `${v.slice(0,6)}...${v.slice(-4)}` : 'Belum terhubung';}
export function formatDate(v){if(!v) return 'Belum dijadwalkan';try{return new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Makassar'}).format(new Date(v))+' WITA'}catch{return v;}}
export function shortTx(hash=''){return hash ? `${hash.slice(0,10)}…${hash.slice(-6)}` : '-'}
export function toText(x){ if(x === null || x === undefined) return '-'; if(typeof x==='bigint')return x.toString(); if(Array.isArray(x))return x.map(toText).join(' / '); if(typeof x==='object') return JSON.stringify(x,(k,v)=>typeof v === 'bigint'?v.toString():v);return String(x); }
