-- Google Calendar booking. The owner shares their calendar with Solenne's
-- service account; the assistant then checks free slots and books into it.
-- Opening hours are structured here (one daily range on chosen weekdays)
-- because slot generation can't rely on the free-text `hours` field.
alter table public.businesses
  add column if not exists calendar_id text,
  add column if not exists appointment_minutes integer not null default 30
    check (appointment_minutes between 10 and 240),
  -- ISO weekdays: 1 = Monday … 7 = Sunday
  add column if not exists open_days smallint[] not null default '{1,2,3,4,5,6}',
  add column if not exists open_time text not null default '09:00'
    check (open_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  add column if not exists close_time text not null default '18:00'
    check (close_time ~ '^[0-2][0-9]:[0-5][0-9]$');
