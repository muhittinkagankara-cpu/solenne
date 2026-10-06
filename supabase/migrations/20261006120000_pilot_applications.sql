-- Clinic pilot applications from the /klinik landing page.
-- Written server-side with the service-role key; RLS is on with no policies,
-- so the anon/authenticated roles can neither read nor write this table.
create table if not exists public.pilot_applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  clinic_name text not null,
  contact_name text not null,
  email text not null,
  phone text,
  city text,
  specialty text,
  monthly_inquiries text,
  languages text[] not null default '{}',
  message text,
  kvkk_consent boolean not null,
  locale text,
  status text not null default 'new'
);

alter table public.pilot_applications enable row level security;

create index if not exists pilot_applications_created_at_idx
  on public.pilot_applications (created_at desc);
