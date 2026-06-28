# LuxBath — Development Changes & Planning Notes

## Features Built

### Admin Product Editor (`ProductFormModal`)
Full Amazon/Flipkart-style product editor at `frontend/src/components/admin/ProductFormModal.tsx`:
- **Images** — multi-image upload, set primary image, delete images. Images are uploaded after the product is created (two-phase: create → upload).
- **Basic Info** — name, SKU, tags, category, brand dropdowns
- **Rich Text Description** — TipTap WYSIWYG editor (Bold, Italic, Headings, Lists, Blockquote, Links)
- **Short Description** — plain text summary
- **Pricing** — base price, sale price
- **Inventory** — stock status (in stock / pre-order / out of stock), stock quantity
- **Physical** — weight field
- **Specifications** — dynamic key-value pairs (e.g. Material: Acrylic, Dimensions: 60×36 in)
- **Variants** — flexible variant system: each variant has name, price, stock, SKU, plus arbitrary attributes (Color, Size, Material, or any custom label)
- **Visibility** — featured toggle, active toggle, `is_published` toggle (Draft/Published)
- **Warranty & Video** — warranty text, YouTube/video URL
- **SEO** — meta title, meta description

### Admin Products Page (`frontend/src/app/admin/products/page.tsx`)
- Wired Edit and Add Product buttons to `ProductFormModal`
- Added `is_published` column with Active/Inactive + Published/Draft status badges

### Rich Text Editor (`frontend/src/components/admin/RichTextEditor.tsx`)
- TipTap editor with full toolbar
- Syncs external value via `useEffect` with `{ emitUpdate: false }` to avoid infinite loops

### Product Detail Page — Variants & Description
`frontend/src/app/products/[slug]/page.tsx`:
- Variant selector UI (button swatches, disabled when out of stock)
- Price updates to reflect selected variant price
- "Description" tab renders rich HTML via `dangerouslySetInnerHTML`
- Cart item name includes selected variant name

### Quotation PDF — Authenticated Download
`frontend/src/app/admin/quotations/[id]/page.tsx`:
- Replaced `<a href target="_blank">` (which sent no auth header) with:
  - `fetch()` with `Authorization: Bearer <token>` header
  - Creates Blob URL → triggers download → revokes URL
- Fixes "Not authenticated" error in the PDF tab

### PDF Generator Rewrite (`backend/app/utils/pdf_generator.py`)
- **DejaVu Sans font** — bundled at `backend/app/fonts/DejaVuSans.ttf` and `DejaVuSans-Bold.ttf` for full Unicode support (₹ U+20B9, ☎, ✉)
- **Reduced margins** — outer margin reduced to 12mm (was wider)
- **Consistent table widths** — all tables (Bill To, line items, price summary, terms) use the same `TW = page_width - 2*MARGIN` width
- **Fixed column percentages** — products table columns now sum exactly to 1.0: `[0.04, 0.18, 0.25, 0.09, 0.14, 0.08, 0.07, 0.15]`
- Added `assert abs(sum(col_pct) - 1.0) < 1e-9` to catch future regressions

### Navbar Hover Dropdown Fix
`frontend/src/components/layout/Navbar.tsx`:
- Fixed dropdown disappearing when moving mouse from button to menu
- Root cause: `top-8` left a ~10px gap; mouse left the `group` hover zone
- Fix: `top-full` (flush to bottom of button) + `pt-2` transparent padding bridge + `hover:block` on menu div

### `is_published` Field
- Backend: `is_published: bool = False` in `ProductBase`; `is_published: Optional[bool]` in `ProductUpdate`
- Public product listing (`GET /products`) filters `Product.is_published == True`
- Admins control this via the Published/Draft toggle in the product editor

---

## Bugs Fixed

| Bug | Root Cause | Fix |
|-----|-----------|-----|
| Edit button did nothing | No `onClick` handler | Wired to `ProductFormModal` with `editingId` state |
| PATCH /products 500 error | SQLAlchemy `onupdate=func.now()` expires `updated_at` after `flush()`; Pydantic serialization triggered lazy load outside async greenlet | Added `await db.refresh(product)` after `flush()` before serialization |
| Navbar dropdown disappears | Gap between trigger button and dropdown menu caused mouse to leave `group` hover zone | Changed `top-8` → `top-full`, added `pt-2` transparent bridge padding |
| PDF "Not authenticated" | `<a href target="_blank">` sends no Authorization header | Replaced with `fetch()` + Blob URL download |
| ₹ shows as ■ in PDF | Arial/Helvetica fonts lack Unicode U+20B9 (₹ RUPEE SIGN) glyph | Bundled DejaVu Sans (open source, full Unicode) in `backend/app/fonts/` |
| Products table narrower in PDF | Column percentages `[0.04, 0.20, 0.28, 0.09, 0.14, 0.09, 0.08, 0.18]` summed to 1.10 | Fixed to `[0.04, 0.18, 0.25, 0.09, 0.14, 0.08, 0.07, 0.15]` = exactly 1.00 |
| CSS not loading after build | Stale `.next` production artifacts conflicted with dev server | `rm -rf .next` + restart `npm run dev` |
| TipTap `setContent` TypeError | TipTap API changed — `setContent(value, false)` no longer accepted | Changed to `setContent(value, { emitUpdate: false })` |
| `_styles()` fontName TypeError | `ParagraphStyle(fontName=R, **kw)` where `kw` also had `fontName` | Used `kw.setdefault("fontName", R)` then spread `**kw` only |

---

## Backend Schema Changes (`backend/app/schemas/product.py`)

- Added `ProductVariantIn` schema for nested variant creation/update
- `ProductUpdate` expanded to include: `slug`, `sku`, `description`, `short_description`, `category_id`, `brand_id`, `tags`, `warranty`, `video_url`, `weight`, meta fields, `variants: Optional[list[ProductVariantIn]]`
- `ProductCreate` now accepts `variants: Optional[list[ProductVariantIn]] = None`

## Backend Endpoint Changes (`backend/app/api/v1/endpoints/products.py`)

- `GET /products/id/{product_id}` — admin-only, fetches full product by ID with all relations
- `create_product` — pops and creates `ProductVariant` objects from payload
- `update_product` — replaces variant list when provided; critical `db.refresh()` fix applied
- `PATCH /{id}/images/{img_id}/primary` — set image as primary
- `DELETE /{id}/images/{img_id}` — delete product image
- `upload_product_image` — auto-sets primary if first image, clears previous primary flag

---

## Architecture Notes

- **Two-phase product creation**: Image upload requires a product ID (endpoint is `/products/{id}/images`), so the modal creates the product core first, then unlocks image upload in the same session.
- **Flexible variants**: `VariantAttr[]` (key-value pairs) inside each variant allows arbitrary attributes without hardcoding Color/Size.
- **PDF font portability**: DejaVu Sans TTF bundled in the repo at `backend/app/fonts/` — no OS font dependency.
- **Draft/Publish workflow**: `is_published` separates admin visibility from public visibility; public store only shows published products.
