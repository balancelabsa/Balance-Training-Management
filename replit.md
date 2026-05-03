# Balance Training & Competency Management System (TCMS)

Full-stack bilingual (English/Arabic, LTR/RTL) web application for medical-lab training, competency assessment, exams, certificates with QR verification, notifications, audit trail, reports, and settings.

## Stack

- **Frontend**: React + Vite + TypeScript, Wouter routing, TanStack Query, Shadcn UI, Tailwind. `artifacts/balance-tcms` (path `/`).
- **Backend**: Express + TypeScript + Drizzle ORM + Postgres. `artifacts/api-server` (path `/api`).
- **Contract**: OpenAPI 3.1 in `lib/api-spec/openapi.yaml` → generates Zod schemas (`@workspace/api-zod`) and React Query hooks (`@workspace/api-client-react`) via `pnpm --filter @workspace/api-spec run codegen`.
- **DB schema**: `lib/db/src/schema/index.ts`; pushed via `pnpm --filter @workspace/db run push`.
- **Auth**: cookie session (`tcms_session`, httpOnly, sameSite=lax, `secure` in production), bcryptjs hashing.

## Default credentials (seeded on first boot)

- `admin@balancelab.sa` / `Admin@12345` — Super Admin
- `quality@balancelab.sa` / `Quality@12345` — Quality Manager
- `trainer@balancelab.sa` / `Trainer@12345` — Trainer

## Modules

- Auth (login/logout/me)
- Dashboard (stats, department compliance, competency status, recent activity, upcoming trainings)
- Employees (CRUD + per-employee profile with training/exams/competencies/certificates/audit)
- Departments / Branches / Job Titles (CRUD)
- Training Plans (with target employees, learning outcomes, validity, exam/competency/certificate flags)
- Training Sessions (scheduling + attendance recording)
- Exams (questions stored as JSON; attempt submission auto-grades and records score/passed)
- Competencies (criteria-based assessment, approve workflow)
- Certificates (auto-numbered, QR token; public `/api/certificates/verify/:code` endpoint)
- Notifications (per-user + broadcast)
- Audit log (all mutations recorded with user, IP, before/after JSON)
- Settings (org info, defaults)
- Users management
- Reports (training-by-employee, expiring competencies)

## Seed data

12 employees across 6 departments (Hematology, Microbiology, Chemistry, Histopathology, Blood Bank, Quality & Safety), 3 branches, 5 job titles, 5 training plans, 3 training sessions, 2 exams, 5 attempts, 4 competencies, 4 certificates, 3 notifications.

## Routing notes

- `/api/auth/*` and `/api/certificates/verify/:code` are public; all other `/api/*` requires the session cookie.

## Conventions

- Drizzle `numeric` columns return as strings — routes coerce to `Number(...)` when matching OpenAPI schema (`exams.passingScore`, `examAttempts.score`, `settings.defaultPassingScore`).
- All mutations go through `lib/audit.ts` to record an entry in `audit_logs`.
- Frontend i18n via `src/lib/i18n.tsx` Context; toggle sets `document.documentElement.dir` for RTL.
- Responsive shell: `AppShell` uses persistent sidebar at `lg:` (≥1024px) and a slide-in drawer below that, mirrored for RTL. Global CSS in `src/index.css` enforces `box-sizing: border-box`, `100dvh` root, `overflow-wrap: anywhere`, and `min-w-0` on flex children so long content never breaks the layout.

## Commands

- Typecheck: `pnpm run typecheck`
- Codegen: `pnpm --filter @workspace/api-spec run codegen`
- DB push: `pnpm --filter @workspace/db run push`
