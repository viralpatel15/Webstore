# API Reference

Base URL: `http://localhost:8000/api/v1`
Interactive docs: `http://localhost:8000/api/v1/docs`

Auth: `Authorization: Bearer <access_token>` on all protected endpoints.

Legend: 🔓 Public · 👤 Any authenticated · 🛒 Customer · 👔 Sales/Admin · 🔧 Engineer/Admin · 👑 Admin only

---

## Auth (`/auth`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/auth/register` | 🔓 | Register new customer account |
| POST | `/auth/login` | 🔓 | Login — returns `access_token` (24h) + `refresh_token` (7d) |
| POST | `/auth/refresh` | 🔓 | Exchange refresh token for new token pair |
| POST | `/auth/otp/send` | 🔓 | Send OTP to phone number |
| POST | `/auth/otp/verify` | 🔓 | Verify OTP — returns token pair |
| POST | `/auth/forgot-password` | 🔓 | Send password reset email |
| POST | `/auth/reset-password` | 🔓 | Reset password using reset token |
| GET | `/auth/me` | 👤 | Get current user profile |
| PATCH | `/auth/me` | 👤 | Update own profile |
| POST | `/auth/change-password` | 👤 | Change own password |

**Login response:**
```json
{
  "access_token": "eyJ...",
  "refresh_token": "eyJ...",
  "token_type": "bearer",
  "user": { "id": 1, "email": "...", "role": "admin", "full_name": "..." }
}
```

---

## Products (`/products`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/products` | 🔓 | Public listing — `is_active=true AND is_published=true`. Supports: `search`, `category_id`, `brand_id`, `min_price`, `max_price`, `stock_status`, `is_featured`, `sort_by`, `sort_order`, `page`, `size` |
| GET | `/products/admin-list` | 👔 | Admin listing — `is_active=true` only (shows drafts). Supports `search`, `page`, `size` |
| GET | `/products/all` | 👔 | All active products (no pagination) — for picker dropdowns |
| GET | `/products/categories` | 🔓 | List active categories |
| POST | `/products/categories` | 👑 | Create category |
| GET | `/products/brands` | 🔓 | List active brands |
| POST | `/products/brands` | 👑 | Create brand |
| GET | `/products/{slug}` | 🔓 | Product detail by slug (increments view count) |
| GET | `/products/id/{id}` | 👑 | Product detail by ID (admin editing) |
| POST | `/products` | 👑 | Create product |
| POST | `/products/quick-create` | 👔 | Create product with minimal fields (for quotation picker) |
| PATCH | `/products/{id}` | 👑 | Update product (partial) |
| DELETE | `/products/{id}` | 👑 | Soft delete (sets `is_active=False`) |
| POST | `/products/{id}/images` | 👑 | Upload product image. `is_primary=true` to set as primary |
| PATCH | `/products/{id}/images/{img_id}/primary` | 👑 | Set image as primary |
| DELETE | `/products/{id}/images/{img_id}` | 👑 | Delete image (auto-promotes next image to primary) |

---

## Orders (`/orders`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/orders` | 👤 | Create order. Customers order for themselves; admin can pass `customer_id` to create on behalf. Supports `Idempotency-Key` header to prevent duplicate submissions |
| GET | `/orders` | 👤 | List orders. Customers see own orders only. Filters: `status`, `payment_status`, `assigned_to`, `customer_id`, `search`, `date_from`, `date_to`, `page`, `size` |
| GET | `/orders/{id_or_number}` | 👤 | Get order by numeric ID or order number string |
| PATCH | `/orders/{id}` | 👔 | Update order — status, tracking number, etc. Auto-stamps timeline timestamps. Send `version_no` to enable optimistic locking (HTTP 409 on conflict) |
| DELETE | `/orders/{id}` | 👑 | Soft-delete order (`deleted_at` set — data retained) |
| POST | `/orders/bulk/status` | 👔 | Bulk status update. Body: `{"order_ids": [1,2,3], "status": "confirmed"}`. Max 100 |

**Idempotency:** Send `Idempotency-Key: <uuid>` header on POST. If a previous order was created with the same key by the same user, the existing order is returned instead of creating a duplicate.

**Create order body:**
```json
{
  "customer_id": 5,
  "items": [{ "product_id": 1, "quantity": 2, "variant_id": null }],
  "shipping_address": "...",
  "billing_address": "...",
  "notes": "...",
  "requires_installation": false,
  "preferred_delivery_date": "2026-07-01T00:00:00Z"
}
```

**Status transitions (auto-timestamps):**
- `confirmed` → stamps `confirmed_at`
- `shipped` → stamps `shipped_at`
- `delivered` → stamps `delivered_at`
- `cancelled` → stamps `cancelled_at`

---

## Quotations (`/quotations`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/quotations` | 👔 | Create quotation (draft). Computes GST, discount, margin automatically |
| GET | `/quotations` | 👤 | List. `latest_only=true` by default. Filters: `status`, `customer_id`, `sales_person_id`, `customer_category`, `search`, `date_from`, `date_to`, `page`, `size` |
| GET | `/quotations/{id}` | 👤 | Get quotation with items + approvals |
| PATCH | `/quotations/{id}` | 👔 | Update (only `draft`/`negotiation`). Send `version_no` for optimistic locking (HTTP 409 on conflict) |
| DELETE | `/quotations/{id}` | 👔 | Soft-delete (only `draft`/`rejected`/`expired` status) |
| POST | `/quotations/{id}/submit` | 👔 | Submit for approval (draft → pending_approval or approved if auto) |
| POST | `/quotations/{id}/decision` | 👔 | Approve/reject — body: `{"decision": "approved"|"rejected", "comment": "..."}` |
| POST | `/quotations/{id}/revise` | 👔 | Create a new revision (increments version, marks old as not latest) |
| POST | `/quotations/{id}/convert` | 👔 | Convert approved quotation to an Order |
| GET | `/quotations/{id}/revisions` | 👔 | List all revisions of a quotation |
| GET | `/quotations/{id}/margin` | 👔 | Internal margin report (cost, profit, margin%) |
| GET | `/quotations/{id}/pdf` | 👔 | Stream PDF response |
| POST | `/quotations/{id}/send-email` | 👔 | Queue email via Celery. Body: `{"recipient": "email@example.com"}` |
| POST | `/quotations/{id}/send-whatsapp` | 👔 | Queue WhatsApp via Celery + Twilio. Body: `{"recipient": "+91XXXXXXXXXX"}` |
| GET | `/quotations/{id}/sends` | 👔 | List all send attempts (includes `retry_count`, `delivered_at`, `viewed_at`) |
| POST | `/quotations/{id}/attachments` | 👔 | Upload attachment file |
| GET | `/quotations/{id}/attachments` | 👔 | List attachments |
| DELETE | `/quotations/{id}/attachments/{att_id}` | 👔 | Delete attachment |

---

## Invoices (`/invoices`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/invoices` | 👔 | Create invoice manually |
| POST | `/invoices/from-order/{order_id}` | 👔 | Generate invoice from an Order (copies line items snapshot). Returns 409 if non-cancelled invoice already exists for the order |
| GET | `/invoices` | 👔 | List invoices (excludes cancelled). Filters: `status`, `customer_id`, `page`, `size` |
| GET | `/invoices/{id}` | 👤 | Get invoice |
| GET | `/invoices/{id}/pdf` | 👤 | Download invoice PDF |
| PATCH | `/invoices/{id}/cancel` | 👔 | Cancel a draft or issued invoice. Returns 409 if already paid |
| POST | `/invoices/{id}/payments` | 👔 | Record a payment. Supports `bank_reference`, `reconciliation_status`, `attachment_url`. Auto-marks invoice paid when total_paid ≥ grand_total |
| GET | `/invoices/{id}/payments` | 👔 | List payments for invoice |

---

## Inquiries (`/inquiries`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/inquiries` | 🔓 | Submit inquiry (public — no login needed) |
| GET | `/inquiries` | 👔 | List with search (name, phone, email, inquiry_number). Filters: `status`, `page`, `size` |
| GET | `/inquiries/{id}` | 👔 | Get inquiry |
| PATCH | `/inquiries/{id}` | 👔 | Update status, assigned_to, notes, follow_up_date |
| DELETE | `/inquiries/{id}` | 👑 | Hard-delete an inquiry (spam/test records). Logged in audit trail |
| POST | `/inquiries/bulk/assign` | 👔 | Bulk assign multiple inquiries. Body: `{"inquiry_ids": [1,2], "assigned_to": 5}` |
| POST | `/inquiries/bulk/status` | 👔 | Bulk status update. Body: `{"inquiry_ids": [1,2], "status": "contacted"}`. Max 100 |

---

## Services (`/services`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/services` | 👤 | Book a service (customer books for themselves) |
| GET | `/services` | 👤 | List bookings. Customers see own; engineers see assigned; admin sees all |
| GET | `/services/{id}` | 👤 | Get booking |
| PATCH | `/services/{id}` | 🔧 | Update status, engineer notes, assign engineer |
| POST | `/services/{id}/images` | 👤 | Upload before/after image. `image_type`: `before` or `after` |

---

## Admin (`/admin`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/admin/dashboard` | 👑 | KPI stats (orders, revenue, quotations, inquiries, bookings, users) |
| GET | `/admin/users` | 👔 | List all users. Filter by `role` |
| GET | `/admin/users/all` | 👑 | Full user list with search, role, is_active filters + pagination |
| POST | `/admin/users` | 👑 | Create staff user |
| PATCH | `/admin/users/{id}` | 👑 | Update user role, profile |
| PATCH | `/admin/users/{id}/toggle-active` | 👑 | Toggle user `is_active` |
| PATCH | `/admin/users/{id}/unlock` | 👑 | Unlock a brute-force-locked account |
| GET | `/admin/users/{id}/roles` | 👑 | List RBAC roles assigned to user |
| POST | `/admin/users/{id}/roles` | 👑 | Assign RBAC role to user |
| DELETE | `/admin/users/{id}/roles/{role_id}` | 👑 | Remove RBAC role from user |
| GET | `/admin/users/me/permissions` | 👤 | Get current user's effective permission set |
| GET | `/admin/users/activity-summary` | 👑 | Last login, failed attempts, active status for all staff |
| GET | `/admin/users/active-sessions` | 👑 | Users active in the last 30 minutes |
| GET | `/admin/users/{id}/login-history` | 👑 | Paginated login/failure events from audit log. Filters: `page`, `size` |
| GET | `/admin/audit-logs` | 👑 | Paginated audit log. Filters: `user_id`, `entity_type`, `entity_id`, `action`, `date_from`, `date_to`, `page`, `size` |
| GET | `/admin/audit-logs/{entity_type}/{entity_id}` | 👔 | Full change history for a specific record (e.g. `quotation/42`) |
| GET | `/admin/notifications/failed` | 👑 | List failed email/WhatsApp notifications. Filter: `resolved` |
| PATCH | `/admin/notifications/failed/{id}/resolve` | 👑 | Mark a failed notification as resolved |

---

## Analytics (`/analytics`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/analytics` | 👑 | Full analytics — monthly quotation value, pipeline status, created vs converted, top products, sales by person |

---

## Follow-ups (`/followups`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| POST | `/followups` | 👔 | Create follow-up note (linked to inquiry or quotation) |
| GET | `/followups` | 👔 | List follow-ups. Filters: `linked_type`, `linked_id`, `page`, `size` |
| PATCH | `/followups/{id}` | 👔 | Update follow-up |
| DELETE | `/followups/{id}` | 👔 | Delete follow-up |

---

## CMS (`/cms`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/cms/banners` | 🔓 | List active banners |
| POST | `/cms/banners` | 👑 | Create banner |
| GET | `/cms/blogs` | 🔓 | List published blog posts |
| GET | `/cms/blogs/{slug}` | 🔓 | Get blog post |
| GET | `/cms/pages/{key}` | 🔓 | Get CMS page content by key |
| PUT | `/cms/pages/{key}` | 👑 | Update CMS page content |

---

## Settings (`/cms/settings`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/cms/settings/public-brand` | 🔓 | Company name, tagline, logo (for frontend branding store) |
| GET | `/cms/settings/company` | 👑 | Full company settings |
| PUT | `/cms/settings/company` | 👑 | Update company info |
| POST | `/cms/settings/company/logo` | 👑 | Upload company logo |
| GET | `/cms/settings/pricing` | 👑 | Pricing category discounts |
| PUT | `/cms/settings/pricing/category` | 👑 | Update category discounts |
| PUT | `/cms/settings/pricing/approval-thresholds` | 👑 | Update discount thresholds that trigger approval levels |
| GET | `/cms/settings/users` | 👑 | List staff users |
| POST | `/cms/settings/users/invite` | 👑 | Invite new staff user |
| PATCH | `/cms/settings/users/{id}/role` | 👑 | Change user role |
| DELETE | `/cms/settings/users/{id}` | 👑 | Remove user |

---

## Roles (`/roles`)

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| GET | `/roles` | 👑 | List all roles |
| POST | `/roles` | 👑 | Create custom role |
| GET | `/roles/{id}` | 👑 | Get role with permissions |
| PATCH | `/roles/{id}` | 👑 | Update role permissions |
| DELETE | `/roles/{id}` | 👑 | Delete role (cannot delete system roles) |

---

## Portal (`/portal`) — Tokenised Customer Access

No login required — authenticated via short-lived portal token in query string.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/portal/quotation?token=...` | View quotation (customer-facing) |
| POST | `/portal/quotation/action?token=...` | Accept or reject quotation |
| GET | `/portal/quotation/pdf?token=...` | Download quotation PDF |
| GET | `/portal/quotation/token` | (Admin) Generate a new portal token for a quotation |

---

## Health

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Returns `{"status": "ok", "version": "..."}` |

---

## Pagination Response Shape

```json
{
  "items": [...],
  "total": 42,
  "page": 1,
  "size": 20,
  "pages": 3
}
```

---

## Reports

| Method | Path | Access | Description |
|--------|------|--------|-------------|
| `GET` | `/reports/sales/download` | 👔 Sales/Admin | Stream Excel workbook (Orders + Quotations + Summary tabs) as download |
| `POST` | `/reports/sales/email` | 👔 Sales/Admin | Queue Excel report to be emailed via Celery (202 Accepted) |

**Download params:** `?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD`  
**Email body:** `{ "start_date": "...", "end_date": "...", "email": "..." }`

---

## Update This File When
- New endpoints are added to any router
- Request/response schemas change significantly
- Access level on an endpoint changes
- New query parameters are added
