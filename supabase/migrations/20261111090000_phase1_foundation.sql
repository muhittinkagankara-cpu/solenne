-- Phase 1 — foundation for the clinic pilot.
--  1. `calls`: our own call history (Vapi only keeps ~14 days).
--  2. reminder retries + "no answer" for waitlist offers.
--  3. no double booking: overlapping booked appointments are rejected by the database.
--  4. human handoff: the clinic's phone and the hours calls may be transferred.
--  5. `assistant_backups`: a copy of each assistant's Vapi config before it is rebuilt.

/* ── 1. calls ─────────────────────────────────────────────────────────────── */
create table if not exists public.calls (
  -- Vapi's call id
  call_id text primary key,
  -- null = the house assistant (admins only)
  business_id uuid references public.businesses (id) on delete cascade,
  assistant_id text,
  direction text not null default 'inbound' check (direction in ('inbound', 'outbound')),
  -- what the call was: an inbound phone call, a browser test call, or one of our outbound calls
  kind text not null default 'inbound' check (kind in ('inbound', 'web', 'reminder', 'waitlist_offer')),
  -- Vapi call status: queued | ringing | in-progress | forwarding | ended
  status text not null default 'ended',
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  ended_reason text,
  outcome text not null default 'resolved'
    check (outcome in ('booked', 'transferred', 'voicemail', 'resolved', 'missed')),
  customer_number text,
  customer_name text,
  summary text,
  -- [{ who: 'agent' | 'caller', at: seconds, text }]
  transcript jsonb not null default '[]'::jsonb,
  -- 0–10 quality score from the post-call evaluation
  score numeric(4, 2),
  urgent boolean not null default false,
  complaint boolean not null default false,
  wants_human boolean not null default false,
  appointment_requested boolean not null default false,
  -- the full structured data extracted after the call
  structured_data jsonb,
  unanswered text[] not null default '{}',
  -- link to the recording on Vapi (the audio itself is not copied)
  recording_url text,
  cost_usd numeric(10, 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists calls_business_started_idx on public.calls (business_id, started_at desc);
create index if not exists calls_started_idx on public.calls (started_at);

alter table public.calls enable row level security;

-- Owners read only their own business's calls. Writes happen server-side with
-- the service role; house-assistant rows (business_id is null) match no policy.
drop policy if exists "owners read their calls" on public.calls;
create policy "owners read their calls" on public.calls for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));

/* ── 2. reminders and waitlist ────────────────────────────────────────────── */
alter table public.appointments
  add column if not exists reminder_attempts smallint not null default 0,
  -- the call in which the booking was made
  add column if not exists call_id text,
  add column if not exists ends_at timestamptz;

alter table public.waitlist drop constraint if exists waitlist_status_check;
alter table public.waitlist add constraint waitlist_status_check
  check (status in ('waiting', 'offered', 'booked', 'declined', 'expired', 'no_answer'));

/* ── 3. no double booking ─────────────────────────────────────────────────── */
-- Existing rows get their end from the business's appointment length.
update public.appointments a
   set ends_at = a.starts_at + make_interval(mins => b.appointment_minutes)
  from public.businesses b
 where b.id = a.business_id and a.ends_at is null;

alter table public.appointments alter column ends_at set not null;
alter table public.appointments drop constraint if exists appointments_time_order;
alter table public.appointments add constraint appointments_time_order check (ends_at > starts_at);

-- Two booked appointments of one business may not overlap. The booking code
-- inserts the row first, so a second caller racing for the same slot fails
-- here (SQLSTATE 23P01) before anything is written to the calendar.
-- NOTE: if this statement fails, two existing booked rows already overlap;
-- cancel one of them and run the migration again.
create extension if not exists btree_gist with schema extensions;
alter table public.appointments drop constraint if exists appointments_no_overlap;
alter table public.appointments add constraint appointments_no_overlap
  exclude using gist (business_id with =, tstzrange(starts_at, ends_at) with &&)
  where (status = 'booked');

/* ── 4. human handoff ─────────────────────────────────────────────────────── */
alter table public.businesses
  -- the clinic's own phone (E.164) that calls are transferred to
  add column if not exists transfer_phone text,
  -- ISO weekdays (1 = Monday … 7 = Sunday) on which transfers are allowed
  add column if not exists transfer_days smallint[] not null default '{}',
  add column if not exists transfer_from text not null default '09:00'
    check (transfer_from ~ '^[0-2][0-9]:[0-5][0-9]$'),
  add column if not exists transfer_to text not null default '18:00'
    check (transfer_to ~ '^[0-2][0-9]:[0-5][0-9]$');

/* ── 5. assistant backups ─────────────────────────────────────────────────── */
-- Written by the admin "rebuild all assistants" action before each rebuild.
-- RLS is on with no policies: only the service role can read or write.
create table if not exists public.assistant_backups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  assistant_id text not null,
  reason text not null default 'rebuild',
  -- the assistant exactly as Vapi returned it
  config jsonb not null
);

create index if not exists assistant_backups_business_idx on public.assistant_backups (business_id, created_at desc);

alter table public.assistant_backups enable row level security;
