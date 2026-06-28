# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Maintenance Rule

After completing any feature, fix, or architectural change, update BOTH this file AND the relevant files in `docs/` to reflect what changed. Do this in the same turn as the code change, without being asked.

## Detailed Documentation (`docs/`)

Full technical and functional documentation lives in the `docs/` folder. Update the relevant file(s) whenever the corresponding area changes:

| File | What it covers |
|------|---------------|
| [docs/01-architecture.md](docs/01-architecture.md) | System stack, backend structure, middleware, frontend page map, API client, Zustand stores |
| [docs/02-data-models.md](docs/02-data-models.md) | All DB models, columns, enums, relationships |
| [docs/03-api-reference.md](docs/03-api-reference.md) | Every endpoint — method, path, access level, description |
| [docs/04-auth-and-security.md](docs/04-auth-and-security.md) | JWT token system, password rules, RBAC, security headers, rate limiting |
| [docs/05-business-logic.md](docs/05-business-logic.md) | Quotation/Order/Invoice/Inquiry/Service lifecycles, approval rules, GST, notifications |
| [docs/06-environment-and-config.md](docs/06-environment-and-config.md) | All env vars with defaults, graceful degradation, default credentials |
| [docs/07-frontend-patterns.md](docs/07-frontend-patterns.md) | React Query conventions, Zustand usage, drawer/modal patterns, PermissionGuard |
| [docs/08-testing-guide.md](docs/08-testing-guide.md) | Step-by-step test instructions for every feature |

## Development Commands

### Quickest start (all services)
```bash
./start-dev.sh
```
This starts MySQL + Redis + MinIO via Docker, then the FastAPI backend and Next.js frontend as background processes.

### Backend only
```bash
cd backend
source venv/bin/activate          # or: python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/api/v1/docs

### Frontend only
```bash
cd frontend
npm run dev          # dev server
npm run build        # production build
npm run lint         # ESLint
npm run type-check   # tsc --noEmit
```

### Backend tests (no DB server required — uses in-memory SQLite)
```bash
cd backend
source venv/bin/activate
python -m pytest tests/ -v
```
30 tests covering: auth, JWT, password rules, MIME upload validation, product RBAC, order scoping.

### Celery worker (background jobs)
```bash
cd backend
source venv/bin/activate
celery -A app.workers.celery_app worker --loglevel=info
```

### Database migrations (Alembic)
```bash
cd backend
source venv/bin/activate
alembic upgrade head                              # apply all migrations
alembic revision --autogenerate -m "description" # generate new migration
```

### Infrastructure services only
```bash
docker compose up -d db redis minio
```

## Architecture Overview

### Backend — FastAPI async + SQLAlchemy 2.0

**DB session lifecycle** (`app/core/database.py`): `get_db()` yields an `AsyncSession` and auto-commits on success / rolls back on exception. All endpoints must use `await db.flush()` (not `commit()`) to persist within the session, followed by `await db.refresh(obj)` to get server-generated fields back before returning the response.

**Relationships** must be loaded with `selectinload` before the session closes — lazy loading is not available in async context. Any endpoint returning a model with relations must include `selectinload(Model.relation)` in the query or call `await db.refresh(obj, ["relation"])`.

**Auth** (`app/api/deps.py`): JWT Bearer via `get_current_user`. Role guards are `require_admin`, `require_admin_or_sales`, `require_engineer`. Access tokens expire in 24 hours; refresh tokens expire in 7 days.

**Celery tasks** (notifications, reports, PDF generation) must always be called inside `try/except` — if Redis/Celery is not running, `.delay()` raises a connection error. Never let a missing Celery broker turn a successful DB write into a 500.

**File uploads** (`app/utils/storage.py`): All uploads go through `upload_file()` which calls `validate_upload()` first. This checks MIME type via `python-magic` (whitelist: JPEG, PNG, WebP, GIF, PDF) and enforces a 10 MB size limit. Passing raw bytes to `save_bytes()` skips validation (used by Celery workers for generated PDFs).

**Reports** (`app/api/v1/endpoints/reports.py`): `GET /reports/sales/download` streams an Excel file inline. `POST /reports/sales/email` queues generation via Celery. Both require admin or sales role. The Celery task in `app/workers/reports.py` uses a synchronous MySQL session (pymysql) since Celery workers are sync.

**Two product visibility flags:**
- `is_active` — soft delete. `False` hides the product everywhere including admin.
- `is_published` — public storefront visibility. Drafts (`is_published=False`) are still shown in admin.
- Public endpoint `/products` filters both `is_active=True` AND `is_published=True`.
- Admin endpoint `/products/admin-list` filters only `is_active=True`.

**Soft delete** (`deleted_at` column): User, Order, Invoice, Quotation all use `deleted_at IS NULL` instead of hard deletes. Never `DELETE` these rows — set `deleted_at = now()`. All queries on these tables must include `WHERE deleted_at IS NULL` (or equivalent SQLAlchemy filter).

**Optimistic locking** (`version_no`): Order and Quotation carry a `version_no` integer. On every update, the service layer must: (1) read the current `version_no`, (2) require the client to echo it back in the request body, (3) `WHERE id = :id AND version_no = :expected` in the UPDATE, (4) raise HTTP 409 if 0 rows affected, (5) increment `version_no` in the same UPDATE.

**GST fields**: `products.hsn_code` and `products.gst_rate` drive line-item tax calculation. Invoice has `reverse_charge`, `e_invoice_irn` (IRN from IRP), and `eway_bill_number` — set these when integrating with the GST portal.

### Frontend — Next.js 14 App Router

**API client** (`src/lib/api.ts`): Axios instance with base URL `NEXT_PUBLIC_API_URL/api/v1`. Automatically attaches `access_token` from `localStorage`. On 401, automatically attempts token refresh using `refresh_token` from `localStorage` before retrying.

**State management:**
- `src/store/auth.ts` — Zustand persist store for user session and tokens.
- `src/store/cart.ts` — Zustand persist store for cart items.
- `src/store/branding.ts` — Zustand persist store for dynamic branding (company name, logo) fetched from `/api/v1/cms/settings`.

**Data fetching**: TanStack React Query throughout. Query keys follow the pattern `["resource-name", ...filters]`. After mutations, call `qc.invalidateQueries({ queryKey: ["resource-name"] })`.

**Admin pages** live under `src/app/admin/`. All admin pages use `<AdminLayout>` wrapper. New item forms use slide-in drawers with Framer Motion `AnimatePresence`.

### Key data models and relationships

```
User (roles: admin | sales | engineer | customer)
  └── Orders, Inquiries, ServiceBookings

Product
  ├── is_active (soft delete)
  ├── is_published (storefront visibility)
  ├── ProductImage (one primary, rest secondary)
  ├── ProductVariant
  ├── Category
  └── Brand

Quotation → QuotationItem (linked to Product)
         → QuotationSend (email/WhatsApp dispatch log)
         → converted_order_id (Order, when converted)

Order → OrderItem (product_snapshot JSON captures price at time of order)
      → timeline timestamps: confirmed_at, shipped_at, delivered_at, cancelled_at

Invoice ← generated from Order via POST /invoices/from-order/{order_id}

ServiceBooking → ServiceImage (before/after photos)
```

### Celery task workers

- `app/workers/notifications.py` — `send_order_confirmation`, `send_quotation_email`, `send_quotation_whatsapp`
- `app/workers/quotation_tasks.py` — `expire_quotations`, `send_expiry_reminders` (scheduled via Celery Beat)
- `app/workers/reports.py` — Excel/PDF report generation

Beat schedule (defined in `celery_app.py`): quotation expiry check at 00:30 IST, expiry reminders at 09:00 IST.

### Number generation

All entity numbers (orders, quotations, inquiries, bookings) are generated by `app/utils/number_gen.py` and set at creation time, not by DB auto-increment.

### File storage

`app/utils/storage.py` abstracts over local disk vs MinIO (`STORAGE_BACKEND` env var). Uploaded files go to `uploads/<folder>/<filename>` locally, or the configured MinIO bucket in production.

## Environment

Copy `.env.local` to `backend/.env` and `frontend/.env.local` (the start script does this automatically). Required vars: `DATABASE_URL`, `SECRET_KEY`, `REDIS_URL`, `MINIO_*`.

Default admin credentials: `admin@jacuzzi.com` / `Admin@1234`
