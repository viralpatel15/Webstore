# Frontend Patterns & Conventions

## Project Structure

```
frontend/src/
├── app/                    # Next.js 14 App Router pages
├── components/
│   ├── admin/              # Admin-only components
│   │   ├── AdminLayout.tsx
│   │   ├── PermissionGuard.tsx
│   │   ├── ProductFormModal.tsx
│   │   ├── RichTextEditor.tsx
│   │   └── quotations/     # Quotation sub-components
│   │       ├── AttachmentPanel.tsx
│   │       ├── CreateCustomerModal.tsx
│   │       ├── CreateProductModal.tsx
│   │       ├── CustomerPicker.tsx
│   │       ├── FollowUpPanel.tsx
│   │       ├── LineItemsTable.tsx
│   │       └── ProductPicker.tsx
│   ├── home/               # Homepage sections
│   ├── layout/             # Navbar, Footer
│   ├── shared/             # BrandLogo, etc.
│   └── Providers.tsx       # QueryClient + Toaster wrapper
├── hooks/
│   └── usePermission.ts    # RBAC permission check hook
├── lib/
│   ├── api.ts              # Axios instance + interceptors
│   ├── quotation-api.ts    # Quotation-specific API calls
│   └── utils.ts            # formatCurrency, cn(), etc.
├── store/
│   ├── auth.ts             # Zustand auth store (persisted)
│   ├── cart.ts             # Zustand cart store (persisted)
│   └── branding.ts         # Zustand branding store (persisted)
└── types/
    └── quotation.ts        # TypeScript types for quotation entities
```

---

## API Client (`src/lib/api.ts`)

```typescript
import api from "@/lib/api"

// GET with query params
api.get("/products/admin-list", { params: { search, page, size } })

// POST
api.post("/orders", payload)

// PATCH
api.patch(`/orders/${id}`, { status: "confirmed" })

// DELETE
api.delete(`/products/${id}`)
```

The `api` instance automatically attaches the Bearer token. Never manually add `Authorization` headers — the interceptor handles it.

---

## React Query Patterns

### Query key conventions
```typescript
["admin-products", search, page]         // list with filters
["order", id]                            // single item
["quotations"]                           // list
["analytics"]                            // analytics
```

### Standard query
```typescript
const { data, isLoading } = useQuery({
  queryKey: ["admin-products", search, page],
  queryFn: () => api.get("/products/admin-list", { params: { search, page } }).then(r => r.data),
})
```

### Standard mutation + cache invalidation
```typescript
const qc = useQueryClient()

const mutation = useMutation({
  mutationFn: (id: number) => api.delete(`/products/${id}`),
  onSuccess: () => {
    qc.invalidateQueries({ queryKey: ["admin-products"] })
    toast.success("Deleted")
  },
  onError: (e: any) => {
    const detail = e?.response?.data?.detail
    toast.error(detail ?? "Failed")
  },
})
```

---

## Zustand Stores

### Auth Store (`store/auth.ts`)
```typescript
const { user, access_token, refresh_token, setAuth, clearAuth } = useAuthStore()
```
Persisted under key `jacuzzi-auth`. `setAuth()` saves user + tokens; `clearAuth()` wipes everything and redirects to login.

### Cart Store (`store/cart.ts`)
```typescript
const { items, addItem, removeItem, updateQuantity, clearCart } = useCartStore()
```
Persisted. Each item has `product_id`, `name`, `price`, `quantity`, `image`.

### Branding Store (`store/branding.ts`)
```typescript
const { companyName, tagline, logoUrl, fetchBranding } = useBrandingStore()
```
Fetches from `/api/v1/cms/settings/public-brand` on app load. Persisted so branding shows immediately on refresh without a flash.

---

## Admin Layout Pattern

Every admin page:
```typescript
import { AdminLayout } from "@/components/admin/AdminLayout"

export default function MyAdminPage() {
  return (
    <AdminLayout>
      <div className="p-4 sm:p-6">
        {/* page content */}
      </div>
    </AdminLayout>
  )
}
```

---

## Slide-in Drawer Pattern

Used for New Inquiry, New Order, and other "add new" forms in list pages:

```typescript
import { motion, AnimatePresence } from "framer-motion"

{/* State */}
const [drawerOpen, setDrawerOpen] = useState(false)

{/* Trigger */}
<button onClick={() => setDrawerOpen(true)}>New Item</button>

{/* Drawer */}
<AnimatePresence>
  {drawerOpen && (
    <motion.div
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", damping: 25 }}
      className="fixed inset-y-0 right-0 w-full max-w-md bg-white shadow-2xl z-50 overflow-y-auto"
    >
      {/* form content */}
      <button onClick={() => setDrawerOpen(false)}>Close</button>
    </motion.div>
  )}
</AnimatePresence>
```

---

## Product Form Modal Pattern (Two-Phase)

Product creation is two-phase because image upload requires an existing product ID:

```
Phase 1: Create product (name, price, etc.) → savedId is set
Phase 2: Image upload section unlocks (uses savedId)
```

State tracking:
```typescript
const [savedId, setSavedId] = useState<number | null>(null)
// Phase 1 complete when savedId !== null
// Show image uploader only when savedId !== null
```

Modal cleanup (`closeModal`):
```typescript
const closeModal = () => {
  setModalOpen(false)
  setEditingId(null)   // MUST reset — otherwise "Add New" reuses old instance
}
```

Modal always rendered with key to force remount:
```typescript
<ProductFormModal key={editingId ?? "new"} productId={editingId} onClose={closeModal} />
```

---

## Permission Guard

```typescript
import { PermissionGuard } from "@/components/admin/PermissionGuard"

<PermissionGuard module="Orders" action="can_delete">
  <button>Delete</button>
</PermissionGuard>
```

```typescript
import { usePermission } from "@/hooks/usePermission"

const canApprove = usePermission("Quotations", "can_approve")
if (canApprove) { /* show approve button */ }
```

---

## Dynamic Branding (`BrandLogo`)

```typescript
import { BrandLogo } from "@/components/shared/BrandLogo"

<BrandLogo />   // renders logo image if available, else styled text fallback
```

Used in Navbar and Footer. Both are `"use client"` components that read from `useBrandingStore()`.

---

## Error Handling Convention

Always extract backend `detail` from Axios error in `onError`:
```typescript
onError: (e: any) => {
  const detail = e?.response?.data?.detail
  toast.error(detail ? `Failed: ${detail}` : "Something went wrong")
  console.error(e)
}
```

---

## Styling Conventions

- Tailwind CSS utility classes throughout
- `cn()` utility from `src/lib/utils.ts` for conditional class merging
- `formatCurrency()` from `src/lib/utils.ts` for Indian Rupee formatting
- `btn-primary` custom class for primary action buttons (defined in globals.css)
- `font-heading` for page titles
- Skeleton loaders: `animate-pulse` with placeholder divs
- Status badges: `text-xs font-medium px-2 py-1 rounded-full` pattern

---

## Update This File When
- New shared components are created
- New Zustand stores are added
- React Query key conventions change
- New UI patterns are established (new drawer variants, modal patterns, etc.)
- Styling system changes (new custom classes, utility functions)
