# CampusMind AI

**A centralized, intelligent campus operations platform — scheduling, academics, and the full ERP around them, in one multi-tenant workspace.**

[![CI](https://github.com/subhranshu28-tech/Campus-Mind-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/subhranshu28-tech/Campus-Mind-AI/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Python 3.11–3.13](https://img.shields.io/badge/python-3.11--3.13-blue)](https://www.python.org/)
[![Node 20+](https://img.shields.io/badge/node-20%2B-green)](https://nodejs.org/)
[![Django 5.1](https://img.shields.io/badge/Django-5.1-092E20)](https://www.djangoproject.com/)
[![React 18](https://img.shields.io/badge/React-18-61DAFB)](https://react.dev/)

CampusMind AI replaces scattered spreadsheets and manual coordination with a single API-backed workspace: constraint-based timetabling, faculty availability and substitutions, exam planning, attendance, notices, and the surrounding academic ERP modules. Every record is scoped to a college tenant, and every privileged action is role-checked and audit-logged.

---

## Live demo

| Target | URL |
| --- | --- |
| Web app (GitHub Pages, live) | <https://subhranshu28-tech.github.io/Campus-Mind-AI/> |
| Supabase Auth sign-in | <https://subhranshu28-tech.github.io/Campus-Mind-AI/supabase-login> |
| Web app (Render) | <https://smart-campus-erp-frontend.onrender.com> |
| Web app (Vercel, previous) | <https://campusmind-app.vercel.app> |
| API | <https://smart-campus-erp-api.onrender.com> |
| API docs (Swagger) | <https://smart-campus-erp-api.onrender.com/api/docs/> |
| Health check | <https://smart-campus-erp-api.onrender.com/healthz/> |

Sign in with your username or registered mobile number; if 2FA is enabled, enter the authenticator code (or a recovery code) after your password. Setup lives in **profile → Security**.

The demo runs on free plans. The API sleeps after about 15 minutes of inactivity, so the first request after idle can take 30–60 seconds. Free PostgreSQL instances are temporary — use a paid, persistent database for real data.

---

## Why CampusMind AI

| Problem | How CampusMind addresses it |
| --- | --- |
| Timetables built by hand | OR-Tools **CP-SAT optimizer** assigns every weekly class to a conflict-free weekday, period, and room |
| Faculty availability ignored | Availability constraints, substitution suggestions, and leave-driven cover |
| Rooms and labs overbooked | Capacity and lab-eligibility rules enforced during scheduling |
| Exam clashes | Room, section, invigilator, availability, and recurring-class conflict checks |
| Disconnected departments | Notices, events, assignments, fees, library, hostel, transport, and placements in one system |
| Multi-institution use | One isolated workspace per college with application-level tenant scoping |
| No accountability | Append-only, **hash-chained audit log** with per-college verification |

---

## Feature highlights

### 🗓️ Intelligent scheduling
- **Constraint-based timetable generation** with OR-Tools CP-SAT.
- Faculty weekly availability (available-only or unavailable-block modes).
- Room capacity and laboratory eligibility.
- Section / faculty / room collision prevention across semesters.
- Preferences for earlier periods and tighter-fitting rooms.
- Soft per-teacher daily load balancing.
- Configurable weekdays, periods per day, and period times per college.
- Live conflict check before moving a class (`dry_run`).
- Excel export by section, faculty, or room.

### 🎓 Academic operations
- Departments, academic years, courses, semesters, sections, subjects.
- Student and faculty profiles with password-hashed accounts.
- Daily attendance with duplicate prevention and corrections.
- Teaching assignments and workload tracking.
- Subject notes and previous-year question papers (PDF, assignment-scoped).
- Recorded lectures — teachers add unlisted YouTube recordings by class and section; students only see lectures for their own class and section and watch them in an embedded player with search and subject filters; teachers manage their own lectures while admins/HODs manage all in scope.
- Exam schedules with automatic invigilation planning.
- Faculty leave requests, approvals, and conflict-free substitute assignment.

### 🏫 Campus ERP modules
- **Notices & events** — audience targeting and email delivery.
- **Assignments** — assignment lifecycle plus student submissions and grading.
- **Fees** — fee structures, invoices, and payments.
- **Library** — catalogue and issue/return tracking.
- **Hostel** — hostels, rooms, and allocations.
- **Transport** — routes, vehicles, and student transport allocation.
- **Placements** — companies, job postings, and applications.

### 📊 Insights & coordination
- Dashboard metrics backed by real database counts.
- Room utilisation, demand heatmap, idle slots, and rule-based insights.
- In-app notifications and a notification bell.
- Optional AI assistant using a configured OpenAI-compatible key, a keyless public fallback, or a browser fallback when server egress is blocked.
- Swagger / ReDoc API documentation.

### 🔐 Security & tenancy
- Secure-by-default production settings (`DEBUG=False`).
- JWT authentication with refresh-token rotation and logout blacklisting.
- Optional TOTP second factor with single-use recovery codes.
- Mobile-number sign-in alongside username login.
- College-aware login and role checks.
- Tenant-scoped querysets and write validation.
- Tamper-evident audit-log hash chain.
- CSP and hardening headers, throttling, and optional S3/CDN media.

---

## Architecture

```mermaid
flowchart LR
  U[React SPA<br/>Vite + Tailwind] -->|JWT over HTTPS| API[Django REST API<br/>DRF + SimpleJWT]
  API --> DB[(PostgreSQL)]
  API --> C[(Redis<br/>cache / throttling)]
  API --> M[(S3-compatible<br/>media storage)]
  API --> OR[OR-Tools CP-SAT<br/>timetable engine]
  API --> MAIL[SMTP<br/>notices / password reset]
  API --> LLM[Optional LLM<br/>OpenAI-compatible]
```

### Tech stack

| Layer | Technology |
| --- | --- |
| Backend | Django 5.1, Django REST Framework, SimpleJWT |
| Optimisation | Google OR-Tools CP-SAT |
| Background jobs | Celery (Redis broker; inline fallback) |
| Database | PostgreSQL (SQLite for local development) |
| Cache / throttling | Redis (optional; in-memory fallback) |
| Frontend | React 18, Vite, Tailwind CSS, React Router, Recharts, Lucide, qrcode.react |
| Testing | Django `TestCase`, Vitest, React Testing Library |
| Delivery | GitHub Pages, GitHub Actions, Docker Compose, Render Blueprint, nginx |

---

## Quick start

### Option A — Docker (fastest)

```bash
cp .env.example .env
# set a long random DJANGO_SECRET_KEY and a private POSTGRES_PASSWORD
docker compose up --build
```

This starts PostgreSQL, Redis, the Django API (`http://localhost:8000`), and an nginx-served React build (`http://localhost:8080`). Migrations and `collectstatic` run automatically at container start.

### Option B — Local development

**Requirements:** Python 3.11–3.13, Node.js 20+, and PostgreSQL 15+ (or SQLite).

1. Configure the environment:

   ```bash
   cp .env.example .env
   ```

   Set a long random `DJANGO_SECRET_KEY`. Keep `DJANGO_DEBUG=true` for local work. Leave `POSTGRES_HOST` unset to use SQLite, or set it to `localhost` to use the Docker database.

2. Install and migrate the backend:

   ```bash
   python -m venv .venv
   source .venv/bin/activate        # Windows: .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   python manage.py migrate
   python manage.py createsuperuser
   python manage.py runserver
   ```

3. Start the frontend in a second terminal:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. Open `http://localhost:5173` and sign in.

> **Demo data:** `python manage.py seed_demo` builds a small college with faculty, students, rooms, and a deterministic conflict-free timetable. Pass `--password` to choose the demo password; otherwise one is printed.

> **Python 3.14 note:** OR-Tools does not yet publish wheels for Python 3.14. Run the optimizer and full test suite on Python 3.11–3.13 (CI uses 3.13). `seed_demo` works without OR-Tools.

---

## API at a glance

Interactive docs are available at **`/api/docs/`** (Swagger) and **`/api/redoc/`**, with the OpenAPI schema at **`/api/schema/`**.

### Authentication
| Endpoint | Purpose |
| --- | --- |
| `POST /api/auth/register-college/` | Create a college tenant and its first admin |
| `POST /api/auth/token/` | JWT login by username or mobile number (college-aware; returns a 2FA challenge when enabled) |
| `POST /api/auth/2fa/setup/` | Generate a pending TOTP secret and QR URL |
| `POST /api/auth/2fa/enable/` | Confirm a code and receive one-time recovery codes |
| `POST /api/auth/2fa/verify/` | Exchange a login challenge plus code/recovery code for JWTs |
| `POST /api/auth/2fa/disable/` | Turn off 2FA with a current code or recovery code |
| `POST /api/auth/2fa/recovery-codes/` | Regenerate single-use recovery codes |
| `POST /api/auth/token/refresh/` | Rotate access/refresh tokens |
| `POST /api/auth/logout/` | Revoke the refresh token server-side |
| `GET /api/auth/me/` | Current profile and role |
| `PATCH /api/auth/me/` | Add, change, or clear the account's mobile number |
| `GET /healthz/` | Liveness / database readiness probe |

### Scheduling & operations
| Endpoint | Purpose |
| --- | --- |
| `POST /api/timetable/generate/` | Generate a conflict-free timetable |
| `POST /api/timetable/generate/async/` | Queue generation; poll `/api/timetable/jobs/{id}/` |
| `GET /api/timetable/entries/` | Read timetable entries |
| `GET /api/timetable/entries/{id}/substitutions/` | Subject-qualified substitute suggestions |
| `POST /api/timetable/entries/{id}/move/` | Conflict-checked class move |
| `POST /api/exams/auto-schedule/` | Preview and publish exam schedules |
| `GET /api/analytics/overview/` | Utilisation, heatmap, idle slots, insights |
| `GET /api/exports/timetable/?scope=section&id=…` | Excel export |
| `/api/leaves/`, `/api/substitutions/` | Leave approval and cover |
| `/api/notifications/`, `/api/audit-logs/` | Coordination and audit trail |

### Campus records
`/api/departments/`, `/api/students/`, `/api/faculty/`, `/api/academic-years/`, `/api/courses/`, `/api/semesters/`, `/api/sections/`, `/api/subjects/`, `/api/attendance/`, `/api/classrooms/`, `/api/teaching-assignments/`, `/api/faculty-availability/`, `/api/exam-schedules/`, `/api/subject-notes/`, `/api/question-papers/`, `/api/recorded-lectures/` (plus `/api/recorded-lectures/subjects/` for scoped subject filter options).

### ERP modules
| Module | Endpoints |
| --- | --- |
| Notices & events | `/api/notices/`, `/api/events/` |
| Assignments | `/api/assignments/`, `/api/submissions/` |
| Fees | `/api/fee-structures/`, `/api/invoices/`, `/api/payments/` |
| Library | `/api/books/`, `/api/book-issues/` |
| Hostel | `/api/hostels/`, `/api/hostel-rooms/`, `/api/hostel-allocations/` |
| Transport | `/api/transport-routes/`, `/api/vehicles/`, `/api/student-transport/` |
| Placements | `/api/companies/`, `/api/job-postings/`, `/api/placement-applications/` |

All list endpoints support pagination, search, ordering, and filters. Campus administrators can manage every record in their college; HODs can manage records in their own department; faculty can read; students are limited to their own portal and assigned resources. Duplicate college-scoped names and codes (departments, academic years, classrooms, and ERP records) are rejected with a `400` and a field-level message.

---

## Recorded lectures

The **Recorded lectures** workspace lets teachers share YouTube-hosted lecture recordings with a specific class and section.

- **Teacher/admin workflow:** open **Recorded lectures → Add lecture** and enter the title, optional description, subject, class (semester), section, and a YouTube URL.
- **Supported links:** standard `youtube.com/watch?v=…` links, `youtu.be/…`, Shorts, Live, `/embed/…`, and `youtube-nocookie.com` links. Only the parsed 11-character video ID is stored, so the raw URL is never returned or displayed as text.
- **Student experience:** the lecture plays inside the CampusMind AI page through a `youtube-nocookie.com` embed. There is no share or copy-link button and no visible URL. Students only see lectures assigned to their own section/class and college, with search and subject filters.
- **Permissions:** faculty can create lectures for subjects and sections they are assigned to and manage the lectures they created; admins and HODs can manage lectures in their scope. Students have read-only access to their own section's lectures.
- **Validation:** the subject and section must belong to the selected class and the caller's college, and malformed or non-YouTube URLs are rejected.

The backend endpoints are `/api/recorded-lectures/` (list/create/update/delete, with `search` and `subject` filters) and `/api/recorded-lectures/subjects/` (subject filter options scoped to the caller).

---

## How the scheduler works

1. Create a department, faculty, academic year, course, semester, section, and subjects.
2. Register active classrooms and laboratories with real seat capacity.
3. Add teaching assignments (section + subject + faculty + periods per week).
4. Optionally add faculty availability rows. Unavailable rows always block a slot; if available rows exist, only those periods are schedulable.
5. Generate the timetable. CP-SAT assigns each weekly lesson to a weekday, period, and eligible room while avoiding section/faculty/room collisions and preserving other semesters.
6. Review substitution suggestions, move classes with live conflict checks, and plan exams with clash detection.

The timetable defaults to **Monday–Friday, eight periods per day**, and both are configurable per college (period times too). Exam sessions use the same working days. The optimizer is a constraint solver, not a generative model — every assignment is an inspectable database record.

---

## Testing

```bash
# Backend — full suite (191 tests)
python manage.py test apps

# Frontend — unit/component tests (87 tests)
cd frontend && npm test

# Frontend production build + dependency audit
npm run build
npm audit --audit-level=high
```

Backend coverage includes authentication, mobile login, TOTP enrollment/verification/recovery, token revocation, tenant isolation, audit-chain verification, academic and attendance workflows, OR-Tools scheduling, asynchronous job lifecycle, substitutions, exam planning, analytics/export, notices, every ERP module (assignments, fees, library, hostel, transport, placements, recorded lectures) including cross-tenant write rejection and student row scoping, duplicate college-scoped record validation (`400` instead of an integrity error), and student self-service for assignment submissions and job applications. Frontend tests cover the API auth/refresh interceptors, two-step login with 2FA, the Security page, Supabase client/auth/protected routes (including subpath redirect URLs), the notification bell, module CRUD flows, pagination, the error boundary, recorded lecture playback/management/filtering, and the student self-service portal.

CI runs on every push and pull request: critical lint, `check --deploy`, migration drift, the full backend suite with coverage, frontend tests, a production build, and `npm audit`.

---

## Multi-college tenancy

Each college is an isolated workspace. Registration creates the `College` tenant and its first `college_admin` in one transaction; college codes and slugs are unique.

- API querysets and related-object writes are filtered by the authenticated user's `college_id`.
- Operations, exports, analytics, and the optimizer share the same boundary.
- Users without a college receive no tenant data.
- `super_admin` is scoped to its assigned college — it is not a cross-tenant bypass.
- Existing data is preserved by migrations and assigned to a `LEGACY` workspace.

Before opening public registration, rehearse the tenant migration on staging and run a two-tenant isolation smoke test.

---

## Security & configuration

| Variable | Purpose |
| --- | --- |
| `DJANGO_SECRET_KEY` | Required in production; at least 50 characters |
| `DJANGO_DEBUG` | Defaults to `False`; opt in locally with `true` |
| `DJANGO_ALLOWED_HOSTS` / `CORS_ALLOWED_ORIGINS` | Host and origin allow-lists |
| `DATABASE_URL` or `POSTGRES_*` | PostgreSQL connection |
| `REDIS_URL` | Shared cache and throttle counters across workers |
| `EMAIL_*`, `DEFAULT_FROM_EMAIL`, `PASSWORD_RESET_URL` | Password reset and notice email |
| `AWS_*` | Optional S3-compatible persistent media |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | Optional server-side LLM assistant; without a key it uses a keyless public fallback (`AI_KEYLESS_FALLBACK=0` disables) |
| `TIMETABLE_ASYNC_EAGER` | Run timetable generation inline instead of dispatching to Celery (also used when `REDIS_URL` is unset) |
| `TWO_FACTOR_RATE`, `TWO_FACTOR_VERIFY_RATE` | Rate limits for 2FA enrollment and login verification |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Public Supabase project URL and publishable key for the React SPA (`frontend/.env.local` / GitHub Actions variables) |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_JWKS_URL`, `SUPABASE_SECRET_KEY` | Optional backend Supabase settings (keep `SUPABASE_SECRET_KEY` server-side only; never expose in frontend env vars) |

### Supabase integration & Auth

Alongside the Django SimpleJWT campus workspace auth (`/login`), the frontend includes Supabase Auth and reusable protected routes (`frontend/src/services/supabase.js`, `frontend/src/context/SupabaseAuthContext.jsx`, `frontend/src/components/ProtectedRoute.jsx`):

- **`/supabase-login`** — Email/password sign-in, sign-up with email confirmation, forgot-password emails, and recovery password updates.
- **`/supabase`** — Protected account page guarded by `<ProtectedRoute require="supabase">`. Sessions are validated server-side with `supabase.auth.getUser()` (not `getSession()` alone), and role checks read strictly from `app_metadata.role` (never user-editable `user_metadata`).
- **Supabase Postgres on Django** — Setting `DATABASE_URL` to a `*.supabase.co` or `*.pooler.supabase.com` connection string automatically enables `sslmode=require` (unless overridden via `DATABASE_SSL_REQUIRE` or `?sslmode=disable`). Using the transaction pooler (port `6543`) automatically sets `CONN_MAX_AGE=0`, `DISABLE_SERVER_SIDE_CURSORS=True`, and `prepare_threshold=None`.
- **Redirect URLs** — Add your local and deployed `/supabase-login` and `/supabase-login?mode=recovery` URLs under **Authentication → URL Configuration** in the Supabase dashboard.

### Two-factor authentication

Open the profile menu → **Security** to enroll an authenticator app (TOTP,
6-digit codes, 30-second steps). Once enabled, sign-in issues a short-lived
challenge that must be exchanged for JWTs using a current code or one of eight
single-use recovery codes. Codes cannot be replayed, and a password change
invalidates any pending challenge. 2FA is opt-in per user.

### Mobile number sign-in

Add a mobile number under profile → **Security** (or during college
registration), then sign in with that number instead of your username. Full
numbers (`+91 98765 43210`) and national numbers (`98765 43210`) both work;
formatting is stripped and each number is unique across the workspace. Username
sign-in keeps working, and 2FA still applies after a mobile-number login. Demo
seed accounts use `9876500001`–`9876500006` for faculty and `9876500101`–`06`
for students.

Additional protections: JWT refresh rotation with blacklisting, optional TOTP second factor with one-time recovery codes, CSP and hardening headers, HSTS/secure cookies in production, scoped throttling, and a tamper-evident audit log. See [SECURITY.md](SECURITY.md) for the deployment checklist and vulnerability reporting.

---

## Deployment

- **GitHub Pages (live frontend)** — `.github/workflows/pages.yml` builds `frontend/` on pushes to `main` (or manual dispatch) with `VITE_BASE_PATH=/<repo>/`, copies `dist/index.html` to `dist/404.html` for SPA routing, and deploys to `https://subhranshu28-tech.github.io/Campus-Mind-AI/`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (and optionally `VITE_API_URL`) as GitHub Actions **Variables**. `https://subhranshu28-tech.github.io` is allow-listed in Django CORS/CSRF settings by default.
- **Render Blueprint** (`render.yaml`) — Django API, PostgreSQL, and optional React static site (includes `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` placeholders).
- **Docker Compose** — PostgreSQL, Redis, Django, Celery worker, nginx/React (nginx CSP `connect-src` allows `https://*.supabase.co` and `wss://*.supabase.co`, and `frame-src` allows YouTube embeds from `https://www.youtube.com` and `https://www.youtube-nocookie.com`).
- **Vercel (previous)** — `vercel.json` remains in the repo for optional Vercel builds.

> Keep `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `PUBLIC_FRONTEND_HOST`, and Supabase Auth **Redirect URLs** in sync with every frontend host. Free plans can sleep, expire, and lose ephemeral files; use paid/persistent services for real data.

---

## Project structure

```
Campus-Mind-AI/
├── .github/workflows/     # CI and GitHub Pages deployment
├── backend/
│   ├── apps/
│   │   ├── accounts/      # users, colleges, tenancy, auth, audit
│   │   ├── campus/        # academics, timetable, attendance, notes
│   │   ├── operations/    # leaves, substitutions, exams, analytics, AI
│   │   ├── notices/       # notices & events
│   │   ├── assignments/   # assignments & submissions
│   │   ├── fees/          # fee structures, invoices, payments
│   │   ├── library/       # books & issues
│   │   ├── hostel/        # hostels, rooms, allocations
│   │   ├── transport/     # routes, vehicles, allocations
│   │   └── placements/    # companies, jobs, applications
│   └── config/            # settings, URLs, middleware
├── frontend/              # React + Vite + Tailwind SPA
├── docs/                  # supporting documentation
├── Dockerfile
├── docker-compose.yml
├── render.yaml
└── requirements.txt
```

---

## Roadmap & current limits

- ✅ Scheduling, academics, attendance, exams, leaves/substitutions, analytics, notices, assignments, fees, library, hostel, transport, placements.
- ✅ Multi-college tenancy, audit hash chain, email notices, background timetable jobs.
- ✅ Green CI with backend and frontend tests.
- ✅ Live frontend deployed on **GitHub Pages** (`.github/workflows/pages.yml`) with API on Render.
- ✅ **Supabase Auth** integration (`/supabase-login`, protected `/supabase` route, `getUser()` session validation, `app_metadata` role checks) and Supabase Postgres SSL/pooler compatibility.
- ✅ Durable job queue (Celery/RQ) for multi-worker deployments, with inline fallback.
- ✅ Fine-grained department-level object policies (HODs scoped to their own department).
- ✅ Configurable period structures (per-college weekdays and periods).

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local checks and pull-request expectations. Run the backend and frontend suites before opening a PR.

## License

Released under the [MIT License](LICENSE).
