# Data Models

All models live in `backend/app/models/`. SQLAlchemy 2.0 async with `Mapped` typed columns.

---

## User (`models/user.py`)

```
users
├── id (PK)
├── full_name
├── email (unique)
├── phone (unique)
├── hashed_password
├── role: admin | sales | engineer | customer
├── is_active
├── is_verified
├── avatar_url
├── google_id (OAuth)
├── otp, otp_expires_at (OTP login)
├── address, address_line2, city, state, pincode
├── gst_number
├── department, designation (staff fields)
├── manager_id → users.id (self-referential hierarchy)
├── data_scope: own | team | all
├── last_login
├── failed_login_count, locked_until (brute-force protection)
├── password_changed_at
├── deleted_at (nullable)  ← soft delete timestamp
├── created_at, updated_at
```

**Relationships:**
- `orders` → Order (customer_id)
- `inquiries` → Inquiry (customer_id)
- `service_bookings` → ServiceBooking (customer_id)
- `user_roles` → UserRole (RBAC junction)

---

## Product (`models/product.py`)

```
products
├── id (PK)
├── name, slug (unique), sku (unique)
├── description, short_description
├── price, sale_price
├── category_id → categories.id
├── brand_id → brands.id
├── stock_status: in_stock | out_of_stock | pre_order
├── stock_quantity
├── is_featured
├── is_active          ← soft delete (False = hidden everywhere)
├── is_published       ← storefront visibility (False = draft, still in admin)
├── specifications (JSON)
├── tags (JSON array)
├── warranty, installation_guide_url, brochure_url, video_url
├── weight, views
├── hsn_code                ← HSN/SAC code for GST classification
├── gst_rate (default 18)   ← GST % applied to this product
├── meta_title, meta_description, meta_keywords (SEO)
├── created_at, updated_at
```

**Visibility rules:**
- Public `/products` endpoint: `is_active=True AND is_published=True`
- Admin `/products/admin-list`: `is_active=True` only (shows drafts)
- Deleting a product sets `is_active=False` (soft delete)

**Related tables:**
```
categories: id, name, slug, parent_id (self-ref), is_active, sort_order
brands: id, name, slug, logo_url, is_active
product_images: id, product_id, url, is_primary, sort_order
product_variants: id, product_id, name, sku, price, stock_quantity, attributes (JSON)
```

---

## Order (`models/order.py`)

```
orders
├── id (PK)
├── order_number (unique) — format: ORD-YYYYMMDD-XXXXXX
├── customer_id → users.id
├── status: pending | confirmed | processing | shipped | delivered | cancelled | refunded
├── payment_status: unpaid | paid | partial | refunded
├── subtotal, discount, tax, total
├── shipping_address, billing_address (Text)
├── notes
├── requires_installation (bool)
├── preferred_delivery_date
├── site_images (JSON)
├── assigned_to → users.id (staff assignment)
├── confirmed_at, shipped_at, delivered_at, cancelled_at  ← auto-stamped on status change
├── tracking_number
├── version_no (int, starts at 1)  ← optimistic locking; increment on every save
├── deleted_at (nullable)          ← soft delete timestamp
├── created_at, updated_at
```

**Status timestamp rule:** When `update_order` sets a new status, the corresponding timestamp is auto-set if it's currently NULL:
- `confirmed` → `confirmed_at`
- `shipped` → `shipped_at`
- `delivered` → `delivered_at`
- `cancelled` → `cancelled_at`

```
order_items
├── id, order_id, product_id, variant_id
├── quantity, unit_price, total_price
├── product_snapshot (JSON) — captures name/sku/price at time of order
```

```
payment_records
├── id, order_id, invoice_id
├── amount, payment_mode, reference_number, payment_date, remarks
├── bank_reference              ← bank UTR / transaction ID
├── reconciliation_status       ← pending | matched | disputed
├── attachment_url              ← payment proof (screenshot/receipt)
├── recorded_by → users.id
```

---

## Quotation (`models/quotation.py`)

```
quotations
├── id (PK)
├── quotation_number — base: QTN-YYYY-NNNN (constant across revisions)
├── version (int, starts at 1)
├── reference — full: QTN-YYYY-NNNN-VN (unique per version)
├── is_latest (bool) — only latest revision shown in default list
├── parent_id → quotations.id (previous revision)
├── customer_id → users.id
├── customer_category: retail | dealer | architect | builder | contractor
├── sales_person_id → users.id
├── status: draft | pending_approval | approved | sent | viewed | negotiation |
│          revised | accepted | rejected | expired | converted
├── project_name, project_location
├── place_of_supply, is_interstate  ← drives CGST+SGST vs IGST split
├── quotation_date, valid_till
├── subtotal, discount_total, taxable_amount
├── cgst, sgst, igst, tax_total
├── additional_charges (JSON array: [{label, amount}])
├── additional_charges_total, grand_total
├── cost_total, gross_profit, margin_percent  ← internal, never in customer PDF
├── effective_discount_percent
├── approval_level: auto | manager | director
├── terms (JSON), notes
├── converted_order_id → orders.id
├── version_no (int, starts at 1)  ← optimistic locking; increment on every save
├── deleted_at (nullable)          ← soft delete timestamp
├── created_by → users.id
├── created_at, updated_at
```

**Approval logic:**
- Approval level is calculated by `quotation_service.py` based on `effective_discount_percent` vs thresholds from `app/utils/company.py`
- `auto` = no approval required, submitting goes directly to `approved`
- `manager` = sales or admin must approve
- `director` = only admin can approve

```
quotation_items
├── id, quotation_id, product_id
├── product_name (snapshot), product_image, description
├── quantity, unit, rate, discount_percent, discount_amount, tax_percent
├── line_subtotal, line_taxable, line_tax, line_total
├── cost_price (internal margin)
├── sort_order

quotation_approvals
├── id, quotation_id
├── level: auto | manager | director
├── status: pending | approved | rejected
├── approver_id → users.id
├── discount_percent, comment
├── created_at, decided_at
```

---

## Invoice (`models/invoice.py`)

```
invoices
├── id (PK)
├── invoice_number (unique)
├── order_id → orders.id
├── quotation_id → quotations.id
├── customer_id → users.id
├── status: draft | issued | paid | cancelled
├── invoice_date, due_date
├── billing_name, billing_address, billing_gst (snapshot)
├── place_of_supply, is_interstate
├── items (JSON array — line items snapshot)
├── subtotal, discount_total, taxable_amount
├── cgst, sgst, igst, tax_total, grand_total
├── notes, terms (JSON)
├── reverse_charge (bool)          ← reverse charge mechanism flag
├── e_invoice_irn                  ← IRN from IRP (required for e-invoicing above ₹5Cr)
├── e_invoice_ack_no, e_invoice_ack_at
├── eway_bill_number, eway_bill_valid_till
├── deleted_at (nullable)          ← soft delete timestamp
├── created_by → users.id
├── created_at, updated_at
```

---

## Inquiry (`models/inquiry.py`)

```
inquiries
├── id (PK)
├── inquiry_number (unique) — format: INQ-YYYYMMDD-XXXXXX
├── customer_id → users.id (nullable — public submissions don't require login)
├── name, email, phone
├── message
├── source: website | whatsapp | phone | walk_in
├── status: new | contacted | quotation_sent | negotiation | won | lost
├── assigned_to → users.id
├── product_ids (JSON array)
├── follow_up_date
├── notes
├── converted_to_order_id → orders.id
├── created_at, updated_at
```

---

## Service Booking (`models/service.py`)

```
service_bookings
├── id (PK)
├── booking_number (unique) — format: SVC-YYYYMMDD-XXXXXX
├── customer_id → users.id
├── product_id → products.id
├── complaint (Text)
├── preferred_date, preferred_time
├── status: pending | assigned | in_progress | completed | closed
├── assigned_engineer_id → users.id
├── notes, engineer_notes
├── customer_signature_url
├── is_warranty (bool)
├── completed_at
├── created_at, updated_at

service_images
├── id, booking_id, url
├── image_type: before | after
├── uploaded_by → users.id
├── created_at
```

---

## RBAC (`models/rbac.py`)

```
roles
├── id, name (unique), slug (unique)
├── description
├── is_system (bool) — system roles cannot be deleted
├── created_at, updated_at

role_permissions   (one row per role+module combination)
├── id, role_id, module
├── can_view, can_create, can_edit, can_delete
├── can_approve, can_export, can_print, can_share

user_roles   (junction: user ↔ role)
├── id, user_id, role_id
├── assigned_by → users.id
├── assigned_at
```

Available modules: `Dashboard, Products, Categories, Customers, Inquiries, Quotations, Orders, Services, Payments, Reports, Settings, Users, Roles, Integrations`

---

## CMS (`models/cms.py`)

Tables: `banners`, `blog_posts`, `cms_pages`

## Settings (`models/settings.py`)

Key-value store for company info, pricing config, approval thresholds, branding.

## Quotation Send (`models/quotation_send.py`)

```
quotation_sends
├── id, quotation_id
├── channel: email | whatsapp
├── recipient (email or phone)
├── status: queued | sent | delivered | failed
├── message_sid          ← Twilio SID or SMTP message-ID from provider
├── retry_count          ← incremented on each resend attempt
├── pdf_url, sent_at
├── delivered_at         ← stamped when provider confirms delivery
├── viewed_at            ← stamped on email open or link click
├── error
├── sent_by → users.id, created_at
```

## Quotation Attachment (`models/quotation_attachment.py`)

Files attached to quotations (scope drawings, site photos, etc.)

## Audit Log (`models/audit_log.py`)

Records all create/update/delete actions with `user_id`, `action`, `resource_type`, `resource_id`, `changes` (JSON diff), `ip_address`.

## Follow-up (`models/followup.py`)

Scheduled follow-up reminders linked to inquiries or quotations.

## Failed Notification (`models/failed_notification.py`)

Stores failed email/WhatsApp sends for retry or admin review.

---

## Update This File When
- New columns are added to any model
- New models are created
- Enums gain new values
- Relationship cardinality changes

## Migration History (notable)
| Migration | Description |
|-----------|-------------|
| `d4e5f6a7b8c9` | Migrate all monetary float columns to `Numeric(12,2)` |
| `e5f6a7b8c9d0` | GST fields (hsn_code, gst_rate, e-invoice, e-way bill), soft delete (`deleted_at`), optimistic locking (`version_no`), payment reconciliation, send delivery tracking, reporting indexes |
