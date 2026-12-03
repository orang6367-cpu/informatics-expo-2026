// Semua perubahan status tantangan dilakukan lewat Edge Function, tidak dari browser.
import { supabase } from './supabase';

export async function gateInvoke(action, payload = {}) {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await supabase.functions.invoke('gate-verification', {
    body: { action, ...payload },
  });
  if (error) {
    let message = error.message || 'Permintaan verifikasi gagal.';
    if (error.context && typeof error.context.json === 'function') {
      try {
        const body = await error.context.json();
        if (body?.error) message = body.error;
      } catch { /* detail respons tidak tersedia */ }
    }
    throw new Error(message);
  }
  if (!data?.ok) throw new Error(data?.error || 'Permintaan belum berhasil.');
  return data;
}

export async function latestVisitorGate(userId) {
  if (!userId || !supabase) return null;
  const { data, error } = await supabase.from('gate_challenges')
    .select('id,token_id,owner_wallet,message,status,expires_at,created_at,staff_id')
    .eq('visitor_user_id', userId)
    .in('status', ['pending','verified'])
    .gt('expires_at', new Date().toISOString())
    .order('created_at', {ascending:false}).limit(1).maybeSingle();
  if (error) throw error;
  return data || null;
}

export async function getStaffGate(gateId) {
  if (!gateId || !supabase) return null;
  const { data, error } = await supabase.from('gate_challenges')
    .select('id,token_id,owner_wallet,message,status,expires_at,created_at,staff_id')
    .eq('id',gateId).maybeSingle();
  if (error) throw error;
  return data || null;
}
