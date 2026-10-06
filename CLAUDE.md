# Working in this project (read me first)

This is **Vox** — a GoatStarter kit shaped into a real product: **AI voice phone
agents** that answer calls, book appointments, qualify leads and route — 24/7.
Production-grade Next.js 16, built to be rebranded fast.

**Design language:** a dark, dark-first AI-voice cockpit inspired by **bland.ai**
(mono, minimal, electric accent) and **synthflow.ai** (violet/purple gradient,
clean flow). Near-black surfaces, hairline borders, **JetBrains Mono** tabular
numbers + transcripts, an **electric violet** primary with a **cyan** secondary,
and a **waveform / phone-pulse** motif throughout. Dark is the default theme
(`html className="dark"`, `defaultTheme="dark"`). The app shell uses a **top tab
nav + footer status bar** (no left sidebar). UI text is in **Sora**
(`--font-sans`); numbers/transcripts in `--font-mono`.

## ⭐ If the user wants to set this up

When the user says anything like **"set up this project"**, **"bu projeyi kur"**,
**"make this mine"**, **"configure this"**, or runs **`/setup`** — do NOT start
editing files blindly. Open **`SETUP.md`** and follow it exactly. It is an
interview: you ask a short list of questions (brand, logo, colors, and the
specific API keys this app needs), then you apply the answers to:

- `app.config.ts` — name, tagline, copy, navigation
- `app/globals.css` — brand colors (`--color-primary` / `--color-violet`)
- `app/layout.tsx` — fonts (optional)
- `.env.local` — the API keys you collected
- `public/logo.svg` + `app/icon.svg` — the user's logo (if provided)

Ask **one question at a time**, accept "skip"/"keep default" for any of them, and
never invent API keys. When done, run `npm install` and `npm run dev` and report
the local URL.

## The single source of truth

`app.config.ts` drives the brand, the marketing page, the dashboard navigation,
and the list of integrations this kit expects (Vapi/Twilio voice, an LLM, a
calendar, Supabase). Read it before changing UI copy.

## Bilingual (TR + EN)

Every user-facing string is `{ tr: "…", en: "…" }`. When you edit copy, **keep
both languages**. Shared UI strings (auth, nav chrome, buttons) live in
`lib/i18n/dict.ts`. The default language is set in `lib/i18n/config.ts`
(`DEFAULT_LANG`). A live TR/EN toggle sits in the navbar, cockpit top-nav and
auth pages.

## Auth

`/login` and `/signup` do real Supabase email/password auth when
`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set
(`lib/supabase/*`, `proxy.ts` guards the cockpit, `app/auth/callback` confirms
emails). Without those keys they fall back to a **demo bypass**.

## Live data (no mock data)

The cockpit reads **only real data** from Vapi (`lib/vapi.ts`, server-side).
It is **multi-tenant**: each signed-in owner has one `businesses` row and their
own Vapi assistant, created by the setup wizard (`/kurulum`,
`lib/assistant-template.ts`). `resolveCockpit()` (`lib/business.ts`) decides
which assistant a request may read — owners only their own, admins
(`ADMIN_EMAILS`) without a business the house assistant (`VAPI_ASSISTANT_ID`).
Never read Vapi data without going through it. Usage limits: every finished call is
recorded in `call_usage` by `/api/vapi/webhook`; `lib/usage.ts` warns at 80 %
and switches the assistant to a short "can't help right now" config at 100 %
(lifted by `/api/cron/daily` or the admin panel `/yonetim`). Plans live in
`lib/plans.ts`. Data retention (`lib/retention.ts`, default 90 days) and account
deletion (`lib/account.ts`, Settings) cover KVKK. Note: Vapi itself only serves
~14 days of call history on the current plan. Dashboard KPIs, 7-day volume,
outcomes, quality score and "needs attention" flags come from those calls. With no
Vapi key the pages show an empty "not connected" state — there is no demo data.
Shared call types/labels live in `lib/calls.ts`; landing-page content
(`DEMO_SCRIPT`, `USE_CASES`, `COMPARE`, example scenarios, `HOW_STEPS`) lives
in `lib/marketing.ts`. Marketing copy must only claim what the product does
today — examples are labelled as examples.

## Cockpit components (reuse these)

- `components/app/waveform.tsx` — inline-SVG voice equalizer (static or animated
  with a play/pause), the signature motif.
- `components/app/charts.tsx` — `AreaChart` (call volume) + `Donut` (outcomes),
  pure inline SVG.
- `components/app/call-ui.tsx` — `OutcomePill`, `TranscriptDrawer` (transcript,
  recording player, summary) shared by the dashboard and calls page.
- `components/app/top-nav.tsx` + `status-bar.tsx` — the app shell chrome.
- `components/ui/logo.tsx` — the bespoke voice-waveform `LogoMark`.

The **dashboard** (`app/(app)/dashboard`) is the voice cockpit: KPI row, recent
calls → click a row to open the **transcript drawer**, the 7-day **call-volume**
chart, the **outcomes** donut, monthly usage (minutes + Vapi cost), a **live
calls** panel and the **assistant** card. `app/(app)/calls` is the full call log
and `app/(app)/agents` shows the live Vapi assistant (edited in Vapi).

**No fake photos** anywhere — all visuals are inline SVG / CSS. lucide v1 has no
brand icons; use generic or inline SVG for tools/socials.

## This is NOT the Next.js you may know

This is Next.js 16 (App Router, React 19, Tailwind v4). APIs and conventions may
differ from older training data. If unsure about a Next.js API, check
`node_modules/next/dist/docs/` before writing code, and heed deprecation notices.
