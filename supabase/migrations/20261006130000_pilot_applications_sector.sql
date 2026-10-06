-- Pilot applications now come from several sector pages (/pilot/[sector]).
-- `specialty` holds the sector-specific business type; `clinic_name` keeps its
-- name for compatibility but stores the business name for every sector.
alter table public.pilot_applications
  add column if not exists sector text not null default 'klinik';

create index if not exists pilot_applications_sector_idx
  on public.pilot_applications (sector);
