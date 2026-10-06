-- Bookings made by the assistant, with the caller's consent to a reminder
-- call (İYS/KVKK: we only ever call people who said yes, and keep the call
-- id where they said it). Plus a per-day waitlist for fully booked days.
-- Written only server-side with the service role; owners read their own.

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  created_at timestamptz not null default now(),
  calendar_event_id text,
  starts_at timestamptz not null,
  customer_name text not null,
  customer_phone text,
  service text,
  notes text,
  -- consent to be called with a reminder the day before
  reminder_consent boolean not null default false,
  consent_call_id text,
  reminder_status text not null default 'pending'
    check (reminder_status in ('pending', 'calling', 'confirmed', 'cancelled', 'no_answer', 'failed', 'skipped')),
  reminder_call_id text,
  reminder_attempted_at timestamptz,
  -- 'booked' | 'cancelled'
  status text not null default 'booked' check (status in ('booked', 'cancelled'))
);

create index if not exists appointments_business_start_idx on public.appointments (business_id, starts_at);

create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- the day they want, YYYY-MM-DD (Istanbul)
  wanted_date date not null,
  customer_name text not null,
  customer_phone text not null,
  service text,
  -- consent to be called if a slot opens
  call_consent boolean not null,
  consent_call_id text,
  status text not null default 'waiting'
    check (status in ('waiting', 'offered', 'booked', 'declined', 'expired')),
  offer_call_id text,
  offered_slot timestamptz
);

create index if not exists waitlist_business_date_idx on public.waitlist (business_id, wanted_date, created_at);

alter table public.appointments enable row level security;
alter table public.waitlist enable row level security;

drop policy if exists "owners read their appointments" on public.appointments;
create policy "owners read their appointments" on public.appointments for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));

drop policy if exists "owners read their waitlist" on public.waitlist;
create policy "owners read their waitlist" on public.waitlist for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));
