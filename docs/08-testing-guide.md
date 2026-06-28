# UI Testing Guide — Live Browser Walkthroughs

Test as a real user would. Open a browser, follow each step exactly, and verify the expected result.

**Start the app first:**
```bash
./start-dev.sh
```
- Frontend: http://localhost:3000
- API Docs: http://localhost:8000/api/v1/docs

**Default credentials:**
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@example.com | Admin@1234 |
| Customer | register a new account | — |

---

## Part 1 — Customer Journey

Test everything a real customer does, from discovery to order.

---

### 1.1 Browse the storefront (no login)

**URL:** http://localhost:3000

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open the homepage | Hero section, featured products, categories, and brands sections are all visible |
| 2 | Click a category tile | Products page loads pre-filtered by that category |
| 3 | Go to `/products` | Full product grid with search bar and filters |
| 4 | Type a product name in search | Grid updates live as you type |
| 5 | Use the price range filter | Only products in that range show |
| 6 | Click **Sort by: Price (Low→High)** | Products reorder correctly |
| 7 | Click any product card | Goes to `/products/{slug}` — detail page loads |
| 8 | On detail page | Images, description, price, and variants visible |
| 9 | Refresh the detail page | Page still loads (no hydration error in console) |
| 10 | Go to `/about` | About page renders without errors |
| 11 | Go to `/gallery` | Gallery images load |

---

### 1.2 Submit a public inquiry (no login)

**URL:** http://localhost:3000/contact

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Fill in Name, Email, Phone, Message | No validation errors on valid input |
| 2 | Leave Email blank → Submit | Validation error shown, form not submitted |
| 3 | Fill all fields correctly → Submit | Success message shown |
| 4 | Login as admin → go to `/admin/inquiries` | New inquiry appears with status **New** and an `INQ-` number |

---

### 1.3 Register a new customer account

**URL:** http://localhost:3000/register

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Enter name, email, weak password (e.g. `abc`) → Submit | Error: password too weak |
| 2 | Enter a strong password (`Test@1234`) | No error |
| 3 | Enter an email already in use → Submit | Error: email already registered |
| 4 | Fill all fields correctly → Submit | Account created, redirected to login or dashboard |

---

### 1.4 Login

**URL:** http://localhost:3000/login

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Enter wrong password 5 times | Account locked message after 5th attempt |
| 2 | Login with correct credentials | Redirected to customer dashboard `/dashboard` |
| 3 | Open DevTools → Application → Local Storage | `access_token`, `refresh_token`, auth store key all present |

---

### 1.5 Forgot password

**URL:** http://localhost:3000/forgot-password

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Enter a registered email → Submit | Success message shown ("check your email") |
| 2 | Enter a non-existent email → Submit | Same success message (no email enumeration) |

---

### 1.6 Cart and checkout

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Go to any product detail page | **Add to Cart** button visible |
| 2 | Click **Add to Cart** | Cart icon in navbar shows item count |
| 3 | Go to `/cart` | Cart page shows product, quantity, subtotal |
| 4 | Change quantity to 2 | Subtotal updates |
| 5 | Remove the item | Cart shows empty state |
| 6 | Add 2 different products | Both appear in cart |
| 7 | Refresh the page | Cart contents survive the refresh (Zustand persist) |
| 8 | Click **Proceed to Checkout** | Goes to `/orders/checkout` |
| 9 | Leave Shipping Address blank → Place Order | Validation error, order not submitted |
| 10 | Fill shipping address → Place Order | Order created → redirected to `/orders/success` |
| 11 | Check browser console | No red errors |

---

### 1.7 Customer dashboard

**URL:** http://localhost:3000/dashboard (must be logged in as customer)

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open `/dashboard` | Overview cards: orders, inquiries, bookings |
| 2 | Click **My Orders** → `/dashboard/orders` | Only this customer's orders listed |
| 3 | Try accessing `/admin` | Redirected away (403 or back to login) |
| 4 | Go to `/dashboard/services` | Own service bookings listed |
| 5 | Go to `/dashboard/profile` | Name, email, phone pre-filled |
| 6 | Change phone number → Save | Saved successfully, persists on refresh |

---

### 1.8 Service booking

**URL:** http://localhost:3000/services (logged in as customer)

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Fill in service type, description, preferred date → Submit | Booking created, success message |
| 2 | Go to `/dashboard/services` | New booking visible with `SVC-` number |

---

### 1.9 Token refresh (silent re-auth)

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Log in as customer | Tokens in localStorage |
| 2 | Open DevTools → Application → Local Storage → delete `access_token` only | `refresh_token` remains |
| 3 | Open Network tab → navigate to `/dashboard/orders` | `POST /auth/refresh` fires automatically, original request retries, new `access_token` appears |
| 4 | Delete both `access_token` and `refresh_token` | Redirected to `/login` |

---

## Part 2 — Admin Journey

Login as admin: http://localhost:3000/login → `admin@example.com` / `Admin@1234`

---

### 2.1 Admin dashboard

**URL:** http://localhost:3000/admin

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open `/admin` | KPI cards load: Total Orders, Revenue, Pending Quotations, Inquiries, Bookings, Users |
| 2 | Check charts below | Monthly quotation bar chart, pipeline pie, top products bars all render with data |
| 3 | All numbers should be non-zero if you completed Part 1 | Real data from DB, not placeholders |

---

### 2.2 Products

**URL:** http://localhost:3000/admin/products

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open the page | Product list with Active/Draft/Published badges |
| 2 | Click **Add Product** | Slide-in drawer opens |
| 3 | Submit with no name | Validation error, drawer stays open |
| 4 | Fill Name, SKU, Price → Save | Product appears in list with **Draft** badge |
| 5 | Click edit on the new product → upload a JPG image | Image uploads, thumbnail appears |
| 6 | Try uploading a `.php` or `.exe` file | Error: file type not allowed |
| 7 | Try uploading a file > 10 MB | Error: file too large |
| 8 | Tick **Published** → Save | Product gets **Published** badge |
| 9 | Open new tab → go to `/products` | New product now visible in public store |
| 10 | Click delete on a product | Product disappears from list and from `/products` |
| 11 | Search by product name | List filters in real time |
| 12 | Edit a product → change price → Save → re-open edit | New price shown (not old value) |

---

### 2.3 Inquiries

**URL:** http://localhost:3000/admin/inquiries

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open the page | List of inquiries with `INQ-` numbers, status badges |
| 2 | Search by name or phone | Filtered results appear |
| 3 | Click **New Inquiry** | Drawer opens |
| 4 | Fill in customer details → Submit | New inquiry appears at top with status **New** |
| 5 | Click an inquiry → change status to **Contacted** | Status badge updates without page reload |
| 6 | Assign to a staff member | Assignee name appears on the row |
| 7 | Add a follow-up note with a future date | Follow-up saved, appears in the follow-up list |

---

### 2.4 Quotations — full lifecycle

**URL:** http://localhost:3000/admin/quotations

#### Create
| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Click **New Quotation** → `/admin/quotations/new` | Form loads with customer picker and line items table |
| 2 | Search for a customer by name | Autocomplete shows matching customers |
| 3 | Add a product line item, set quantity | Unit price auto-fills from product, GST calculated |
| 4 | Set validity date (e.g. 30 days from now) → Save | Quotation created in **Draft** status with `QTN-YYYY-NNNN-V1` reference |

#### Submit & Approve
| Step | What to do | Expected result |
|------|------------|-----------------|
| 5 | Open the quotation → click **Submit** | Status changes to **Pending Approval** |
| 6 | Click **Approve** (as admin) | Status changes to **Approved** |

#### Send to customer
| Step | What to do | Expected result |
|------|------------|-----------------|
| 7 | Click **Send Email** → enter recipient email | Success message; send log appears in Sends tab |
| 8 | Click **Download PDF** | PDF downloads with line items, GST, company branding |

#### Customer portal
| Step | What to do | Expected result |
|------|------------|-----------------|
| 9 | Copy the portal link from the send record | URL with `?token=...` |
| 10 | Open in an incognito window (no login) | Quotation visible with Accept/Reject buttons |
| 11 | Click **Accept** | Quotation status changes to **Accepted** |

#### Revise
| Step | What to do | Expected result |
|------|------------|-----------------|
| 12 | On a sent quotation → click **Revise** | New `V2` quotation created |
| 13 | Change a line item price → Save | V2 saved; V1 still visible in revision history |

#### Convert to Order
| Step | What to do | Expected result |
|------|------------|-----------------|
| 14 | On an approved quotation → click **Convert to Order** | Order created; quotation shows **Converted** banner |
| 15 | Click **View Order** | Goes to the linked order detail page |

---

### 2.5 Orders

**URL:** http://localhost:3000/admin/orders

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open page | All orders listed with status badges |
| 2 | Filter by status **Pending** | Only pending orders shown |
| 3 | Search by order number | Matching order appears |
| 4 | Click the eye icon on an order | Goes to `/admin/orders/{id}` — 5-step timeline visible |
| 5 | Click **Confirm Order** | Step 2 lights up with timestamp |
| 6 | Click **Mark Shipped** | Step 4 lights up; tracking field appears |
| 7 | Enter a tracking number → Save | Tracking number saved on the order |
| 8 | Click **Mark Delivered** | Step 5 complete, all timestamps filled |
| 9 | Click **Cancel** on a pending order | Status changes to Cancelled; cancelled_at set |
| 10 | Try to cancel a delivered order | Error or button disabled |

---

### 2.6 Invoices

**URL:** http://localhost:3000/admin/invoices

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open page | Invoice list with `INV-` numbers |
| 2 | Click **Generate Invoice** from an order detail page | Invoice created, linked to order |
| 3 | Try generating again on same order | Error: invoice already exists (409) |
| 4 | Open invoice → click **Record Payment** | Payment modal opens |
| 5 | Enter amount, payment mode, reference → Save | Payment recorded; balance updates |
| 6 | Record enough payments to cover the total | Invoice marked **Paid** automatically |
| 7 | Click **Download PDF** | Invoice PDF downloads with GST breakdown |
| 8 | Try cancelling a paid invoice | Error: cannot cancel paid invoice |

---

### 2.7 Services

**URL:** http://localhost:3000/admin/services

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open page | All bookings with `SVC-` numbers |
| 2 | Open a booking → assign an engineer from the dropdown | Status changes to **Assigned** |
| 3 | Login as engineer → go to `/admin/services` | Only assigned bookings visible |
| 4 | Change status to **In Progress** | Badge updates |
| 5 | Upload a **before** photo | Image saved with type `before` |
| 6 | Change status to **Completed** → upload **after** photo | Both photos visible on booking |

---

### 2.8 Customers & Users

**URL:** http://localhost:3000/admin/customers

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open page | All customer accounts listed |
| 2 | Toggle **Active** off on a customer | Customer account deactivated |
| 3 | Try logging in as that customer | Login rejected with "account inactive" error |
| 4 | Toggle back on | Login works again |

**URL:** http://localhost:3000/admin/users

| Step | What to do | Expected result |
|------|------------|-----------------|
| 5 | Click **Add User** → create a Sales user | Sales user appears in list |
| 6 | Login as that Sales user | Redirected to admin, but delete/settings buttons hidden |
| 7 | Go to `/admin/users/activity` | Last login, failed attempts, active status for all staff |

---

### 2.9 Roles & Permissions

**URL:** http://localhost:3000/admin/roles

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open page | List of roles (admin, sales, engineer, customer) |
| 2 | Click **New Role** → name it `viewer` | Role created |
| 3 | Click the role → assign read-only permissions to Products module | Permissions saved |
| 4 | Go to Users → assign `viewer` role to a user | Role assigned |
| 5 | Login as that user | Only permitted areas accessible |

---

### 2.10 Reports

**URL:** http://localhost:3000/admin/reports

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open page | Date range pickers and two action buttons |
| 2 | Set date range → click **Download Now** | Excel file downloads |
| 3 | Open the file | 3 sheets: Orders, Quotations, Summary with real data |
| 4 | Enter an email → click **Email Report** | 202 Accepted; success toast shown |

---

### 2.11 Settings

**URL:** http://localhost:3000/admin/settings

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Change **Company Name** → Save | Navbar and footer update immediately (no page reload needed) |
| 2 | Upload a company logo | Logo appears in navbar and footer |
| 3 | Go to **Pricing** tab → update a category discount (e.g. Dealer = 15%) | Saved |
| 4 | Create a new quotation for a dealer customer | 15% discount auto-applied to line items |

---

### 2.12 Failed Notifications

**URL:** http://localhost:3000/admin/notifications/failed

| Step | What to do | Expected result |
|------|------------|-----------------|
| 1 | Open page | List of any failed email/WhatsApp notifications |
| 2 | Click **Resolve** on one | Marked resolved, removed from list |

---

## Part 3 — Access Control Checks

Verify that each role can only see what it should.

| Test | How to test | Expected |
|------|-------------|----------|
| Customer visits `/admin` | Login as customer, navigate to `/admin` | Redirected away (no admin access) |
| Sales tries to delete a product | Login as sales, go to `/admin/products`, click delete | Button hidden or 403 error |
| Engineer tries to access quotations | Login as engineer, go to `/admin/quotations` | Redirected or empty (403) |
| Unauthenticated user visits `/dashboard` | Log out, go to `/dashboard` | Redirected to `/login` |
| Unauthenticated user visits `/admin` | Log out, go to `/admin` | Redirected to `/login` |
| Customer tries to see another customer's order | Note your order ID, login as a different customer, visit `/dashboard/orders/{id}` | 403 or order not found |

---

## Part 4 — Edge Cases & Error Handling

| Scenario | How to trigger | Expected |
|----------|---------------|----------|
| Place order with Celery/Redis off | Stop Redis, place an order | Order still created (201), warning in backend logs only |
| Upload non-image as product photo | Try uploading a `.pdf` or `.html` as product image | HTTP 400 "File type not allowed" |
| Upload file over 10 MB | Try uploading a large video file | HTTP 400 "File too large" |
| Duplicate order (double-click submit) | On checkout, double-click Place Order very fast | Only one order created (idempotency key) |
| Delete tokens mid-session | Delete both tokens from localStorage mid-session | Redirect to `/login` on next API call |
| Submit quotation with no line items | Create quotation, add no products, click Submit | 400 "At least one item required" |
| Convert already-converted quotation | Click Convert on a quotation already linked to an order | 409 Conflict error shown |
| Rate limit | Hit an endpoint more than 30 times/minute rapidly | 429 Too Many Requests |
| Invalid product slug | Visit `/products/this-slug-does-not-exist` | 404 page renders cleanly |

---

## Part 5 — Quick Smoke Test (10 minutes end-to-end)

Run this after any deployment to confirm the core flow is working.

```
CUSTOMER FLOW
─────────────
1. Register a new account at /register
2. Browse /products → add 2 items to cart
3. Go to /orders/checkout → place the order
4. Check /dashboard/orders → order visible
5. Submit a contact inquiry at /contact (logged out)
6. Book a service at /services

ADMIN FLOW
──────────
7. Login as admin → verify order appears in /admin/orders
8. Confirm the order → ship it (add tracking) → deliver it
9. Create a new quotation → submit → approve → send email → convert to order
10. Generate an invoice from the converted order → record a payment
11. Assign the service booking to an engineer
12. Change company name in /admin/settings → verify it updates in the navbar
```

---

## Part 6 — Automated Backend Tests

These do not require a browser. Run from `backend/` with the venv active:

```bash
source venv/bin/activate
python -m pytest tests/ -v
```

Uses in-memory SQLite — no MySQL, Redis, or Celery required.

| Test file | What it covers |
|-----------|---------------|
| `tests/test_auth.py` | Register, login, wrong password, weak password, token refresh, duplicate email |
| `tests/test_products.py` | Public listing, categories, brands, admin-only create enforcement |
| `tests/test_orders.py` | List (customer scoping), unauthenticated access, 404, creation |
| `tests/test_security.py` | JWT round-trips (access/refresh/portal), bcrypt, password strength rules |
| `tests/test_storage.py` | MIME validation (JPEG accepted, ELF/HTML rejected), 10 MB size limit |

---

## Update This File When
- A new page or feature is added
- A user flow changes (e.g. checkout steps, quotation lifecycle)
- New roles or permission rules are introduced
- A new edge case is discovered in production
