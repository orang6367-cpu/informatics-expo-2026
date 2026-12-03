-- Run ONCE in Supabase SQL Editor after reviewing and backing up any existing schema.
-- Source of truth for NFT issuance, ownership and used state remains smart contract.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null default '',
 phone text not null default '',
 role text not null default 'visitor' check (role in ('visitor','admin','staff')),
 created_at timestamptz not null default now()
);
create table if not exists public.wallets (
 user_id uuid not null references public.profiles(id) on delete cascade,
 address text not null,
 verified boolean not null default false,
 created_at timestamptz not null default now(),
 primary key(user_id,address),
 constraint wallet_address_format check (address ~* '^0x[0-9a-f]{40}$')
);
create unique index if not exists unique_verified_wallet_address on public.wallets (lower(address));
create table if not exists public.wallet_challenges(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 address text not null,
 message text not null,
 expires_at timestamptz not null,
 consumed boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.events (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 description text not null default '',
 location text not null default '',
 category text not null default 'Pameran',
 start_at timestamptz,
 ticket_quota integer not null default 0 check(ticket_quota>=0),
 status text not null default 'draft' check(status in ('draft','published')),
 chain_event_id bigint,
 create_tx text,
 created_at timestamptz not null default now()
);
create table if not exists public.tickets (
 id uuid primary key default gen_random_uuid(),
 event_id uuid references public.events(id) on delete set null,
 recipient_wallet text not null,
 token_id text not null,
 token_uri text,
 mint_tx text not null,
 chain_id integer not null default 11155111,
 contract_address text not null,
 created_at timestamptz not null default now(),
 unique(chain_id,contract_address,token_id)
);
create table if not exists public.chain_transactions(
 id uuid primary key default gen_random_uuid(),
 tx_hash text not null unique,
 action text not null,
 event_id uuid references public.events(id) on delete set null,
 recipient_wallet text,
 metadata_uri text,
 created_at timestamptz not null default now()
);
create table if not exists public.verification_logs (
 id uuid primary key default gen_random_uuid(),
 staff_id uuid not null references public.profiles(id),
 token_id text not null,
 result text not null,
 tx_hash text,
 created_at timestamptz not null default now()
);
create table if not exists public.media_metadata (
 id uuid primary key default gen_random_uuid(),
 created_by uuid not null references public.profiles(id),
 category text not null,
 description text not null,
 license_info text not null,
 media_cid text not null,
 metadata_cid text not null,
 metadata_uri text not null,
 ai_assisted boolean not null default false,
 created_at timestamptz not null default now()
);

-- Provision a visitor account automatically on Supabase Auth signup.
create or replace function public.new_profile_trigger() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,full_name,role)
 values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),'visitor')
 on conflict(id) do nothing;
 return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.new_profile_trigger();

create or replace function public.current_app_role() returns text
 language sql stable security definer set search_path='' as $$
 select coalesce((select role from public.profiles where id=(select auth.uid())),'visitor');
$$;

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_challenges enable row level security;
alter table public.events enable row level security;
alter table public.tickets enable row level security;
alter table public.chain_transactions enable row level security;
alter table public.verification_logs enable row level security;
alter table public.media_metadata enable row level security;

-- Drop and recreate policies for idempotent setup.
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
 using (id=(select auth.uid()) or public.current_app_role()='admin');
drop policy if exists profiles_edit_own on public.profiles;
create policy profiles_edit_own on public.profiles for update to authenticated
 using (id=(select auth.uid())) with check (id=(select auth.uid()));
-- Role cannot be edited by client because column UPDATE grant is restricted below.
drop policy if exists wallets_read_own on public.wallets;
create policy wallets_read_own on public.wallets for select to authenticated using (user_id=(select auth.uid()) or public.current_app_role()='admin');
-- No insert/update/delete policy for wallet ownership: only link-wallet Edge Function with service role.
drop policy if exists events_public_read on public.events;
create policy events_public_read on public.events for select to anon,authenticated
 using(status='published' or public.current_app_role()='admin');
drop policy if exists events_admin_create on public.events;
create policy events_admin_create on public.events for insert to authenticated with check(public.current_app_role()='admin');
drop policy if exists events_admin_update on public.events;
create policy events_admin_update on public.events for update to authenticated using(public.current_app_role()='admin') with check(public.current_app_role()='admin');
drop policy if exists tickets_read on public.tickets;
create policy tickets_read on public.tickets for select to authenticated using (
 public.current_app_role() in ('admin','staff') or
 exists(select 1 from public.wallets w where w.user_id=(select auth.uid()) and w.verified=true and lower(w.address)=lower(recipient_wallet))
);
drop policy if exists tickets_admin_write on public.tickets;
create policy tickets_admin_write on public.tickets for insert to authenticated with check(public.current_app_role()='admin');
drop policy if exists chain_tx_read on public.chain_transactions;
create policy chain_tx_read on public.chain_transactions for select to authenticated using(public.current_app_role()='admin');
drop policy if exists chain_tx_write on public.chain_transactions;
create policy chain_tx_write on public.chain_transactions for insert to authenticated with check(public.current_app_role()='admin');
drop policy if exists logs_read on public.verification_logs;
create policy logs_read on public.verification_logs for select to authenticated using(public.current_app_role()='admin' or staff_id=(select auth.uid()));
drop policy if exists logs_write on public.verification_logs;
create policy logs_write on public.verification_logs for insert to authenticated with check(public.current_app_role()='staff' and staff_id=(select auth.uid()));
drop policy if exists metadata_admin_read on public.media_metadata;
create policy metadata_admin_read on public.media_metadata for select to authenticated using(public.current_app_role()='admin');
drop policy if exists metadata_admin_insert on public.media_metadata;
create policy metadata_admin_insert on public.media_metadata for insert to authenticated with check(public.current_app_role()='admin' and created_by=(select auth.uid()));

-- Principle of least privilege; auth schema remains managed by Supabase Auth.
revoke all on public.profiles,public.wallets,public.wallet_challenges,public.events,public.tickets,public.chain_transactions,public.verification_logs,public.media_metadata from anon,authenticated;
grant select on public.events to anon,authenticated;
grant select on public.profiles,public.wallets,public.tickets,public.chain_transactions,public.verification_logs,public.media_metadata to authenticated;
grant update(full_name,phone) on public.profiles to authenticated;
grant insert,update on public.events to authenticated;
grant insert on public.tickets,public.chain_transactions,public.verification_logs,public.media_metadata to authenticated;
revoke all on function public.new_profile_trigger() from public,anon,authenticated;
grant execute on function public.current_app_role() to authenticated,anon;

-- Add your own admin ONLY from SQL editor; NEVER from the React app:
-- update public.profiles set role='admin' where id=(select id from auth.users where email='YOUR_ADMIN_EMAIL');
-- update public.profiles set role='staff' where id=(select id from auth.users where email='YOUR_STAFF_EMAIL');
-- Then register staff wallet through setVerifier() on the deployed smart contract.
