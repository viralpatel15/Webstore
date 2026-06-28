"use client";

import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Clock, ChevronDown, Eye, Plus, X, Trash2, Package } from "lucide-react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import api from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";
import toast from "react-hot-toast";

interface Order {
  id: number;
  order_number: string;
  status: string;
  payment_status: string;
  total: number;
  created_at: string;
  customer?: { full_name: string; email: string };
  requires_installation: boolean;
}

interface CustomerOption { id: number; full_name: string; email: string; phone: string | null }
interface ProductOption { id: number; name: string; sku: string; price: number; sale_price: number | null }

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  confirmed: "bg-blue-100 text-blue-700",
  processing: "bg-indigo-100 text-indigo-700",
  shipped: "bg-cyan-100 text-cyan-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
};
const STATUS_OPTIONS = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

/* ─── Customer search autocomplete ─────────────────────────────────── */
function CustomerSearch({ value, onChange }: { value: CustomerOption | null; onChange: (c: CustomerOption | null) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const { data } = useQuery({
    queryKey: ["customer-search", q],
    queryFn: () => api.get("/admin/users", { params: { role: "customer", size: 20 } }).then((r) =>
      (r.data as CustomerOption[]).filter((c) =>
        !q || c.full_name.toLowerCase().includes(q.toLowerCase()) || (c.email || "").toLowerCase().includes(q.toLowerCase())
      )
    ),
    enabled: open,
  });

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  if (value) {
    return (
      <div className="flex items-center justify-between border border-primary-300 bg-primary-50 rounded-xl px-3 py-2.5">
        <div>
          <p className="text-sm font-medium text-gray-800">{value.full_name}</p>
          <p className="text-xs text-gray-500">{value.email} {value.phone && `· ${value.phone}`}</p>
        </div>
        <button onClick={() => onChange(null)} className="text-gray-400 hover:text-red-500 ml-2"><X size={16} /></button>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search customer by name or email…"
          className="w-full pl-8 pr-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
        />
      </div>
      {open && data && data.length > 0 && (
        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
          {data.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => { onChange(c); setQ(""); setOpen(false); }}
              className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-sm"
            >
              <p className="font-medium text-gray-800">{c.full_name}</p>
              <p className="text-xs text-gray-400">{c.email}</p>
            </button>
          ))}
        </div>
      )}
      {open && data && data.length === 0 && (
        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg px-4 py-3 text-sm text-gray-400">
          No customers found
        </div>
      )}
    </div>
  );
}

/* ─── Product search autocomplete ───────────────────────────────────── */
function ProductSearch({ onSelect }: { onSelect: (p: ProductOption) => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const { data } = useQuery({
    queryKey: ["product-search", q],
    queryFn: () => api.get("/products", { params: { search: q || undefined, size: 20 } }).then((r) => r.data.items),
    enabled: open,
  });

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search and add product…"
          className="w-full pl-8 pr-3 py-2.5 border border-dashed border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
        />
      </div>
      {open && data && data.length > 0 && (
        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg max-h-52 overflow-y-auto">
          {data.map((p: ProductOption) => (
            <button
              key={p.id}
              type="button"
              onClick={() => { onSelect(p); setQ(""); setOpen(false); }}
              className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-sm flex justify-between items-center gap-4"
            >
              <div>
                <p className="font-medium text-gray-800">{p.name}</p>
                <p className="text-xs text-gray-400">SKU: {p.sku}</p>
              </div>
              <span className="font-semibold text-primary-700 shrink-0">{formatCurrency(p.sale_price ?? p.price)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── New Order Drawer ──────────────────────────────────────────────── */
interface LineItem { product_id: number; name: string; sku: string; unit_price: number; quantity: number }

function NewOrderDrawer({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [customer, setCustomer] = useState<CustomerOption | null>(null);
  const [items, setItems] = useState<LineItem[]>([]);
  const [shippingAddress, setShippingAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [requiresInstallation, setRequiresInstallation] = useState(false);

  const addProduct = (p: ProductOption) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.product_id === p.id);
      if (existing) return prev.map((i) => i.product_id === p.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { product_id: p.id, name: p.name, sku: p.sku, unit_price: p.sale_price ?? p.price, quantity: 1 }];
    });
  };

  const updateQty = (pid: number, qty: number) => {
    if (qty <= 0) { setItems((prev) => prev.filter((i) => i.product_id !== pid)); return; }
    setItems((prev) => prev.map((i) => i.product_id === pid ? { ...i, quantity: qty } : i));
  };

  const subtotal = items.reduce((s, i) => s + i.unit_price * i.quantity, 0);

  const create = useMutation({
    mutationFn: () => api.post("/orders", {
      customer_id: customer?.id,
      items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
      shipping_address: shippingAddress || undefined,
      notes: notes || undefined,
      requires_installation: requiresInstallation,
    }).then((r) => r.data),
    onSuccess: (order) => {
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(`Order ${order.order_number} created`);
      onClose();
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to create order"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) { toast.error("Select a customer"); return; }
    if (items.length === 0) { toast.error("Add at least one product"); return; }
    create.mutate();
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/40 z-40"
      />
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "tween", duration: 0.3 }}
        className="fixed right-0 inset-y-0 w-full max-w-lg bg-white z-50 shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-heading font-semibold text-gray-900 text-lg">New Order</h2>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Customer */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Customer <span className="text-red-400">*</span></label>
            <CustomerSearch value={customer} onChange={setCustomer} />
          </div>

          {/* Products */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Products <span className="text-red-400">*</span></label>
            <ProductSearch onSelect={addProduct} />

            {items.length > 0 && (
              <div className="mt-3 border border-gray-100 rounded-xl overflow-hidden">
                {items.map((item) => (
                  <div key={item.product_id} className="flex items-center gap-3 px-3 py-2.5 border-b border-gray-50 last:border-0">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{item.name}</p>
                      <p className="text-xs text-gray-400">{formatCurrency(item.unit_price)} each</p>
                    </div>
                    <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                      <button type="button" onClick={() => updateQty(item.product_id, item.quantity - 1)} className="px-2 py-1 hover:bg-gray-50 text-gray-500 text-lg leading-none">−</button>
                      <span className="px-3 text-sm font-semibold min-w-[2rem] text-center">{item.quantity}</span>
                      <button type="button" onClick={() => updateQty(item.product_id, item.quantity + 1)} className="px-2 py-1 hover:bg-gray-50 text-gray-500 text-lg leading-none">+</button>
                    </div>
                    <span className="text-sm font-semibold text-gray-800 w-20 text-right">{formatCurrency(item.unit_price * item.quantity)}</span>
                    <button type="button" onClick={() => updateQty(item.product_id, 0)} className="text-gray-300 hover:text-red-400 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <div className="flex justify-between px-3 py-2.5 bg-gray-50 text-sm font-bold text-gray-800">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
              </div>
            )}
          </div>

          {/* Shipping Address */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Shipping Address</label>
            <textarea
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              placeholder="Full delivery address…"
              rows={3}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any special instructions…"
              rows={2}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>

          {/* Installation toggle */}
          <label className="flex items-center gap-3 cursor-pointer">
            <div
              onClick={() => setRequiresInstallation((v) => !v)}
              className={`w-10 h-5 rounded-full transition-colors relative ${requiresInstallation ? "bg-primary-500" : "bg-gray-200"}`}
            >
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${requiresInstallation ? "left-5" : "left-0.5"}`} />
            </div>
            <span className="text-sm text-gray-700">Requires Installation</span>
          </label>
        </form>

        <div className="px-6 py-4 border-t border-gray-100 flex gap-3">
          <button
            onClick={handleSubmit}
            disabled={create.isPending}
            className="flex-1 flex items-center justify-center gap-2 bg-primary-600 text-white rounded-xl py-2.5 text-sm font-medium hover:bg-primary-700 disabled:opacity-50 transition-colors"
          >
            <Package size={15} /> {create.isPending ? "Creating…" : "Create Order"}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">
            Cancel
          </button>
        </div>
      </motion.div>
    </>
  );
}

/* ─── Main Page ─────────────────────────────────────────────────────── */
export default function AdminOrdersPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [showNew, setShowNew] = useState(false);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-orders", search, statusFilter, page],
    queryFn: () => api.get("/orders", { params: { search: search || undefined, status: statusFilter || undefined, page, size: 20 } }).then((r) => r.data),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => api.patch(`/orders/${id}`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-orders"] }); toast.success("Order status updated"); },
    onError: () => toast.error("Failed to update"),
  });

  return (
    <AdminLayout><PermissionGuard module="Orders">
      <div className="p-4 sm:p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-heading font-bold text-gray-900">Orders</h1>
            <p className="text-gray-500 text-sm">{data?.total ?? 0} total orders</p>
          </div>
          <button
            onClick={() => setShowNew(true)}
            className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            <Plus size={16} /> New Order
          </button>
        </div>

        {/* Filters */}
        <div className="flex gap-4 mb-6 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by order number..." className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
          </div>
          <div className="relative">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="appearance-none bg-white border border-gray-200 rounded-xl px-4 py-2.5 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400">
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Order</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Customer</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Total</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Status</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Date</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Update Status</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {isLoading
                  ? [...Array(6)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        {[...Array(7)].map((_, j) => <td key={j} className="px-5 py-4"><div className="h-4 bg-gray-200 rounded" /></td>)}
                      </tr>
                    ))
                  : data?.items?.map((order: Order) => (
                      <motion.tr key={order.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-gray-800">{order.order_number}</p>
                          {order.requires_installation && <p className="text-xs text-orange-500">Needs Installation</p>}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-medium text-gray-700">{order.customer?.full_name || "Guest"}</p>
                          <p className="text-xs text-gray-400">{order.customer?.email}</p>
                        </td>
                        <td className="px-5 py-4 font-bold text-primary-700">{formatCurrency(order.total)}</td>
                        <td className="px-5 py-4">
                          <span className={`text-xs font-medium px-2 py-1 rounded-full capitalize ${STATUS_COLORS[order.status] || "bg-gray-100 text-gray-600"}`}>
                            {order.status}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-gray-500 flex items-center gap-1"><Clock size={12} /> {formatDate(order.created_at)}</td>
                        <td className="px-5 py-4">
                          <select
                            value={order.status}
                            onChange={(e) => updateStatus.mutate({ id: order.id, status: e.target.value })}
                            className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-400"
                          >
                            {STATUS_OPTIONS.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
                          </select>
                        </td>
                        <td className="px-5 py-4">
                          <Link href={`/admin/orders/${order.id}`} className="text-primary-600 hover:text-primary-700">
                            <Eye size={16} />
                          </Link>
                        </td>
                      </motion.tr>
                    ))}
              </tbody>
            </table>
          </div>

          {data && data.pages > 1 && (
            <div className="p-5 border-t border-gray-50 flex justify-center gap-2">
              {Array.from({ length: data.pages }, (_, i) => i + 1).map((p) => (
                <button key={p} onClick={() => setPage(p)} className={`w-9 h-9 rounded-lg text-sm font-medium ${p === page ? "bg-primary-600 text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"}`}>{p}</button>
              ))}
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showNew && <NewOrderDrawer onClose={() => setShowNew(false)} />}
      </AnimatePresence>
    </PermissionGuard></AdminLayout>
  );
}
