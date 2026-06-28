# Feature Testing Guide

**Prerequisites:** All services running via `./start-dev.sh`
- Frontend: http://localhost:3000
- API Docs: http://localhost:8000/api/v1/docs
- Default admin: `admin@jacuzzi.com` / `Admin@1234`

---

## 1. Authentication

### 1.1 Register
1. Go to `/register`
2. Fill name, email, password (must include uppercase + digit + special char), phone
3. **Expected:** Account created, redirected to login or dashboard

### 1.2 Login
1. Go to `/login` → login as admin
2. Open DevTools → Application → Local Storage
3. **Expected:** `access_token`, `refresh_token`, `jacuzzi-auth` all present

### 1.3 Token Refresh
1. Login fresh (ensures tokens are valid)
2. Delete only `access_token` from localStorage (keep `refresh_token`)
3. Navigate to any admin page (e.g., Admin Dashboard)
4. Watch Network tab
5. **Expected:** `POST /auth/refresh` fires, original request retries, new `access_token` appears in localStorage

### 1.4 Expired Refresh Token Handling
1. Delete both `access_token` AND `refresh_token` from localStorage
2. Navigate to any admin page
3. **Expected:** Redirected to `/login` automatically

### 1.5 Brute-Force Lockout
1. Go to `/login`
2. Enter correct email, wrong password 5 times
3. **Expected:** Account locked for 30 minutes, error message shown

### 1.6 Token Expiry (24h)
1. Login → copy `access_token` → decode at jwt.io
2. **Expected:** `exp` = login_time + 86400 seconds, `type: "access"`

### 1.7 Forgot Password
1. Go to `/forgot-password` → enter registered email
2. **Expected:** Reset email queued (or warning logged if SMTP not configured)

---

## 2. Public Storefront

### 2.1 Home Page
1. Go to http://localhost:3000
2. **Expected:** Hero, featured products, categories, brands sections visible

### 2.2 Product Listing (Public)
1. Go to `/products`
2. **Expected:** Only `is_active=true AND is_published=true` products shown
3. Test search, category filter, price range, sort by price/views/date

### 2.3 Product Detail
1. Click any product → go to `/products/{slug}`
2. **Expected:** Images carousel, description, variants, price displayed
3. Refresh page → view count should increment

### 2.4 Cart
1. Add product to cart
2. Change quantity → remove item
3. Refresh page
4. **Expected:** Cart contents persists after refresh (Zustand persist)

### 2.5 Checkout & Order
1. Login as customer → add items to cart → go to `/orders/checkout`
2. Fill shipping address → Place Order
3. **Expected:** Order created (201), redirected to `/orders/success`, no 500 error
4. Even if Celery/Redis not running, order should succeed

### 2.6 Contact / Public Inquiry
1. Go to `/contact` → fill form (no login needed) → submit
2. **Expected:** Inquiry appears in Admin → Inquiries with status `new`

### 2.7 Service Booking
1. Go to `/services` → fill booking form → submit
2. **Expected:** Booking appears in Admin → Services

---

## 3. Customer Dashboard

1. Login as customer → go to `/dashboard`
2. **Expected:** Overview of own orders, inquiries, bookings
3. `/dashboard/orders` — only own orders
4. `/dashboard/services` — only own bookings
5. `/dashboard/profile` — edit own profile

---

## 4. Admin — Dashboard

1. Login as admin → go to `/admin`
2. **Expected:** KPI cards with real numbers:
   - Total orders, revenue, pending quotations
   - Active inquiries, service bookings, registered users
3. Charts below: monthly quotation bar, pipeline pie, created vs converted line, top products horizontal bars

---

## 5. Admin — Products

### 5.1 Create Product
1. Admin → Products → **Add Product**
2. Fill name, SKU, price → Save
3. **Expected:** Product appears in list with **Active / Draft** badges

### 5.2 Upload Image
1. Edit the new product → upload image
2. **Expected:** First image auto-becomes primary

### 5.3 Publish
1. Edit product → check **Published** → Save
2. Go to public `/products`
3. **Expected:** Product now visible

### 5.4 Active / Inactive (Soft Delete)
1. Delete product from admin list
2. **Expected:** Disappears from both admin list and public store

### 5.5 Admin List Shows Drafts
1. Create product, leave **Published** unchecked
2. Admin list shows it with **Draft** badge
3. Public `/products` does NOT show it

### 5.6 Edit Existing
1. Edit a product → change price → save
2. Reopen modal
3. **Expected:** New price shown, not old value (modal remounts via `key` prop)

---

## 6. Admin — Inquiries

### 6.1 View & Search
1. Admin → Inquiries
2. Search by name, phone, email, or inquiry number
3. **Expected:** Filtered results

### 6.2 Create Manually
1. **New Inquiry** drawer → fill fields → submit
2. **Expected:** Appears in list with auto-generated `INQ-` number

### 6.3 Update Status
1. Open inquiry → change status (contacted, won, lost, etc.)
2. **Expected:** Status updates without page refresh

### 6.4 Add Follow-up
1. On inquiry detail → add follow-up note with scheduled date
2. **Expected:** Follow-up saved, appears in follow-up list

---

## 7. Admin — Quotations

### 7.1 Create
1. Admin → Quotations → **New**
2. Select customer (search by name/email)
3. Add line items (search products by name)
4. Set validity date, terms, notes → Save
5. **Expected:** Quotation in `draft` status, `QTN-YYYY-NNNN-V1` reference

### 7.2 Submit
1. Open quotation → **Submit**
2. **Expected:** Status → `pending_approval` (or `approved` if discount below auto threshold)

### 7.3 Approve
1. As admin → open submitted quotation → **Approve**
2. **Expected:** Status → `approved`

### 7.4 Send Email
1. On approved quotation → **Send Email** → enter recipient
2. **Expected:** `QuotationSend` record created; email queued (or skipped with log if Celery off)

### 7.5 Customer Portal (Accept/Reject)
1. Get portal link from send record or generate via API
2. Open link in incognito (no login needed)
3. **Expected:** Quotation visible, Accept/Reject buttons work

### 7.6 Download PDF
1. Open quotation → **Download PDF**
2. **Expected:** PDF downloads with all line items, GST breakdown, company branding

### 7.7 Revise
1. On sent quotation → **Revise**
2. Change a line item → save
3. **Expected:** `V2` reference created, old marked not latest, revision history shows both

### 7.8 Convert to Order
1. On approved quotation → **Convert to Order**
2. **Expected:** Order created, quotation shows "Converted" banner, **View Order** link works

### 7.9 Generate Invoice from Converted Quotation
1. On converted quotation → **Generate Invoice**
2. **Expected:** Invoice created and linked

---

## 8. Admin — Orders

### 8.1 View
1. Admin → Orders
2. **Expected:** All orders listed with status badges

### 8.2 Create Manually
1. **New Order** → search customer → search + add products → submit
2. **Expected:** Order created on behalf of selected customer

### 8.3 Order Detail
1. Click eye icon on any order → `/admin/orders/{id}`
2. **Expected:** 5-step status timeline visible (Placed → Confirmed → Processing → Shipped → Delivered)

### 8.4 Status Transitions
1. **Confirm Order** → **Mark Processing** → **Mark Shipped** → **Mark Delivered**
2. **Expected:** Each step shows timestamp in timeline

### 8.5 Tracking Number
1. On shipped order → click edit icon near tracking → enter number → Save
2. **Expected:** Tracking number saved

### 8.6 Cancel
1. On pending/confirmed order → **Cancel**
2. **Expected:** Status `cancelled`, `cancelled_at` timestamp set

---

## 9. Admin — Invoices

### 9.1 Generate from Order
1. Admin → Invoices → or via Quotation detail → **Generate Invoice**
2. **Expected:** Invoice with `INV-` number linked to order

### 9.2 Record Payment
1. Open invoice → **Record Payment** → amount, mode, reference
2. **Expected:** Payment recorded, balance updated

### 9.3 Download PDF
1. **Download PDF** on invoice
2. **Expected:** PDF with GST breakdown, billing info, line items

---

## 10. Admin — Services

### 10.1 View
1. Admin → Services
2. **Expected:** All bookings listed with `SVC-` numbers

### 10.2 Assign Engineer
1. Open booking → assign engineer from dropdown
2. **Expected:** Status → `assigned`

### 10.3 Engineer Updates (Login as Engineer)
1. Login as engineer → go to `/admin/services`
2. **Expected:** Only assigned bookings visible
3. Update status → `in_progress` → `completed`

### 10.4 Before/After Photos
1. On booking → upload before photo, then after photo
2. **Expected:** Both images saved with correct type

---

## 11. Admin — Customers & Users

### 11.1 Customer List
1. Admin → Customers
2. **Expected:** All `role=customer` users listed

### 11.2 Toggle Active
1. Toggle active on a customer → try logging in as that customer
2. **Expected:** Login rejected when inactive

### 11.3 Users & Roles
1. Admin → Users → view all staff
2. Admin → Roles → create custom role → assign permissions per module
3. **Expected:** Role appears in user assignment dropdown

---

## 12. Admin — Settings

### 12.1 Company Branding
1. Admin → Settings → Company
2. Change company name → Save
3. **Expected:** Name updates in Navbar, Footer, email templates immediately

### 12.2 Upload Logo
1. Upload company logo
2. **Expected:** Logo appears in Navbar and Footer

### 12.3 Pricing Config
1. Admin → Settings → Pricing
2. Update category discount (e.g., dealer = 15%)
3. Create new quotation for a dealer customer
4. **Expected:** Discount auto-applied to line items

---

## 13. Role-Based Access Control

| Test | Expected |
|------|----------|
| Customer tries GET `/admin/dashboard` | 403 |
| Sales tries DELETE `/products/{id}` | 403 |
| Engineer tries GET `/quotations` | 403 |
| Unauthenticated request to any protected endpoint | 401 |
| Admin accesses all endpoints | 200 |
| `data_scope=own` user on orders list | Only sees own orders |

---

## 14. Edge Cases

| Scenario | Expected |
|----------|----------|
| Order placed without Celery/Redis | 201 created, warning in backend logs |
| Quotation email sent without Celery | Send record created, skipped gracefully |
| Upload image to non-existent product | 404 |
| Create product with duplicate SKU | 422 validation error |
| Submit quotation with no items | 400 "At least one item required" |
| Convert already-converted quotation | 409 conflict |
| Access token deleted, refresh token valid | Silent refresh, request retries |
| Both tokens deleted | Redirect to /login |
| Rate limit (201+ requests/minute from same IP) | 429 Too Many Requests |

---

## 15. Quick Smoke Test (5 minutes)

```
1. Register → Login as customer → Browse products → Add to cart → Checkout → Place order
2. Login as admin → Find that order → Confirm → Ship (add tracking) → Deliver
3. Admin → New Quotation → Submit → Approve → Convert to Order → Generate Invoice → Record Payment
4. Admin → New Inquiry → Update status → Add follow-up
5. Admin → Add Product → Upload image → Publish → Verify on public storefront
6. Admin → Settings → Change company name → Verify in footer
```

---

## 16. Automated Tests (Backend)

Run from `backend/` with the venv active:

```bash
source venv/bin/activate
python -m pytest tests/ -v
```

Tests use an in-memory SQLite DB — no MySQL, Redis, or Celery required.

| Test file | What it covers |
|-----------|---------------|
| `tests/test_auth.py` | Register, login, wrong password, weak password, token refresh, duplicate email |
| `tests/test_products.py` | Public listing, categories, brands, admin-only create enforcement |
| `tests/test_orders.py` | List (customer scoping), unauthenticated access, 404, creation |
| `tests/test_security.py` | JWT round-trips (access/refresh/portal), bcrypt, password strength rules |
| `tests/test_storage.py` | MIME validation (JPEG accepted, ELF/HTML rejected), 10 MB size limit |

### 16.1 Upload Security Test
1. Try uploading a `.php` file as a product image
2. **Expected:** HTTP 400 "File type not allowed"

### 16.2 Report Download Test
1. Login as admin → go to `/admin/reports`
2. Set date range (e.g., this month) → click **Download Now**
3. **Expected:** Excel file downloads with Orders + Quotations + Summary sheets

### 16.3 Report Email Test
1. Same page → enter email → click **Email Report**
2. **Expected:** 202 Accepted — report queued (or inline if Celery not running)

---

## Update This File When
- New features are added
- Test steps change due to UI refactoring
- New edge cases are discovered
- New roles or permission scenarios are introduced
