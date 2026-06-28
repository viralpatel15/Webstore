# System Architecture

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 App Router + React 18 + TypeScript |
| UI | Tailwind CSS + Framer Motion |
| State | TanStack React Query + Zustand |
| Backend API | FastAPI (Python 3.12) async |
| ORM | SQLAlchemy 2.0 async |
| Database | MySQL 8 |
| Cache / Broker | Redis 7 |
| File Storage | Local disk (dev) / MinIO S3-compatible (prod) |
| Background Jobs | Celery + Redis |
| Notifications | SMTP email + Twilio SMS/WhatsApp |
| Reverse Proxy | Nginx |
| Containers | Docker + Docker Compose |

---

## Backend Architecture

### Entry Point
`backend/app/main.py` bootstraps:
- FastAPI app with lifespan (creates DB tables on startup, connects Redis)
- CORS middleware (origins from `BACKEND_CORS_ORIGINS`)
- GZip middleware (responses > 1 KB)
- `SecurityHeadersMiddleware` — injects `X-Frame-Options`, `X-XSS-Protection`, CSP headers
- Rate limiting via `slowapi` — 200 requests/minute per IP
- Static file mount at `/uploads` (local storage mode)
- WebSocket endpoint at `/ws/{room}` (real-time broadcast)
- Global exception handlers for validation errors (422) and unhandled exceptions (500)

### API Structure
All routes are under `/api/v1/` defined in `backend/app/api/v1/router.py`.

Routers registered:
- `auth` — `/auth/*`
- `products` — `/products/*`
- `orders` — `/orders/*`
- `inquiries` — `/inquiries/*`
- `services` — `/services/*`
- `admin` — `/admin/*`
- `cms` — `/cms/*`
- `quotations` — `/quotations/*`
- `portal` — `/portal/*`
- `followups` — `/followups/*`
- `analytics` — `/analytics/*`
- `settings` — `/cms/settings/*`
- `invoices` — `/invoices/*`
- `roles` — `/roles/*`

### DB Session Pattern
`app/core/database.py` — `get_db()` yields `AsyncSession`:
- Auto-commits on success
- Auto-rollbacks on exception
- **Rule:** Always use `await db.flush()` (never `commit()`) inside endpoints, then `await db.refresh(obj)` to get server-generated fields

### Relationship Loading
Lazy loading is disabled in async SQLAlchemy. Every endpoint that returns a model with relationships must use `selectinload()` in the query or `await db.refresh(obj, ["relation_name"])`.

### Auth & Role Guards (`app/api/deps.py`)
- `get_current_user` — decodes Bearer JWT, loads user from DB
- `require_admin` — admin only
- `require_admin_or_sales` — admin or sales
- `require_engineer` — admin or engineer
- `require_permission` — RBAC module-level permission check

### Security (`app/core/security.py`)
- Passwords: bcrypt via passlib
- JWT: HS256 via python-jose
- Token types: `access` (24h), `refresh` (7d), `portal` (30d), `password_reset` (1h)
- Password rules enforced at registration: min 8 chars, uppercase, digit, special character
- Login brute-force protection: 5 failed attempts → account locked for 30 minutes

---

## Frontend Architecture

### Pages Map
```
src/app/
├── page.tsx                    # Homepage
├── products/
│   ├── page.tsx               # Public product listing
│   └── [slug]/page.tsx        # Product detail
├── cart/page.tsx              # Shopping cart
├── orders/
│   ├── checkout/page.tsx      # Checkout
│   └── success/page.tsx       # Order confirmation
├── login/page.tsx
├── register/page.tsx
├── forgot-password/page.tsx
├── about/page.tsx
├── contact/page.tsx           # Public inquiry form
├── gallery/page.tsx
├── services/page.tsx          # Service booking
├── quotation/[reference]/page.tsx  # Customer portal (tokenised)
├── dashboard/                 # Customer dashboard
│   ├── page.tsx
│   ├── orders/page.tsx
│   ├── inquiries/page.tsx
│   ├── services/page.tsx
│   └── profile/page.tsx
└── admin/                     # Admin panel
    ├── page.tsx               # KPI dashboard
    ├── products/page.tsx
    ├── orders/
    │   ├── page.tsx
    │   └── [id]/page.tsx      # Order detail + timeline
    ├── quotations/
    │   ├── page.tsx
    │   ├── new/page.tsx
    │   ├── [id]/page.tsx      # Quotation detail
    │   └── dashboard/page.tsx
    ├── inquiries/page.tsx
    ├── invoices/page.tsx
    ├── services/page.tsx
    ├── customers/page.tsx
    ├── users/
    │   ├── page.tsx
    │   └── activity/page.tsx
    ├── roles/
    │   ├── page.tsx
    │   └── [id]/page.tsx
    ├── settings/page.tsx
    └── notifications/failed/page.tsx
```

### API Client (`src/lib/api.ts`)
Axios instance with base URL `NEXT_PUBLIC_API_URL/api/v1`:
- Request interceptor: attaches `access_token` from localStorage as Bearer header
- Response interceptor (401 handler):
  1. Calls `POST /auth/refresh` with `refresh_token` from localStorage
  2. Saves new `access_token` + `refresh_token` to localStorage
  3. Retries original request with new token
  4. On refresh failure: clears all localStorage → redirects to `/login`

### State Stores (Zustand persist)
| Store | Key in localStorage | Contents |
|-------|-------------------|----------|
| `src/store/auth.ts` | `jacuzzi-auth` | `user`, `access_token`, `refresh_token` |
| `src/store/cart.ts` | (cart key) | Cart items array |
| `src/store/branding.ts` | `branding` | `name`, `tagline`, `logo_url` |

### Data Fetching (React Query)
- Query keys: `["resource-name", ...filters]`
- After mutations: `qc.invalidateQueries({ queryKey: ["resource-name"] })`
- Branding fetched once on app load from `/api/v1/cms/settings/public-brand`

### Admin UI Patterns
- All admin pages wrap with `<AdminLayout>`
- New item forms use slide-in drawers with Framer Motion `AnimatePresence`
- Product form is a modal (`ProductFormModal`) — two-phase: create first, then image upload unlocks
- Permission-gated UI elements use `<PermissionGuard>` component + `usePermission` hook

---

## Infrastructure

### Docker Compose Services
- `db` — MySQL 8
- `redis` — Redis 7
- `minio` — MinIO (S3-compatible object storage)
- `backend` — FastAPI via uvicorn/gunicorn
- `frontend` — Next.js
- `nginx` — Reverse proxy with SSL termination

### File Storage
`app/utils/storage.py` switches on `STORAGE_BACKEND` env var:
- `local` — saves to `LOCAL_UPLOAD_DIR`, serves via FastAPI static mount at `/uploads`
- `minio` — uploads to MinIO bucket, returns public URL

### WebSocket
`/ws/{room}` — simple pub/sub broadcast. All connected clients in a room receive every message sent to that room. Used for real-time notifications.

### Rate Limiting
`slowapi` — 200 requests/minute per IP address, applied globally.

---

## Update This File When
- New middleware or startup logic is added to `main.py`
- A new router is registered in `router.py`
- Auth/permission patterns change
- New Zustand stores or frontend routing patterns are introduced
- Infrastructure services are added/changed
