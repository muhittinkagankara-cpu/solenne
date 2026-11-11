# Working in this project (read me first)

This is **Solenne** — AI phone assistants for **clinics** (dental, aesthetic,
hair transplant; health tourism included). The assistant answers the clinic's
phone 24/7, books / moves / cancels appointments, hands callers to a person,
and follows up after the call (reminders, waitlist). Multi-tenant Next.js 16 +
Supabase + Vapi. It started from a GoatStarter kit; some file names and CSS
token names still carry that history.

Open work and decisions live in **`YAPILACAKLAR.md`** — read it before starting
and update it when a phase is done.

**Design language:** a dark-first voice cockpit. Near-black surfaces, hairline
borders, **JetBrains Mono** tabular numbers + transcripts, a **champagne gold**
brand accent with an ivory/bronze secondary, and a **waveform / phone-pulse**
motif. The CSS tokens are still called `--color-violet` (the gold accent) and
`--color-cyan` (the secondary) — use the tokens, don't rename them. Dark is the
default theme (`html className="dark"`). The app shell uses a **top tab nav +
footer status bar** (no left sidebar). UI text is in **Sora** (`--font-sans`);
numbers/transcripts in `--font-mono`.

## Rules that always apply

- **Bilingual (TR + EN):** every user-facing string is `{ tr: "…", en: "…" }`.
  When you edit copy, keep both languages. Shared UI strings live in
  `lib/i18n/dict.ts`; the default language is in `lib/i18n/config.ts`.
  What the assistant *says on the phone* (prompts, tool results) is Turkish.
- **No mock data.** The cockpit shows only real data; without keys the pages
  show an empty "not connected" state.
- **Marketing copy only claims what the product does today.** Examples are
  labelled as examples (`lib/marketing.ts`).
- **No legal text.** KVKK notices, privacy policy and consent wording are
  written by a lawyer. Build the page skeleton and write
  "HUKUKÇU METNİ GELECEK" where the text goes.
- **Never invent or commit secrets.** A new key goes into `.env.example`
  (empty) and is asked for.
- **Database changes are new files** in `supabase/migrations/`; never edit an
  applied migration. Every table has RLS on; owners may only *read* their own
  rows, all writes go through the service role on the server.
- **Verify third-party behaviour in the official docs** (Vapi, Deepgram, Azure,
  Google) instead of guessing.
- **No fake photos** — all visuals are inline SVG / CSS. lucide v1 has no brand
  icons; use generic or inline SVG.

## The single source of truth for copy

`app.config.ts` drives the brand, the marketing page and the dashboard
navigation. Read it before changing UI copy. `SETUP.md`, `START-HERE.md` and
`setup-guide/` are leftovers from the starter kit and are out of date.

## Auth and tenancy

`/login` and `/signup` do real Supabase email/password auth when
`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set
(`lib/supabase/*`, `proxy.ts` guards the cockpit, `app/auth/callback` confirms
emails). Without those keys they fall back to a demo bypass.

Each signed-in owner has one `businesses` row and their own Vapi assistant,
created by the setup wizard (`/kurulum`, `lib/assistant-template.ts` — a
deterministic template, no LLM call). `resolveCockpit()` (`lib/business.ts`)
decides what a request may read: owners only their own business, admins
(`ADMIN_EMAILS`) without a business the house assistant (`VAPI_ASSISTANT_ID`).
**Never read call or business data without going through it.**

## How a call flows

1. **During the call** the assistant calls our tools at `/api/vapi/tools`
   (shared-secret header, `?b=<business>`):
   - booking: `check_availability`, `book_appointment`, `join_waitlist`;
   - the caller's own appointment: `find_my_appointment`,
     `reschedule_appointment`, `cancel_my_appointment`. The caller is verified
     **on the server** — the number they call from *and* the name they give
     must match the booking (`lib/booking.ts`); the model never decides this,
     and an unverified caller learns nothing, not even whether a booking exists;
   - outbound calls use the same route with `&appt=` (reminder) or `&wl=`
     (waitlist offer).
2. **No double booking** (`lib/booking.ts`): the appointment row is inserted
   first — a database exclusion constraint rejects an overlapping booked row —
   then the calendar is checked again, then the Google Calendar event is
   written. Rows whose calendar event was deleted are cleared automatically.
3. **Human handoff** (`lib/transfer.ts`): the `transfer_to_clinic` tool has no
   fixed destination; Vapi sends `transfer-destination-request` to the webhook,
   which answers with the clinic's phone inside its transfer hours and refuses
   outside them (the assistant takes a note and the owner is emailed).
4. **After the call** `/api/vapi/webhook` receives `end-of-call-report`: stores
   the call in the `calls` table, records usage, settles the reminder /
   waitlist offer the call was about, and emails the owner if it was flagged.
   `status-update` keeps a live row so the cockpit can show running calls.

## Data

- **`calls`** — our own call history (transcript, summary, quality score,
  flags, cost, kind). Vapi only serves ~14 days, so the cockpit reads this
  table through `lib/call-store.ts`, never Vapi. `kind` is `inbound`, `web`,
  `reminder` or `waitlist_offer`; KPIs count calls customers made, lists show
  outbound calls with a badge. Recordings are **not** copied — only Vapi's
  link is stored, and it stops working when Vapi drops the call.
- **`call_usage`** — seconds and cost per call, kept for billing beyond the
  retention window. `lib/usage.ts` warns at 80 % and switches the assistant to
  a short "can't help right now" config at 100 % (lifted by the cron or the
  admin panel). Plans live in `lib/plans.ts`.
- **`appointments`, `waitlist`** — bookings with the caller's consent to a
  reminder call, and the per-day waitlist (`lib/reminders.ts`). A reminder
  nobody answers is retried once, then marked `no_answer`.
- **`assistant_backups`** — each assistant's Vapi config, saved before the
  admin "rebuild all assistants" action rewrites it.
- **Retention** (`lib/retention.ts`, default 90 days) deletes stored calls,
  Vapi calls and booking data; **account deletion** (`lib/account.ts`,
  Settings) removes everything for one owner. Both exist for KVKK.
- **Cron** `/api/cron/daily` runs at 10:00 and 15:00 Istanbul.

After changing `lib/assistant-template.ts`, existing assistants only pick the
change up when their owner saves the wizard again or an admin runs
**Rebuild all assistants** in `/yonetim`.

## Cockpit components (reuse these)

- `components/app/waveform.tsx` — inline-SVG voice equalizer, the signature motif.
- `components/app/charts.tsx` — `AreaChart` (call volume) + `Donut` (outcomes),
  pure inline SVG.
- `components/app/call-ui.tsx` — `OutcomePill`, `KindChip`, `ScoreChip`,
  `AttentionChips`, `TranscriptDrawer`, shared by the dashboard and calls page.
- `components/app/top-nav.tsx` + `status-bar.tsx` — the app shell chrome.
- `components/ui/logo.tsx` — the bespoke voice-waveform `LogoMark`.

Pages: `app/(app)/dashboard` (KPIs, recent calls → transcript drawer, 7-day
volume, outcomes, usage, live calls, assistant card), `calls` (full log),
`agents` (the live Vapi assistant), `randevular` (bookings + waitlist), `bilgi`
(questions the assistant couldn't answer), `kurulum` (setup wizard),
`settings`, and the admin-only `yonetim` and `basvurular`.

## This is NOT the Next.js you may know

This is Next.js 16 (App Router, React 19, Tailwind v4). APIs and conventions may
differ from older training data. If unsure about a Next.js API, check
`node_modules/next/dist/docs/` before writing code, and heed deprecation notices.

Before finishing a change: `npm run build` and `npm run lint` must pass.
