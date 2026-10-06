-- A business brings its own phone line over SIP (Netgsm, Verimor, …).
-- The SIP password is never stored here: it goes straight into a Vapi
-- credential, and we only keep the ids needed to update or reuse it.
alter table public.businesses
  add column if not exists sip_server text,
  add column if not exists sip_username text,
  add column if not exists vapi_sip_credential_id text,
  add column if not exists vapi_phone_number_id text;
