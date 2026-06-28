# LuxBath – Premium Jacuzzi & Sanitary Products Platform

Enterprise-grade web application for a Jacuzzi and Sanitary Products business.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 + React 18 + TypeScript |
| UI | Tailwind CSS + Framer Motion |
| State | TanStack Query + Zustand |
| Backend API | FastAPI (Python 3.12) |
| ORM | SQLAlchemy 2.0 (async) |
| Database | MySQL 8 |
| Cache | Redis 7 |
| File Storage | MinIO (S3-compatible) |
| Background Jobs | Celery + Redis |
| Notifications | Email (SMTP) + SMS + WhatsApp (Twilio) |
| Reverse Proxy | Nginx |
| Containerization | Docker + Docker Compose |
| CI/CD | GitHub Actions |

## Quick Start

### 1. Clone and configure
```bash
git clone <repo>
cp .env.example .env
# Edit .env with your values
```

### 2. Start with Docker Compose
```bash
docker compose up -d
```

### 3. Access
- **Frontend:** http://localhost:3000
- **API Docs:** http://localhost:8000/api/v1/docs
- **MinIO Console:** http://localhost:9001

### Default Admin Credentials
- Email: `admin@jacuzzi.com`
- Password: `Admin@1234`

## Project Structure

```
Website-store/
├── frontend/                 # Next.js 14 app
│   └── src/
│       ├── app/              # App Router pages
│       │   ├── page.tsx      # Home
│       │   ├── products/     # Product listing + detail
│       │   ├── cart/         # Shopping cart
│       │   ├── login/        # Auth
│       │   ├── register/
│       │   ├── dashboard/    # Customer dashboard
│       │   └── admin/        # Admin panel
│       ├── components/       # Reusable components
│       ├── lib/              # API client, utils
│       └── store/            # Zustand stores (auth, cart)
│
├── backend/                  # FastAPI app
│   └── app/
│       ├── api/v1/endpoints/ # auth, products, orders, inquiries, services, admin, cms
│       ├── models/           # SQLAlchemy models
│       ├── schemas/          # Pydantic schemas
│       ├── core/             # Config, DB, Redis, Security
│       ├── workers/          # Celery tasks (email, SMS, WhatsApp, reports)
│       └── utils/            # Storage (MinIO), slug, number gen
│
├── nginx/nginx.conf          # Reverse proxy + SSL + rate limiting
├── docker-compose.yml
└── .github/workflows/ci-cd.yml
```

## User Roles

| Role | Capabilities |
|------|-------------|
| Admin | Full access, dashboard, all management |
| Sales | Orders, quotations, inquiries, customers |
| Engineer | Assigned services, status updates, images |
| Customer | Browse, order, book services, track |

## API Endpoints

### Auth
- `POST /api/v1/auth/register` — Register
- `POST /api/v1/auth/login` — Login (JWT)
- `POST /api/v1/auth/refresh` — Refresh token
- `POST /api/v1/auth/otp/send` + `/verify` — OTP login

### Products
- `GET /api/v1/products` — List with filters, search, pagination
- `GET /api/v1/products/{slug}` — Product detail
- `POST /api/v1/products` — Create (Admin)
- `PATCH /api/v1/products/{id}` — Update (Admin)
- `POST /api/v1/products/{id}/images` — Upload image

### Orders
- `POST /api/v1/orders` — Create order
- `GET /api/v1/orders` — List (filtered by role)
- `PATCH /api/v1/orders/{id}` — Update status (Admin/Sales)

### Inquiries
- `POST /api/v1/inquiries` — Submit inquiry (public)
- `GET /api/v1/inquiries` — List (Admin/Sales)
- `PATCH /api/v1/inquiries/{id}` — Update status

### Services
- `POST /api/v1/services` — Book service
- `GET /api/v1/services` — List (filtered by role)
- `PATCH /api/v1/services/{id}` — Update (Engineer/Admin)
- `POST /api/v1/services/{id}/images` — Upload before/after images

### Admin
- `GET /api/v1/admin/dashboard` — Stats
- `GET /api/v1/admin/users` — All users

### CMS
- `GET /api/v1/cms/banners` — Active banners
- `GET /api/v1/cms/blogs/{slug}` — Blog post
- `GET/PUT /api/v1/cms/pages/{key}` — CMS pages

## Development

### Backend only
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env
uvicorn app.main:app --reload
```

### Frontend only
```bash
cd frontend
npm install
npm run dev
```

### Run Celery worker
```bash
cd backend
celery -A app.workers.celery_app worker --loglevel=info
```

## Production Deployment

1. Add SSL certs to `nginx/ssl/cert.pem` and `nginx/ssl/key.pem`
2. Update `nginx/nginx.conf` with your domain
3. Set strong secrets in `.env`
4. Push to `main` branch → GitHub Actions auto-deploys

## Development Roadmap

- **Phase 1 ✅** Auth, products, homepage, orders, inquiries
- **Phase 2** Quotation PDF, payment gateway (Razorpay)
- **Phase 3** Reports (Excel/PDF), advanced admin analytics
- **Phase 4** Mobile apps (React Native), dealer portal
- **Phase 5** AI recommendations, AR product view, chatbot
# Webstore
