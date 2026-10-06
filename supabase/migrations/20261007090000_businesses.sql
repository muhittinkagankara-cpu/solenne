-- One business per signed-in owner. The setup wizard (/kurulum) fills it in
-- and creates the business's own Vapi assistant; the cockpit then shows only
-- that assistant's calls. Written server-side (service role) after the owner
-- is verified; owners may also read their own row directly.
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  sector text not null,
  business_type text,
  city text,
  address text,
  hours text,
  services text,
  extra_info text,
  collect_fields text[] not null default '{}',
  vapi_assistant_id text unique,
  phone_number text
);

alter table public.businesses enable row level security;

drop policy if exists "owners read their business" on public.businesses;
create policy "owners read their business"
  on public.businesses for select
  to authenticated
  using ((select auth.uid()) = owner_id);
