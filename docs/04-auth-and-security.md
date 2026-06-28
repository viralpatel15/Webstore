# Authentication & Security

## JWT Token System

### Token Types

| Type | Field | Expiry | Purpose |
|------|-------|--------|---------|
| `access` | `type: "access"` | 24 hours | API authentication (Bearer header) |
| `refresh` | `type: "refresh"` | 7 days | Exchange for new access token |
| `portal` | `type: "portal"` | 30 days | Tokenised customer quotation portal (no login) |
| `password_reset` | `type: "password_reset"` | 1 hour | Password reset link |

All tokens are HS256 JWTs signed with `SECRET_KEY`. Payload always includes `exp` (Unix timestamp) and `sub` (user ID as string, except portal tokens use `qid`).

### Token Flow

**Login:**
```
POST /auth/login → access_token + refresh_token
Frontend stores both in localStorage under keys: access_token, refresh_token
Zustand auth store (jacuzzi-auth) stores user object + tokens
```

**Authenticated request:**
```
Axios request interceptor reads access_token from localStorage
→ sets Authorization: Bearer <token>
```

**401 handling (token refresh):**
```
API returns 401
→ Axios response interceptor catches it (only retries once, _retry flag)
→ POST /auth/refresh with { refresh_token }
→ On success: saves new access_token + refresh_token to localStorage
→ Retries original request with new token
→ On failure: localStorage.clear() + redirect to /login
```

**Portal access (no login):**
```
Admin generates portal token via GET /portal/quotation/token?quotation_id=X
Token is embedded in email link: /quotation/{reference}?token=<portal_token>
Customer opens link → frontend sends token as query param
Backend decodes portal token → returns quotation data without login
Customer can accept/reject via POST /portal/quotation/action?token=...
```

---

## Password Security

Enforced at registration and password change:
- Minimum 8 characters
- At least one uppercase letter
- At least one digit
- At least one special character (`!@#$%^&*(),.?":{}|<>_-`)

Stored as bcrypt hash (passlib, cost factor default).

---

## Brute-Force Protection

Config (in `app/core/config.py`):
- `LOGIN_MAX_ATTEMPTS: 5` — failed attempts before lockout
- `LOGIN_LOCKOUT_MINUTES: 30` — lockout duration

Fields on User model:
- `failed_login_count` — increments on each failed attempt
- `locked_until` — datetime until account is locked

On successful login: `failed_login_count` resets to 0, `last_login` updated.

---

## Role-Based Access Control (RBAC)

### Built-in Roles

| Role | Description |
|------|-------------|
| `admin` | Full access to everything |
| `sales` | Quotations, orders, inquiries, customers |
| `engineer` | Assigned service bookings only |
| `customer` | Own orders, bookings, inquiries |

Role is stored directly on `User.role` (enum). This is the primary gate used by `require_admin`, `require_admin_or_sales`, `require_engineer` dependency functions in `app/api/deps.py`.

### Custom Role Permissions (RBAC Tables)

Beyond the built-in role enum, a full RBAC system exists in `models/rbac.py`:

- `roles` — named roles with `is_system` flag
- `role_permissions` — per-role, per-module permission matrix (view/create/edit/delete/approve/export/print/share)
- `user_roles` — junction table assigning roles to users

Frontend uses `usePermission` hook and `<PermissionGuard>` component to conditionally render UI elements based on the user's module permissions.

### Data Scope

`User.data_scope` field controls how much data a staff member sees:
- `own` — only records they created or are assigned to
- `team` — their team's records (based on manager hierarchy)
- `all` — all records

`app/utils/scope.py` `apply_owner_scope()` is used in list endpoints to filter by scope.

---

## Security Headers

`SecurityHeadersMiddleware` in `main.py` adds to every response:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- `Content-Security-Policy` — relaxed for dev (allows Swagger UI), tight in production
- `Strict-Transport-Security` (production only)

---

## Rate Limiting

`slowapi` global limit: **200 requests/minute per IP**.  
`POST /auth/forgot-password` has an additional tight limit: **5 requests/hour per IP** to prevent abuse.  
Exceeded requests return HTTP 429 Too Many Requests.

---

## CORS

Allowed origins configured in `BACKEND_CORS_ORIGINS` env var (comma-separated).
Default: `http://localhost:3000, http://localhost:8000`.
All methods and headers allowed.

---

## File Upload Security

- Files are saved with a UUID filename (original name discarded) — prevents path traversal
- **MIME type validation**: `python-magic` inspects file magic bytes server-side; allowed types are `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `application/pdf`. Any other type returns HTTP 400.
- **File size limit**: 10 MB hard cap enforced in `upload_file()` before writing to disk.
- Validation is in `app/utils/storage.py` → `validate_upload()`. All upload endpoints use the shared `upload_file()` function.
- `GET /portal/quotation/token` requires `admin` or `sales` authentication — portal tokens cannot be generated anonymously.

---

## Update This File When
- Token expiry durations change
- New token types are introduced
- Password rules change
- New security middleware is added
- CORS origins or rate limits are adjusted
- RBAC permission matrix is extended with new actions
