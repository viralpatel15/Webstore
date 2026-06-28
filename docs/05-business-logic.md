# Business Logic & Workflows

## Quotation Lifecycle

```
draft
  └─[submit]──► pending_approval ──[approve]──► approved ──[send email/WA]──► sent
                                  └─[reject]──► rejected        │
                                                                 └─[customer views]──► viewed
  ◄─[revise]────────────────────────────────────────────────────┘
                                                                 └─[customer accepts]──► accepted
                                                                 └─[customer rejects]──► rejected
approved ──[convert]──► converted (Order created)
any ──[expire via cron]──► expired
```

### Approval Levels (auto-computed)

Thresholds stored in Settings table, managed via `app/utils/company.py`:
- Below manager threshold → `ApprovalLevel.auto` (no approval needed, auto-approved on submit)
- Between thresholds → `ApprovalLevel.manager` (sales or admin must approve)
- Above director threshold → `ApprovalLevel.director` (admin only)

`effective_discount_percent` on the quotation drives which level applies.

### Revision Flow
- POST `/quotations/{id}/revise` creates a new `Quotation` row
  - `version` increments
  - `reference` = `QTN-YYYY-NNNN-V{N}`
  - `parent_id` = previous quotation ID
  - Old revision: `is_latest = False`
  - New revision: `is_latest = True`
- Default list query filters `is_latest=True` (use `latest_only=false` to see all revisions)

### GST Calculation
Driven by `is_interstate` flag on the quotation:
- Intra-state: CGST + SGST (split equally, each = tax_percent/2)
- Inter-state: IGST (= full tax_percent)
- Tax computed per line item in `app/services/quotation_service.py`

### Convert to Order
- POST `/quotations/{id}/convert`
- Quotation must be in `approved` status
- Creates `Order` with line items copied from quotation items
- Sets `quotation.converted_order_id = order.id`
- Sets `quotation.status = converted`

---

## Order Lifecycle

```
pending ──[confirm]──► confirmed ──[process]──► processing ──[ship]──► shipped ──[deliver]──► delivered
   └─────────────────────────────────────────────────────────────────────────────[cancel]──► cancelled
```

Status timestamps auto-stamped on transition (only if currently NULL):
- `confirmed` → `confirmed_at`
- `shipped` → `shipped_at`
- `delivered` → `delivered_at`
- `cancelled` → `cancelled_at`

Orders can be created:
1. By customer from storefront (checkout flow)
2. By admin/sales on behalf of a customer (pass `customer_id` in body)
3. Auto-created when a Quotation is converted

### Product Snapshot
`OrderItem.product_snapshot` (JSON) captures `name`, `sku`, and `price` at time of order creation — ensures order history is preserved even if the product is later edited.

---

## Invoice Lifecycle

```
draft ──[issue]──► issued ──[payment recorded]──► paid
              └──[cancel]──► cancelled
```

Invoices can be created:
1. Manually via POST `/invoices`
2. Auto-generated from an Order via POST `/invoices/from-order/{order_id}` — copies line items snapshot from order items

GST breakdown (CGST/SGST/IGST) is preserved in the invoice, matching the quotation's tax structure.

---

## Inquiry Lifecycle

```
new ──► contacted ──► quotation_sent ──► negotiation ──► won
                                                     └──► lost
```

- Inquiries can arrive from public website form (no login), WhatsApp, phone, or walk-in
- Can be assigned to a sales person (`assigned_to`)
- `converted_to_order_id` set when an inquiry leads to an order

---

## Service Booking Lifecycle

```
pending ──[assign engineer]──► assigned ──[start work]──► in_progress ──[complete]──► completed ──[close]──► closed
```

- Customer books → status `pending`
- Admin assigns engineer → status `assigned`, `assigned_engineer_id` set
- Engineer updates progress → `in_progress`
- Engineer marks done → `completed`, `completed_at` stamped
- Admin closes → `closed`
- Before/after images uploaded at any stage

---

## Number Generation (`app/utils/number_gen.py`)

All entity numbers are generated at creation time (not DB auto-increment):

| Entity | Format | Example |
|--------|--------|---------|
| Order | `ORD-YYYYMMDD-XXXXXX` | `ORD-20260627-A3F9K1` |
| Inquiry | `INQ-YYYYMMDD-XXXXXX` | `INQ-20260627-B7M2P4` |
| Service Booking | `SVC-YYYYMMDD-XXXXXX` | `SVC-20260627-C1N8Q5` |
| Quotation (base) | `QTN-YYYY-NNNN` | `QTN-2026-0001` |
| Quotation (reference) | `QTN-YYYY-NNNN-VN` | `QTN-2026-0001-V2` |

Quotation sequence is per-year, counted from existing quotation numbers with matching prefix.

---

## Notification System (Celery Tasks)

All Celery tasks are wrapped in `try/except` at the call site — if Redis/Celery is not running, the DB write still succeeds.

### Tasks in `app/workers/notifications.py`

| Task | Trigger | Retries |
|------|---------|---------|
| `send_order_confirmation` | Order created | 3x, 60s delay |
| `send_service_confirmation` | Service booking created | 3x, 60s delay |
| `send_quotation_email` | POST `/quotations/{id}/send-email` | 3x, 60s delay |
| `send_quotation_whatsapp` | POST `/quotations/{id}/send-whatsapp` | 3x, 60s delay |
| `send_whatsapp_message` | Generic WhatsApp | 3x, 60s delay |
| `send_sms` | Generic SMS | 3x, 60s delay |

### Email Flow (`send_quotation_email`)
1. Load `QuotationSend` record from DB
2. Load Quotation + Customer
3. Fetch company settings
4. Generate PDF bytes via `app/utils/pdf_generator.py`
5. Generate portal URL with portal token
6. Send email with PDF attachment via SMTP
7. Update `QuotationSend.status` → `sent` or `failed`

### WhatsApp Flow (`send_quotation_whatsapp`)
1. Same as email up to PDF generation
2. Save PDF to local storage (gets a public URL)
3. Send WhatsApp message via Twilio with PDF download link
4. If Twilio not configured: logs warning, marks as sent in dev mode

### Celery Beat Scheduled Tasks (`app/workers/quotation_tasks.py`)

| Task | Schedule | Action |
|------|----------|--------|
| `expire_quotations` | 00:30 IST daily | Sets `expired` status on quotations past `valid_till` |
| `send_expiry_reminders` | 09:00 IST daily | Sends reminders for quotations expiring in 3 days |

---

## Branding System

Company branding is dynamic — fetched from the Settings table.

- `GET /cms/settings/public-brand` returns `{ name, tagline, logo_url }`
- Frontend `branding` Zustand store (persisted in localStorage) caches this
- `<BrandLogo>` component reads from branding store
- Footer, Navbar, and email templates all use dynamic brand values
- Admin can update via Settings page → Company section → immediately reflects everywhere

---

## Product Visibility Logic

Two independent flags:
```
is_active=True  + is_published=True  → visible on public storefront AND admin
is_active=True  + is_published=False → draft, visible in admin only
is_active=False + any                → soft-deleted, hidden everywhere
```

This means:
- "Delete" = set `is_active=False`
- "Publish" = set `is_published=True`
- Admin list uses `/products/admin-list` (filters `is_active` only)
- Storefront uses `/products` (filters both flags)

---

## Update This File When
- Business rules for any lifecycle change (new status, new transition)
- Approval threshold logic changes
- GST calculation rules change
- Number format changes
- New Celery tasks added
- Scheduled task schedules change
