# Architecture - Quizzy

| | |
|---|---|
| Version | 1.0 |
| Date | 2026-12-15 |
| Related | [SRS.md](SRS.md) (requirements) · [README.md](../README.md) · [AGENTS.md](../AGENTS.md) (day-to-day rules) |

## 1. Context and goals

Quizzy is a **static, offline-capable single-page app**. The guiding decisions:

1. **No backend.** All content ships in the bundle; all user state stays in the browser (privacy, zero ops cost, no auth).
2. **Cheap, boring delivery.** Static assets on Cloudflare, deployed automatically from `main`.
3. **`main` is always releasable.** Quality is enforced by automated gates before merge, not by discipline.

```mermaid
flowchart LR
    U[Student / parent<br/>browser] -- HTTPS --> CF[Cloudflare edge<br/>Worker + static assets]
    CF -- index.html + JS bundle --> U
    U <-- localStorage --> LS[(Browser storage<br/>questions, history)]
    Dev[Developer] -- PR --> GH[GitHub repo]
    GH -- merge to main --> CFB[Cloudflare Workers Builds]
    CFB -- npm run build, deploy --> CF
```

## 2. Technology

| Concern | Choice | Notes |
|---|---|---|
| UI | React 19, function components + hooks | no global state library |
| Language | TypeScript 5.9, `strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly` | type errors fail the build |
| Build | Vite 7 | output to `dist/` |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`) | `source(none)` + explicit `@source` globs, see [section 9](#section-9) |
| Routing | React Router 7 (`BrowserRouter`) | needs SPA fallback on the host |
| Tests | Vitest 5, jsdom, Testing Library | `npm test` |
| Lint | ESLint 9 flat config, typescript-eslint, react-hooks, react-refresh | `npm run lint` |
| Hosting | Cloudflare Worker with Static Assets (`wrangler.toml`) | Wrangler is a pinned devDependency |
| CI | GitHub Actions (`.github/workflows/ci.yml`) | gates only, no secrets, no deploy |
| Runtime | Node 22 (`.nvmrc`) for build and CI | |

## 3. Runtime architecture

### 3.1 Routes and pages

| Route | Component | Reads | Writes |
|---|---|---|---|
| `/` | `HomePage` | questions (topics) | – |
| `/quiz/:subject/:level/:topic` | `QuizPage` | questions | history (on finish) |
| `/results/:id` | `ResultsPage` | history | – |
| `/progress` | `ProgressPage` | history (aggregated) | – |
| `/history` | `HistoryPage` | history | history (clear) |
| `/admin` | `AdminPage` | questions | questions |
| `/disclaimer` | `DisclaimerPage` | `DISCLAIMER.md` (bundled as text) | – |
| `/privacy` | `PrivacyPage` | `PRIVACY.md` (bundled as text) | – |

`Layout` wraps all routes (navigation bar, footer with the disclaimer notice).

```mermaid
flowchart TD
    main[main.tsx] --> App
    App --> BR[BrowserRouter] --> Layout --> Routes
    Routes --> Home & Quiz & Results & Progress & History & Admin & Disclaimer
    Home & Quiz & Admin --> UQ[useQuestions]
    Quiz & Results & Progress & History --> UP[useProgress]
    UQ --> Seed[(seedQuestions<br/>bundled)]
    UQ <--> LS1[(localStorage<br/>quiz_questions, quiz_seed_version)]
    UP <--> LS2[(localStorage<br/>quiz_history)]
```

### 3.2 State management
Each page that needs data calls `useQuestions()` and/or `useProgress()`. Each call owns its own React state initialised
from `localStorage` and writes back on change. Instances are **not** shared or synchronised (not across components,
not across browser tabs). This is acceptable because pages mount one at a time; keep it in mind before assuming a write
in one mounted component is visible in another.

### 3.3 Quiz lifecycle
1. `QuizPage` mounts -> reads the topic's questions -> `pickQuizQuestions` (in `src/quizSelection.ts`) picks 15 in a lazy `useState` initialiser: unseen questions first, then the ones seen longest ago, shuffled (Fisher-Yates). An effect then records the shown ids in `quiz_seen`.
2. The user answers each question (first answer only), sees feedback, advances.
3. On the last question -> `saveAttempt` (UUID id, ISO date, a full copy of the questions and answers) -> navigate to `/results/:id`.

## 4. Data architecture

### 4.1 The question bank
`src/data/seedQuestions.ts` concatenates four modules:

| Module | Content | Origin |
|---|---|---|
| `seedQuestions.ts` (own array) | ~114 hand-written math questions | hand-written |
| `iscSscGeoQuestions.ts` | ~140 ISC/SSC science and geography | hand-written |
| `jsonNewQuestions.ts` | ~310 questions | generated from a JSON export (the source file has been removed from the repo) |
| `bulkQuestions.ts` | ~5,200 questions, **~2.2 MB source** | machine-generated in batches (the intermediate files and helper scripts have been removed) |

Total **5,782** questions; 7 subjects, 14 subject/level pairs, ~190 topics (1-108 questions per topic, median 5).
The intermediate batch files and helper scripts used to build the bank are no longer in the repository; they remain in git history.

### 4.2 Integrity
`src/data/questions.test.ts` runs on every PR: unique ids, no holes, non-empty text, ≥ 2 distinct options, valid
`correctIndex`, valid level/subject pairs, well-formed grade ranges, and no leaked authoring chatter
(`knownDataIssues.ts` lists existing offenders; it can only shrink).

### 4.3 Browser storage

| Key | Owner | Content | Size note |
|---|---|---|---|
| `quiz_questions` | `useQuestions` | whole bank + user changes | ~2.0 M characters |
| `quiz_seed_version` | `useQuestions` | integer | tiny |
| `quiz_history` | `useProgress` | attempts, each with copies of its questions | unbounded |
| `quiz_seen` | `quizSelection.ts` | per topic, ids of questions already shown | at most one id per question |

The commonly cited per-origin limit is ~5 M characters, so the bank alone uses about 40%. This is the main scaling
limit of the design ([section 8](#section-8)).

<a id="section-4-4"></a>

### 4.4 Seed synchronisation

On load, `useQuestions` reconciles stored data with the bundled bank. User-created questions (UUID ids) and
admin-edited questions (`userEdited`) are never overwritten.

```mermaid
flowchart TD
    A[load] --> B{stored questions<br/>valid?}
    B -- no / corrupt --> C[write whole seed + version] --> Z[done]
    B -- yes --> D{stored seed version<br/>< SEED_VERSION?}
    D -- yes --> E[syncWithSeed: refresh stale seed questions,<br/>drop removed ones, keep user + edited,<br/>append missing] --> F[write version] --> Z
    D -- no --> G[append seed questions<br/>whose id is not stored yet] --> Z
```

**Rule:** correcting, changing or deleting an existing built-in question requires bumping `SEED_VERSION`
(currently `2`); adding new questions does not.

## 5. Build and delivery architecture

<a id="section-5-1"></a>

### 5.1 Pipeline

```mermaid
flowchart LR
    A[git checkout -b feature/x<br/>or hotfix/x] --> B[commit + push]
    B --> C[Open PR to main]
    C --> D{CI on PR}
    D -- "Branch name: pass<br/>Lint, test and build: pass" --> E[Merge allowed]
    D -- any check fails --> X[Merge blocked]
    E --> F[Merge to main]
    F --> G[Cloudflare Workers Builds:<br/>npm run build -> wrangler deploy]
    G --> H[Live site]
```

| Stage | Where | What |
|---|---|---|
| Develop | feature or hotfix branch | local `npm run dev`, `npm test`, `npm run lint` |
| Gate | GitHub Actions `ci.yml` | **Branch name** (`^(feature\|hotfix)/…`) and **Lint, test and build** (`npm ci`, `eslint`, `vitest run`, `tsc -b && vite build`) |
| Protect | GitHub branch rules on `main` | PR required; both checks required and up to date; no direct pushes, no force pushes, no deletion; applies to admins |
| Deploy | Cloudflare Workers Builds | triggered by the push to `main`; build `npm run build`; deploy `npx wrangler deploy` |

The GitHub side holds **no Cloudflare credentials**. Cloudflare authenticates to GitHub through its own app
installation and builds from the repository itself.

### 5.2 Hotfixes
Identical to features - branch `hotfix/<description>` from `main`, PR, same gates, merge. "Hotfix" signals priority and
shows up in history; it does not bypass anything.

### 5.3 Rollback
Preferred: revert the bad PR through a new `hotfix/revert-…` PR (keeps `main` truthful and redeploys automatically).
Emergency: in the Cloudflare dashboard (Workers -> *quizzy* -> Deployments) roll back to a previous version, then follow up
with the revert PR so the next merge does not redeploy the bad code.

### 5.4 Cloudflare configuration (the parts that must match)
| Setting | Value | Why |
|---|---|---|
| Worker name | `quizzy` | must equal `name` in `wrangler.toml`, otherwise the build fails |
| Git repository / production branch | `nijmathur/quizzy`, `main` | deploys on merge |
| Build command | `npm run build` | produces `dist/` |
| Deploy command | `npx wrangler deploy` | uses the pinned Wrangler and `[assets]` in `wrangler.toml` |
| Non-production branch builds | disabled | production builds from `main` only; PR branches are validated by GitHub CI |
| Node version | from `.nvmrc` (22); or build variable `NODE_VERSION=22` | Vite 7 needs ≥ 20.19 |
| Build variables / secrets | **none required** | the app has no secrets and no runtime configuration |
| Build token | the account's existing Workers Builds token (reused) | a dedicated token for this Worker would be cleaner |
| Custom domain | attached in the Cloudflare dashboard (Worker, Settings, Domains and Routes), not declared in the repository; the public address is listed only in the README |

`wrangler.toml` serves `./dist` with `not_found_handling = "single-page-application"` so deep links (`/progress`) work;
this replaces the former `public/_redirects`.

## 6. Security architecture

| Area | Measure |
|---|---|
| Attack surface | static files only; no server code, cookies, auth or API |
| XSS | all dynamic text rendered through React; no `dangerouslySetInnerHTML`, `innerHTML` or `eval` |
| Admin page | unauthenticated by design; it edits only the visitor's own browser storage |
| Secrets | none in repo, bundle or GitHub; Cloudflare credentials are never stored in GitHub |
| Supply chain | lockfile + `npm ci`; third-party Actions pinned to commit SHAs; Wrangler pinned; `permissions: contents: read` on workflows; `persist-credentials: false` |
| Change control | protected `main`, required checks, mandatory PRs ([section 5.1](#section-5-1)) |
| Untrusted input | stored questions and history are validated on load (`isQuestion`, `isAttempt`, try/catch), URL parameters go through `safeDecode`, and storage failures are tolerated |
| Response headers | `public/_headers`: strict Content-Security-Policy (same-origin scripts, no framing, no plugins), `nosniff`, no referrer, restricted Permissions-Policy, HSTS, long cache for hashed assets. Tested in a real browser against the production build |
| Repository settings | secret scanning and push protection on, Dependabot alerts on, read-only workflow token, approval needed for outside contributors' workflows, no deploy keys, webhooks or Actions secrets |
| Dependencies | `npm audit` is clean for production dependencies. Remaining advisories are in Wrangler's local dev server only |
| Legal and privacy | disclaimer and privacy notice linked from every page ([DISCLAIMER.md](../DISCLAIMER.md), [PRIVACY.md](../PRIVACY.md)); `src/privacy.test.ts` fails if code adds cookies, network calls or tracking |

## 7. Quality architecture

| Layer | Tooling | Covers |
|---|---|---|
| Static | `tsc -b` (strict), ESLint | types, hooks rules, sparse arrays in data files |
| Data | `src/data/questions.test.ts` | integrity of all 5,782 questions |
| Unit | `useQuestions.test.tsx`, `useProgress.test.tsx` | storage, migration, CRUD, aggregation |
| Component / flow | `QuizFlow.test.tsx`, `AppRoutes.test.tsx` | a full quiz, results, home flow, disclaimer |
| Build | `vite build` | bundle compiles |
| Manual | checklist in AGENTS.md | Admin form, Progress/History pages, real-browser behaviour |

<a id="section-8"></a>

## 8. Capacity, limits and scaling path

- **Bundle:** ~2.2 MB (~480 KB gzip) because every question ships to every visitor. If the bank doubles, split per
  subject into lazily imported chunks (`import()`).
- **`localStorage`:** bank (~2.0 M chars) + history (full copies of questions per attempt) approach the ~5 M character limit.
  Mitigations, in order: store question **ids** (not copies) in attempts; cap history length; move to IndexedDB.
- **Quiz size:** 15 questions per session, unseen first. With at least 60 questions per topic, about 4 sessions in a row have no repeats.
- **Concurrency/traffic:** static assets on Cloudflare's edge; no server scaling concerns.

<a id="section-9"></a>

## 9. Architecture decisions and known debt

| # | Decision / debt | Rationale or consequence |
|---|---|---|
| D1 | Client-only, `localStorage` | simplest, private; no cross-device sync |
| D2 | Seed bank bundled in JS, merged by id with a version number | users receive new/corrected questions without server; see [section 4.4](#section-4-4) |
| D3 | Tailwind v4 `source(none)` + explicit `@source` globs in `src/index.css` | scanning `src/data` choked the build on megabytes of text; **any new top-level source folder needs its own `@source` line** or its classes won't be generated |
| D4 | Cloudflare builds and deploys; GitHub only gates | no deploy credentials in GitHub; PR gates still guarantee tested code reaches `main` |
| D5 | Worker + static assets instead of Pages | Cloudflare's current direction; requires `wrangler.toml` `[assets]` and the Worker name to match |
| Debt | History is unbounded and stores question copies | see [section 8](#section-8) |
| Debt | Question content was largely machine-generated and has not been independently reviewed | see [SRS section 9](SRS.md#section-9) |
| Debt | Level codes (JSC, MB1 and so on) and the subject id `brainBee` are kept for compatibility with data already stored in browsers | screens show plain names; renaming the ids would need a storage migration |
