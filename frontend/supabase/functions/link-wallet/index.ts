// Supabase Edge Function. Deploy with `supabase functions deploy link-wallet`.
// Uses auth JWT + EIP-191 signature. Service role stays in Edge Function secrets.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { isAddress, verifyMessage } from 'npm:ethers@6';
const url = Deno.env.get('SUPABASE_URL')!;
const publishKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const service = createClient(url, serviceKey,{auth:{persistSession:false}});
function response(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, content-type'}})}
serve(async request=>{
 if(request.method==='OPTIONS')return response({ok:true});
 try{
  const authHeader=request.headers.get('authorization')||'';
  const token=authHeader.replace(/^Bearer\s+/i,'');
  if(!token) return response({error:'Login diperlukan'},401);
  const {data:{user},error:authError}=await service.auth.getUser(token);
  if(authError||!user)return response({error:'Sesi tidak valid'},401);
  const {step,address,signature}=await request.json();
  if(!isAddress(address))return response({error:'Alamat wallet tidak valid'},400);
  if(step==='challenge'){
    const nonce=crypto.randomUUID();
    const expiration=new Date(Date.now()+5*60*1000);
    const message=`Informatics Expo 2026\nLink wallet: ${address.toLowerCase()}\nAccount ID: ${user.id}\nNonce: ${nonce}\nExpires: ${expiration.toISOString()}`;
    const {error}=await service.from('wallet_challenges').insert({user_id:user.id,address:address.toLowerCase(),message,expires_at:expiration.toISOString()});
    if(error)throw error;
    return response({message});
  }
  if(step==='verify'){
    if(!signature||typeof signature!=='string')return response({error:'Tanda tangan diperlukan'},400);
    const {data, error}=await service.from('wallet_challenges').select('*').eq('user_id',user.id).eq('address',address.toLowerCase()).eq('consumed',false).gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(error||!data)return response({error:'Tantangan tidak ada atau kedaluwarsa'},400);
    if(verifyMessage(data.message,signature).toLowerCase()!==address.toLowerCase())return response({error:'Tanda tangan tidak cocok'},403);
    // Prevent duplicate use, then store server-verified binding.
    const update=await service.from('wallet_challenges').update({consumed:true}).eq('id',data.id).eq('consumed',false).select('id').single();
    if(update.error||!update.data)return response({error:'Tantangan telah digunakan'},409);
    const write=await service.from('wallets').upsert({user_id:user.id,address:address.toLowerCase(),verified:true},{onConflict:'user_id,address'});
    if(write.error)throw write.error;
    return response({ok:true});
  }
  return response({error:'step tidak dikenali'},400);
 }catch(e){return response({error:e instanceof Error?e.message:'Server error'},500)}
});
