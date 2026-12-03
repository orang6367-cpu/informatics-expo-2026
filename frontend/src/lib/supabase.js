import { createClient } from '@supabase/supabase-js';
import { config, previewMode } from './config.js';
export const supabase = previewMode ? null : createClient(config.supabaseUrl, config.supabaseKey, {
  auth: {autoRefreshToken:true,persistSession:true,detectSessionInUrl:true}
});
export function mustHaveDatabase(){if(!supabase)throw new Error('Database belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY pada .env.local.');return supabase;}
export async function checked(query){const {data,error}=await query;if(error)throw error;return data;}
export async function getProfile(user){if(!user) return null;return await checked(mustHaveDatabase().from('profiles').select('id,full_name,phone,role').eq('id',user.id).single());}
export async function loadEvents(includeDraft=false){const q=mustHaveDatabase().from('events').select('*').order('start_at',{ascending:true});return await checked(includeDraft?q:q.eq('status','published'));}
export async function loadTickets(){return await checked(mustHaveDatabase().from('tickets').select('*,events(name,location,start_at,category)').order('created_at',{ascending:false}));}
export async function loadStaff(){return await checked(mustHaveDatabase().from('profiles').select('id,full_name,role').eq('role','staff'));}
export async function loadLogs(){return await checked(mustHaveDatabase().from('verification_logs').select('*,profiles!verification_logs_staff_id_fkey(full_name)').order('created_at',{ascending:false}).limit(150));}
export async function upsertProfile(user, changes){return await checked(mustHaveDatabase().from('profiles').update(changes).eq('id',user.id).select('id,full_name,phone,role').single());}


// Hanya wallet yang telah dibuktikan lewat Edge Function link-wallet.
export async function loadVerifiedWallets(userId) {
  if (!userId) return [];
  const rows = await checked(mustHaveDatabase().from('wallets')
    .select('address,verified').eq('user_id', userId).eq('verified', true));
  return [...new Set((rows || []).map(x => String(x.address || '').toLowerCase()).filter(Boolean))];
}

export async function loadMyTickets(addresses) {
  if (!addresses?.length) return [];
  return await checked(mustHaveDatabase().from('tickets')
    .select('*,events(name,location,start_at,category)')
    .in('recipient_wallet', addresses)
    .order('created_at', { ascending: false }));
}

export async function loadTicketRequests(isAdmin, userId) {
  if (!userId) return [];
  let query = mustHaveDatabase().from('ticket_requests')
    .select('id,event_id,user_id,wallet_address,status,token_id,mint_tx,created_at,events(name,start_at,chain_event_id)')
    .order('created_at', { ascending: false });
  if (!isAdmin) query = query.eq('user_id', userId);
  return await checked(query);
}

export async function createTicketRequest(eventId, userId, walletAddress) {
  return await checked(mustHaveDatabase().from('ticket_requests').insert({
    event_id: eventId, user_id: userId, wallet_address: walletAddress.toLowerCase()
  }).select('id,event_id,status,wallet_address').single());
}

export async function markTicketRequestMinted(id, tokenId, mintTx) {
  const result = await checked(mustHaveDatabase().from('ticket_requests')
    .update({status:'minted',token_id:String(tokenId),mint_tx:mintTx})
    .eq('id',id).eq('status','pending').select('id,status').single());
  return result;
}
