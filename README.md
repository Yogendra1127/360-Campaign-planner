# EDMO 360 Campaign Planner — Connected University

An end-to-end admissions campaign planning workbench built for the fictional institution **Connected University**. Marketing users turn an event brief into reviewed, compliance-validated, approved, and simulated live multi-channel campaigns — with full server-side enforcement, role-based access control, offline/LLM text generation, chat-based drafting, and a persistent audit log.

> **Fictional Data Notice:** All institution details, campaigns, and user accounts are fictional and use the `@example.edu` domain.

---

## Quick Start (≤ 5 Commands)

```bash
git clone <your-repo-url>
cd edmo-360-campaign-planner
npm install
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. No API keys or external database are required to run locally — the offline template engine and JSON file store initialize automatically on first request.

### Optional Production Build Commands

```bash
npm run typecheck
npm run lint
npm run build
npm start
```

---

## Demo Accounts (Role-Based Access)

Authentication uses an HMAC-SHA256 signed `HttpOnly` cookie session (`/api/auth/session`). Pick a demo user from the sign-in screen or switch roles anytime in the top navbar:

| Name | Email | Role | Access |
| --- | --- | --- | --- |
| **Maya Patel** | `maya.patel@example.edu` | `MARKETING` | Full access to Campaign Planner, assets, launches, CPR config, chat & audit log |
| **Elena Chen** | `elena.chen@example.edu` | `MARKETING` | Full access (useful for testing multi-user audit history) |
| **Daniel Brooks** | `daniel.brooks@example.edu` | `ADMISSIONS_ADVISOR` | Blocked in both UI and API (`HTTP 403 Forbidden` on all planner endpoints) |

---

## Architecture Sketch

```mermaid
flowchart TD
  UI["Next.js App Router UI (React + Tailwind)"]
  Chat["AI Chat Planning Panel (Stretch Goal)"]
  Auth["Signed Session Cookie Auth (src/lib/auth.ts)"]
  API["Next.js API Route Handlers (src/app/api/**)"]
  WF["Workflow Service Layer (src/lib/workflow.ts)"]
  Val["Shared Validation Engine (src/lib/validation.ts)"]
  Gen["TextGenerator Interface (src/lib/generators)"]
  Tpl["TemplateTextGenerator (Offline Default)"]
  LLM["LlmTextGenerator (Optional OpenAI-Compatible)"]
  Store["Atomic JSON File Store (src/lib/store.ts)"]

  UI --> API
  Chat --> API
  API --> Auth
  Auth -->|401/403 enforced| API
  API --> WF
  WF --> Val
  WF --> Gen
  Gen --> Tpl
  Gen --> LLM
  WF --> Store
```

### Core Layers

- **`src/types/domain.ts`** — Shared TypeScript interfaces for briefs, recommendations, assets, launches, validation issues, roles, and audit events.
- **`src/lib/validation.ts`** — Pure server-enforced validation rules (brief bounds, Google Search 30/90 char limits, prohibited admission/guaranteed-outcome claims, required email-consent field, launch eligibility).
- **`src/lib/generators/`** — Unified `TextGenerator` interface with two implementations:
  1. `TemplateTextGenerator` (offline, deterministic, multiple copy variations per channel).
  2. `LlmTextGenerator` (optional; reads `LLM_API_KEY` or `OPENAI_API_KEY` from env vars, gracefully falls back to template if unconfigured/unreachable).
- **`src/lib/workflow.ts`** — Core business logic enforcing plan approval gates, asset generation only for approved channels, approval reset on edit/regeneration, explicit launch confirmation, and audit event recording.
- **`src/lib/auth.ts`** — HMAC-SHA256 signed session tokens with `timingSafeEqual` verification and `requireMarketingRole()` guard.
- **`src/lib/store.ts`** — Atomic write JSON persistence (`./data/edmo360-store.json` locally; falls back to OS temp dir on read-only serverless hosts like Vercel).
- **`src/app/api/**`** — Thin RESTful route handlers enforcing authentication, RBAC (`401`/`403`), and validation (`422`).

---

## Data Model

All state is stored persistently in `EdmoDatabase`:

- **`cprConfig`**: `Record<ChannelKey, number>` — configurable cost-per-registration per channel (`meta`, `linkedin`, `google_search`, `retargeting`, `organic_social`, `email`).
- **`campaigns[]`**:
  - `id`, `status` (`DRAFT_BRIEF | RECOMMENDATIONS_READY | PLAN_APPROVED | LAUNCHED`)
  - `brief`: event type, program, title, date, time, target audience, registration goal, paid campaign budget
  - `recommendations[]`: channel, audience, rationale, editable budget, `cprAtCalculation`, `estimatedRegistrations`, `selected`, `approved`
  - `assets[]`: channel-specific `ad_copy` (for approved channels only), 1 `landing_page`, 1 `registration_form` — each tracking `status` (`draft | approved`), `variationIndex`, `content`, `validationIssues[]`, `generatorProvider`, `approvedBy`, `approvedAt`
  - `planApprovedAt`, `planApprovedBy`, `launchRecordId`, `createdBy`, timestamps
- **`launches[]`**: persistent simulated launch records with `channels[]`, simulated platform IDs (`SIM-META-...`), budgets, estimated registrations, asset count, `launchedBy`, `launchedAt`, status `LIVE`.
- **`auditLog[]`**: immutable chronological events containing `id`, `timestamp`, `user` (`id`, `name`, `email`, `role`), `action`, `entityType`, `entityId`, `campaignId`, `campaignTitle`, `details`, `metadata`.

---

## Key Technical & Product Decisions

1. **Full-stack Next.js App Router + TypeScript** — Keeps frontend, server-side enforcement API routes, and shared validation types in a single deployable repository optimized for Vercel.
2. **File-backed atomic JSON persistence (zero native build dependencies)** — Guarantees zero-setup local persistence across reloads with no Docker or native SQLite addon issues on Windows or serverless deploys. An `EDMO_DATA_FILE` env var isolates test runs cleanly.
3. **Draft-save with approval-gate blocking** — Users can intentionally edit an asset to break a policy rule (e.g., 35-char Google headline or toggling off Email Consent) and save the draft, so they can directly observe the **server-side `HTTP 422` validation block** when attempting approval. Any edit or regeneration automatically clears prior approval status.
4. **Disclaimer-aware compliance matcher** — Prohibited promise detection catches admission/outcome guarantees (*"guaranteed admission"*, *"100% job placement"*, *"automatic acceptance"*, etc.) while ignoring explicit safe disclaimers (*"Attendance does not guarantee admission"*).
5. **Real channel CPR formula everywhere** — `Estimated registrations = Math.round(budget ÷ channel CPR)`. Updating CPR settings recalculates all active (non-launched) campaigns and writes an audit entry.
6. **Chat planning never bypasses guardrails** — The AI Planning Assistant (`POST /api/chat/plan`) parses plain-language prompts (e.g., *"Plan a webinar for the Online MBA on Jan 14 with $4,000."*) into the exact same brief workflow, requires confirmation before generating/approving/launching, and enforces identical RBAC and audit logging.
7. **Serverless hosting note** — On Vercel's ephemeral serverless filesystem, writes fall back to `os.tmpdir()`. For durable multi-region production persistence, `src/lib/store.ts` is isolated so it can be swapped for Postgres (e.g., Neon/Supabase) or Upstash Redis without changing workflow or UI layers.

---

## Environment Variables

Copy `.env.example` to `.env.local` if you want to customize settings (all variables are optional):

| Variable | Default | Purpose |
| --- | --- | --- |
| `SESSION_SECRET` | dev fallback | Strong random secret for signing `HttpOnly` session cookies |
| `EDMO_DATA_FILE` | `./data/edmo360-store.json` | Custom path for JSON store persistence |
| `TEXT_GENERATOR_PROVIDER` | `template` | `template`, `llm`, or `auto` (uses LLM if key present) |
| `LLM_API_KEY` / `OPENAI_API_KEY` | unset | Optional OpenAI-compatible API key (never committed) |
| `LLM_BASE_URL` | `https://api.openai.com/v1` | Optional OpenAI-compatible base URL |
| `LLM_MODEL` | `gpt-4o-mini` | Optional model identifier |

---

## Automated Tests

14 Vitest tests across `tests/validation.test.ts` and `tests/workflow-and-rbac.test.ts` cover:

1. Google headline at exact 30-char limit accepted.
2. Google headline over 30 chars rejected.
3. Google description at exact 90-char limit accepted.
4. Google description over 90 chars rejected.
5. Prohibited admission / guaranteed outcome claims rejected (plus safe disclaimer check).
6. Registration form missing or disabling email-consent field rejected; valid consent accepted.
7. Admissions Advisor blocked with `403 Forbidden` across all planner API endpoints.
8. Unauthenticated API requests rejected with `401 Unauthorized`.
9. Launch blocked when one or more required assets remain unapproved.
10. Launch blocked without explicit confirmation (`confirmed: true`) and allowed after all assets are approved and confirmed.
11. Audit log records approvals, edits, and launches with user, timestamp, and action.
12. Editing an approved asset resets status to draft and blocks re-approval on invalid Google copy.
13. Offline template generator produces 4–6 recommendations, compliant copy, and parses chat requests without an API key.
14. CPR calculation formula verified accurately.

Run tests anytime with:

```bash
npm test
```

---

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new) (Framework Preset: **Next.js**).
3. Optionally set `SESSION_SECRET` (and `LLM_API_KEY` / `TEXT_GENERATOR_PROVIDER=auto` if enabling live LLM generation).
4. Click **Deploy**.

> **Note:** For long-term production deployments beyond a prototype demo, swap `src/lib/store.ts` to a managed Postgres or Redis database so state persists permanently across serverless cold starts and instances.

---

## What I Would Build Next

- **Managed Postgres + Prisma/Drizzle adapter** replacing the JSON file store for true multi-user concurrency, transactions, and immutable append-only audit storage.
- **Enterprise SSO & Granular RBAC** (e.g., SAML/OIDC with Creator, Compliance Reviewer, Publisher, and Read-Only Advisor roles plus dual-approval thresholds for high budgets).
- **Live Ad Platform & CRM Connectors** pushing approved assets to Meta, LinkedIn, Google Ads, and Slate/Salesforce via official APIs with real spend pacing alerts.
- **A/B Testing & Attribution Dashboard** comparing predicted CPR vs. actual registration performance and feeding historical CPR back into recommendations.
- **Accessibility & Localization Checks** extending the compliance engine to verify alt text, WCAG contrast hints on landing pages, and brand-voice scoring.

---

## How AI Coding Tools Were Used

This project was built using AI-assisted software engineering (Antigravity / Gemini) for architecture scaffolding, TypeScript domain modeling, API route handler implementation, UI component styling, and test generation. All generated code, server-side validation rules (character boundary checks, disclaimer-safe regexes, RBAC enforcement, explicit launch gates), and automated tests were reviewed, executed, and verified locally via `tsc --noEmit`, `vitest run`, `eslint`, and `next build`. No real secrets, credentials, or personal student data were used or committed.
