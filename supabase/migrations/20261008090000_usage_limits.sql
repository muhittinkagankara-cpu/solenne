-- Usage limits. Every finished call is recorded (from Vapi's end-of-call
-- report) so each business's monthly minutes can be enforced: at 80 % the
-- owner is warned, at 100 % the assistant switches to a short "can't help
-- right now" message until the next month (or a higher limit).
alter table public.businesses
  add column if not exists plan text not null default 'pilot',
  add column if not exists monthly_minutes_limit integer not null default 200
    check (monthly_minutes_limit between 0 and 100000),
  add column if not exists suspended_at timestamptz,
  -- 'YYYY-MM' of the month the 80 % warning was already sent for
  add column if not exists usage_warned_month text;

create table if not exists public.call_usage (
  call_id text primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  started_at timestamptz not null,
  seconds integer not null check (seconds >= 0),
  cost_usd numeric(10, 4),
  direction text not null default 'inbound' check (direction in ('inbound', 'outbound'))
);

create index if not exists call_usage_business_month_idx on public.call_usage (business_id, started_at);

alter table public.call_usage enable row level security;

drop policy if exists "owners read their usage" on public.call_usage;
create policy "owners read their usage" on public.call_usage for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = (select auth.uid())));
