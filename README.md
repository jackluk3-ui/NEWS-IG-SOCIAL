# NEWS-IG-SOCIAL

Automated news → Instagram content pipeline for a Hong Kong / Macau
Traditional-Chinese news page.

**Flow:** licensed news feeds → fact records → Claude writes **original**
branded captions → Puppeteer renders a 1080×1350 cover → you approve/reject in
a Next.js dashboard → approved posts auto-publish to Instagram via the
**official Graph API** at 08:00 / 12:30 / 20:00 (Asia/Hong_Kong).

Source attribution (name + link) is stored with every fact record, shown in the
dashboard, and appended to every published caption.

```
src/
  config/    env loader + source feed config (edit sources.ts!)
  db/        schema.sql, pg client, migrate script
  ingest/    MODULE 1 — RSS/API fetchers, dedupe, fact records
  generate/  MODULE 2 — Claude caption generation (edit prompt.ts!)
  image/     MODULE 3 — cover renderer (edit template.ts!)
  publish/   MODULE 5 — IG Graph API, slots, retries, image hosting
  pipeline.ts  ingest → caption → cover → draft (one command)
  cron.ts      long-running scheduler (pipeline + publisher)
dashboard/   MODULE 4 — Next.js review dashboard
```

---

## 1. Prerequisites — accounts & tokens YOU must create

| What | Where | Goes in `.env` as |
|---|---|---|
| Postgres database | Local Postgres 13+ **or** [Supabase](https://supabase.com) project | `DATABASE_URL` |
| Claude API key | [platform.claude.com](https://platform.claude.com) → API Keys | `ANTHROPIC_API_KEY` |
| IG Business/Creator account | Instagram app → switch account type | — |
| Facebook Page linked to that IG account | Meta Business Suite | `FB_PAGE_ID` |
| Meta developer app | [developers.facebook.com](https://developers.facebook.com) | — |
| Long-lived IG access token | See "Instagram setup" below | `IG_ACCESS_TOKEN` |
| IG business account id | See "Instagram setup" below | `IG_BUSINESS_ACCOUNT_ID` |
| (Optional) news API keys | e.g. newsapi.org or your licensed wire | `NEWSAPI_KEY` |
| Public image hosting | Supabase Storage bucket **or** any static host | `SUPABASE_*` or `IMAGE_PUBLIC_BASE_URL` |

### Instagram setup (one-time)

1. Convert your IG account to **Business** (or Creator) and link it to a
   Facebook Page.
2. Create a Meta app (type: Business) at developers.facebook.com.
3. In Graph API Explorer, grant the app these permissions:
   `instagram_basic`, `instagram_content_publish`, `pages_read_engagement`,
   `pages_show_list`.
4. Generate a **User token**, then exchange it for a **long-lived token**
   (60 days — see Meta docs "Long-Lived Access Tokens"). Put it in
   `IG_ACCESS_TOKEN`. Plan to refresh it before expiry.
5. Find your Page id (`FB_PAGE_ID`), then get the IG business account id:
   `GET /{page-id}?fields=instagram_business_account` → the returned numeric
   id is `IG_BUSINESS_ACCOUNT_ID`.
6. App Review: to publish from an app in Live mode you'll need Meta to approve
   `instagram_content_publish`. While in Development mode you can publish to
   accounts that have a role on the app — fine for testing.

> ⚠️ The Graph API fetches the cover image from a **public URL** — that's why
> image hosting is required. Easiest path: create a **public** Supabase Storage
> bucket named `covers` and fill in the three `SUPABASE_*` keys; the publisher
> uploads each cover automatically.

### Licensing note

Only configure feeds in `src/config/sources.ts` that you're licensed/permitted
to use as a factual basis. The Claude prompt forbids reproducing source
wording, and every post carries attribution — but the licensing responsibility
is yours.

---

## 2. Setup

### 🧙 Easiest: the guided setup wizard (Cantonese, step-by-step)

```bash
npm install
npm run setup
```

The wizard walks you through everything in plain language: where to click on
Supabase / platform.claude.com / developers.facebook.com, what to copy, and
where to paste it. It then automates the technical parts for you —
exchanging the short-lived Meta token for a long-lived one, auto-discovering
your `FB_PAGE_ID` and `IG_BUSINESS_ACCOUNT_ID`, testing every connection
(DB / Claude / Business Discovery), creating the tables, and writing `.env`.
Every step can be skipped with Enter and re-run later.

### Manual alternative

```bash
# 1) install (installs backend + dashboard via npm workspaces)
npm install

# 2) configure
cp .env.example .env
#    → fill in every key (see table above)

# 3) create the tables
npm run migrate
```

No global installs required — everything is a local dependency.
(Puppeteer downloads its own Chrome on install; set
`PUPPETEER_EXECUTABLE_PATH` if you'd rather use a system Chrome.)

---

## 3. Running & testing each module

### Module 1 — ingestion
```bash
npm run ingest
```
Fetches all `enabled` sources from `src/config/sources.ts`, dedupes, inserts
`fact_records`. Run twice — the second run should insert 0 (dedupe working).
Check: `SELECT headline_fact, source_name, category FROM fact_records LIMIT 5;`

### Module 2 — caption generation
```bash
npm run generate -- --demo   # no DB needed, uses a built-in demo fact
npm run generate             # uses the oldest 'new' fact record from the DB
```
Prints the structured JSON (headline / body / cta / hashtags) plus the fully
assembled caption with attribution. **Tune the voice in
`src/generate/prompt.ts`** — set `PAGE_NAME` / `PAGE_HANDLE` first.

### Module 3 — cover image
```bash
npm run image
```
Renders a demo cover to `output/images/demo.png` (1080×1350). **Restyle in
`src/image/template.ts`** (colors, fonts, logo, layout — one file).

### Full pipeline (Modules 1+2+3 → drafts)
```bash
npm run pipeline -- --limit 3
```
Creates up to 3 `pending` drafts ready for review.

### Module 4 — review dashboard
```bash
npm run dashboard:dev        # http://localhost:3000
```
Log in with `DASHBOARD_ADMIN_PASSWORD`. Approve / Reject / Edit drafts.
Approving queues the draft; the publish worker assigns the next free
08:00 / 12:30 / 20:00 slot within a minute.

### Module 5 — publisher
```bash
npm run publish:once         # process due drafts once (good for testing)
npm run publish:worker       # keep checking every minute
```
Publishes due approved drafts via the two-step Graph API flow
(create container → poll status → publish), logs every attempt to
`publish_log`, retries up to 3 times, then marks `failed`.

### Everything on a schedule
```bash
npm run cron
```
One long-running process: pipeline at 06:30 & 16:30 HKT, publisher every
minute. Run it under pm2/systemd/Docker in production.

---

## 4. Operating notes

- **Slots:** one draft per slot; extra approved drafts roll to the next free
  slot (up to 30 days ahead).
- **Retries:** failed publishes stay `approved` and retry on later ticks
  (max 3 attempts, all logged in `publish_log`).
- **Editing:** edits keep the draft `pending`; the cover is rendered at draft
  creation — if you change the headline and want the cover to match, re-run
  `npm run pipeline` styling later or re-render manually (future improvement).
- **Token expiry:** long-lived IG tokens last ~60 days. Refresh before expiry
  or publishing will fail (you'll see it in `publish_log` and the dashboard's
  「發佈失敗」 tab).
- **Secrets:** everything is read from `.env`; nothing is hardcoded and `.env`
  is git-ignored.
