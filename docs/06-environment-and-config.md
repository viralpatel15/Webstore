# Environment & Configuration

## Environment Files

| File | Purpose |
|------|---------|
| `.env.local` | Root-level source of truth — `start-dev.sh` copies this to `backend/.env` and `frontend/.env.local` automatically |
| `backend/.env` | Backend env vars (copied from `.env.local`) |
| `frontend/.env.local` | Frontend env vars (copied from `.env.local`) |

---

## Backend Environment Variables (`backend/app/core/config.py`)

### Required

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | MySQL async URL — `mysql+aiomysql://user:pass@host:3306/dbname` |
| `SECRET_KEY` | Random secret for JWT signing (min 32 chars recommended) |

### Optional with Defaults

**App**

| Variable | Default | Description |
|----------|---------|-------------|
| `PROJECT_NAME` | `LuxBath API` | Shown in OpenAPI docs |
| `VERSION` | `1.0.0` | API version |
| `ENVIRONMENT` | `development` | Controls HSTS header (`production` enables it) |
| `API_V1_STR` | `/api/v1` | API prefix |
| `DEBUG` | `False` | SQLAlchemy echo |

**JWT**

| Variable | Default | Description |
|----------|---------|-------------|
| `ALGORITHM` | `HS256` | JWT algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | 24 hours |
| `REFRESH_TOKEN_EXPIRE_DAYS` | `7` | 7 days |

**Redis**

| Variable | Default | Description |
|----------|---------|-------------|
| `REDIS_URL` | `redis://localhost:6379/0` | Celery broker + backend |

**File Storage**

| Variable | Default | Description |
|----------|---------|-------------|
| `STORAGE_BACKEND` | `local` | `local` or `minio` |
| `LOCAL_UPLOAD_DIR` | `/Users/viralkansodiya/Website-store/uploads` | Local file save path |
| `LOCAL_UPLOAD_URL` | `http://localhost:8000/uploads` | Public URL prefix for local files |

**MinIO (only when `STORAGE_BACKEND=minio`)**

| Variable | Default | Description |
|----------|---------|-------------|
| `MINIO_ENDPOINT` | `localhost:9000` | MinIO host:port |
| `MINIO_USER` | `minioadmin` | MinIO access key |
| `MINIO_PASSWORD` | `minioadmin` | MinIO secret key |
| `MINIO_BUCKET` | `luxbath` | Bucket name |
| `USE_SSL` | `False` | HTTPS for MinIO |

**SMTP (email)**

| Variable | Default | Description |
|----------|---------|-------------|
| `SMTP_HOST` | `smtp.gmail.com` | SMTP server |
| `SMTP_PORT` | `587` | SMTP port |
| `SMTP_USER` | `""` | SMTP username (empty = email disabled) |
| `SMTP_PASSWORD` | `""` | SMTP password |
| `EMAIL_FROM` | `""` | From address |

**Twilio (SMS/WhatsApp)**

| Variable | Default | Description |
|----------|---------|-------------|
| `TWILIO_ACCOUNT_SID` | `""` | Twilio SID (empty = Twilio disabled) |
| `TWILIO_AUTH_TOKEN` | `""` | Twilio auth token |
| `TWILIO_PHONE` | `""` | Twilio phone number for SMS |
| `TWILIO_WHATSAPP` | `""` | WhatsApp sender (e.g. `whatsapp:+14155238886`) |

**Google OAuth**

| Variable | Default | Description |
|----------|---------|-------------|
| `GOOGLE_CLIENT_ID` | `""` | OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | `""` | OAuth client secret |

**Security**

| Variable | Default | Description |
|----------|---------|-------------|
| `LOGIN_MAX_ATTEMPTS` | `5` | Failed logins before lockout |
| `LOGIN_LOCKOUT_MINUTES` | `30` | Lockout duration |
| `SESSION_TIMEOUT_MINUTES` | `480` | 8 hours (informational) |
| `BACKEND_CORS_ORIGINS` | `["http://localhost:3000", "http://localhost:8000"]` | Allowed CORS origins |

---

## Frontend Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Backend base URL (must not include `/api/v1`) |

---

## Graceful Degradation (Dev Mode)

Services that are optional in development — app continues working without them:

| Service | Effect when missing |
|---------|-------------------|
| Redis / Celery | Order/quotation creates succeed; emails/WhatsApp silently skipped; warning logged |
| SMTP | Emails silently skipped; warning logged |
| Twilio | WhatsApp silently skipped; logged; send record marked as sent with note |
| MinIO | Falls back to local disk storage |
| Google OAuth | OAuth login disabled; email/password login still works |

---

## Default Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@jacuzzi.com` | `Admin@1234` |

---

## Update This File When
- New environment variables are added to `config.py`
- Default values change
- New optional services are integrated
- Frontend env vars change
