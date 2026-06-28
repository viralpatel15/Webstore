"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, Package, CheckCircle2, Truck, MapPin, Clock, XCircle,
  Edit2, Save, X, Receipt, ExternalLink, CreditCard, AlertTriangle,
  FileText, User, Box, Activity, Wrench, DollarSign,
  Check, Ban, RotateCcw, ShieldCheck, Plus, Trash2, Search,
} from "lucide-react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/AdminLayout";
import api from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";
import toast from "react-hot-toast";

// ─── Types ────────────────────────────────────────────────────────────────────

interface OrderItem {
  id: number;
  product_id: number;
  quantity: number;
  unit_price: number;
  total_price: number;
  product_snapshot: { name: string; sku: string; price: number } | null;
}

interface Order {
  id: number;
  order_number: string;
  status: string;
  payment_status: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  amount_paid: number;
  refund_amount: number;
  shipping_address: string | null;
  billing_address: string | null;
  notes: string | null;
  internal_notes: string | null;
  requires_installation: boolean;
  preferred_delivery_date: string | null;
  tracking_number: string | null;
  courier_company: string | null;
  shipping_date: string | null;
  expected_delivery_date: string | null;
  payment_method: string | null;
  payment_reference: string | null;
  payment_date: string | null;
  transaction_id: string | null;
  refund_date: string | null;
  refund_reference: string | null;
  cancellation_reason: string | null;
  confirmed_at: string | null;
  packed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  confirmed_by: number | null;
  cancelled_by: number | null;
  version_no: number;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
  customer: { id: number; full_name: string; email: string; phone: string | null } | null;
}

interface AuditDetail {
  order_number?: string;
  grand_total?: number;
  from?: string;
  to?: string;
  reason?: string;
  amount_paid?: number;
  note?: string;
  changes?: Record<string, { from: string; to: string }>;
  [key: string]: unknown;
}

interface AuditEntry {
  id: number;
  action: string;
  detail: AuditDetail;
  user_name: string;
  created_at: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ORDER_STATUSES = [
  "pending", "confirmed", "processing", "packed", "shipped", "delivered", "completed", "cancelled",
];

const PAYMENT_STATUSES = [
  "pending", "partially_paid", "paid", "failed", "refunded", "partially_refunded",
];

const CANCEL_REASONS = [
  "Customer Request", "Payment Failed", "Out of Stock",
  "Duplicate Order", "Wrong Pricing", "Other",
];

const STATUS_META: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  pending:    { label: "Pending",     color: "text-amber-700",   bg: "bg-amber-50",    icon: Clock },
  confirmed:  { label: "Confirmed",   color: "text-blue-700",    bg: "bg-blue-50",     icon: ShieldCheck },
  processing: { label: "Processing",  color: "text-indigo-700",  bg: "bg-indigo-50",   icon: Package },
  packed:     { label: "Packed",      color: "text-violet-700",  bg: "bg-violet-50",   icon: Box },
  shipped:    { label: "Shipped",     color: "text-cyan-700",    bg: "bg-cyan-50",     icon: Truck },
  delivered:  { label: "Delivered",   color: "text-green-700",   bg: "bg-green-50",    icon: MapPin },
  completed:  { label: "Completed",   color: "text-emerald-700", bg: "bg-emerald-50",  icon: CheckCircle2 },
  cancelled:  { label: "Cancelled",   color: "text-red-700",     bg: "bg-red-50",      icon: XCircle },
  refunded:   { label: "Refunded",    color: "text-gray-600",    bg: "bg-gray-100",    icon: RotateCcw },
};

const PAYMENT_META: Record<string, { label: string; cls: string }> = {
  pending:           { label: "Pending",            cls: "bg-amber-100 text-amber-700" },
  partially_paid:    { label: "Partially Paid",     cls: "bg-orange-100 text-orange-700" },
  paid:              { label: "Paid",               cls: "bg-green-100 text-green-700" },
  failed:            { label: "Failed",             cls: "bg-red-100 text-red-700" },
  refunded:          { label: "Refunded",           cls: "bg-gray-100 text-gray-600" },
  partially_refunded:{ label: "Partially Refunded", cls: "bg-blue-100 text-blue-700" },
};

const LOCKED_STATUSES = new Set(["confirmed", "processing", "packed", "shipped", "delivered", "completed", "cancelled", "refunded"]);

const TIMELINE_STEPS = [
  { status: "pending",    label: "Placed",     ts: null },
  { status: "confirmed",  label: "Confirmed",  ts: "confirmed_at" },
  { status: "processing", label: "Processing", ts: null },
  { status: "packed",     label: "Packed",     ts: "packed_at" },
  { status: "shipped",    label: "Shipped",    ts: "shipped_at" },
  { status: "delivered",  label: "Delivered",  ts: "delivered_at" },
  { status: "completed",  label: "Completed",  ts: "completed_at" },
];

const AUDIT_ICONS: Record<string, string> = {
  "order.created": "🛒",
  "order.confirmed": "✅",
  "order.cancelled": "❌",
  "order.updated": "✏️",
  "order.payment_status_updated": "💳",
  "order.shipment_updated": "🚚",
};

// ─── Sub-components ───────────────────────────────────────────────────────────

// ─── Editable Items Table ─────────────────────────────────────────────────────

function OrderItemsTable({
  order,
  isLocked,
  onUpdated,
}: {
  order: Order;
  isLocked: boolean;
  onUpdated: () => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  const { data: searchResults } = useQuery({
    queryKey: ["product-search", productSearch],
    queryFn: () => api.get("/products/admin-list", { params: { search: productSearch, size: 8 } }).then((r) => r.data.items),
    enabled: productSearch.length >= 2,
  });

  const updateItem = useMutation({
    mutationFn: ({ itemId, qty, price }: { itemId: number; qty: number; price: number }) =>
      api.patch(`/orders/${order.id}/items/${itemId}`, { quantity: qty, unit_price: price }).then((r) => r.data),
    onSuccess: () => { onUpdated(); setEditingId(null); toast.success("Item updated"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to update"),
  });

  const removeItem = useMutation({
    mutationFn: (itemId: number) => api.delete(`/orders/${order.id}/items/${itemId}`).then((r) => r.data),
    onSuccess: () => { onUpdated(); toast.success("Item removed"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to remove"),
  });

  const addItem = useMutation({
    mutationFn: (productId: number) => api.post(`/orders/${order.id}/items`, { product_id: productId, quantity: 1 }).then((r) => r.data),
    onSuccess: () => { onUpdated(); setShowSearch(false); setProductSearch(""); toast.success("Product added"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to add"),
  });

  const startEdit = (item: OrderItem) => {
    setEditingId(item.id);
    setEditQty(String(item.quantity));
    setEditPrice(String(item.unit_price));
  };

  const saveEdit = (itemId: number) => {
    const qty = parseInt(editQty);
    const price = parseFloat(editPrice);
    if (!qty || qty <= 0) { toast.error("Quantity must be at least 1"); return; }
    if (isNaN(price) || price < 0) { toast.error("Invalid price"); return; }
    updateItem.mutate({ itemId, qty, price });
  };

  // Live total for the row being edited
  const editTotal = editQty && editPrice
    ? parseFloat(editPrice) * parseInt(editQty) || 0
    : 0;

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
          <Package size={12} /> Items ({order.items.length})
        </h3>
        {isLocked ? (
          <span className="ml-auto text-xs text-amber-600 flex items-center gap-1">
            <AlertTriangle size={10} /> Locked after confirmation
          </span>
        ) : (
          <button
            onClick={() => { setShowSearch((v) => !v); setProductSearch(""); }}
            className="ml-auto flex items-center gap-1 text-xs bg-primary-50 text-primary-700 border border-primary-200 px-2.5 py-1.5 rounded-lg hover:bg-primary-100 font-medium transition-colors"
          >
            <Plus size={11} /> Add Product
          </button>
        )}
      </div>

      {/* Add product search row */}
      {!isLocked && showSearch && (
        <div className="px-5 py-3 border-b border-gray-100 bg-blue-50/50">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              autoFocus
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
              placeholder="Search product by name or SKU…"
              className="w-full pl-8 pr-4 py-2 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>
          {searchResults && searchResults.length > 0 && (
            <div className="mt-2 bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
              {searchResults.map((p: { id: number; name: string; sku: string; price: number; sale_price: number | null }) => (
                <button
                  key={p.id}
                  onClick={() => addItem.mutate(p.id)}
                  disabled={addItem.isPending}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 text-left border-b border-gray-50 last:border-0 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-800">{p.name}</p>
                    <p className="text-xs text-gray-400">SKU: {p.sku}</p>
                  </div>
                  <span className="text-sm font-semibold text-primary-700">
                    {formatCurrency(p.sale_price ?? p.price)}
                  </span>
                </button>
              ))}
            </div>
          )}
          {productSearch.length >= 2 && searchResults?.length === 0 && (
            <p className="text-xs text-gray-400 mt-2 px-1">No products found</p>
          )}
        </div>
      )}

      {/* Items table */}
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-5 py-3 text-left font-semibold text-gray-500 text-xs">Product</th>
            <th className="px-5 py-3 text-right font-semibold text-gray-500 text-xs">Qty</th>
            <th className="px-5 py-3 text-right font-semibold text-gray-500 text-xs">Unit Price</th>
            <th className="px-5 py-3 text-right font-semibold text-gray-500 text-xs">Total</th>
            {!isLocked && <th className="px-3 py-3 text-right font-semibold text-gray-500 text-xs">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {order.items.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <tr key={item.id} className={`transition-colors ${isEditing ? "bg-blue-50/60" : "hover:bg-gray-50/50"}`}>
                <td className="px-5 py-3">
                  <p className="font-medium text-gray-800">
                    {item.product_snapshot?.name || `Product #${item.product_id}`}
                  </p>
                  {item.product_snapshot?.sku && (
                    <p className="text-xs text-gray-400">SKU: {item.product_snapshot.sku}</p>
                  )}
                </td>

                {/* Qty */}
                <td className="px-5 py-3 text-right">
                  {isEditing ? (
                    <input
                      type="number"
                      min="1"
                      value={editQty}
                      onChange={(e) => setEditQty(e.target.value)}
                      className="w-16 border border-blue-300 rounded-lg px-2 py-1 text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                  ) : (
                    <span className="text-gray-700">{item.quantity}</span>
                  )}
                </td>

                {/* Unit Price */}
                <td className="px-5 py-3 text-right">
                  {isEditing ? (
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="w-28 border border-blue-300 rounded-lg px-2 py-1 text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-400"
                    />
                  ) : (
                    <span className="text-gray-700">{formatCurrency(item.unit_price)}</span>
                  )}
                </td>

                {/* Row total */}
                <td className="px-5 py-3 text-right font-semibold">
                  {isEditing ? (
                    <span className="text-blue-700">{formatCurrency(editTotal)}</span>
                  ) : (
                    <span className="text-gray-900">{formatCurrency(item.total_price)}</span>
                  )}
                </td>

                {/* Actions */}
                {!isLocked && (
                  <td className="px-3 py-3 text-right">
                    {isEditing ? (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => saveEdit(item.id)}
                          disabled={updateItem.isPending}
                          className="w-7 h-7 rounded-lg bg-emerald-500 text-white flex items-center justify-center hover:bg-emerald-600 disabled:opacity-50"
                          title="Save"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="w-7 h-7 rounded-lg bg-gray-100 text-gray-500 flex items-center justify-center hover:bg-gray-200"
                          title="Cancel"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => startEdit(item)}
                          className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100"
                          title="Edit"
                        >
                          <Edit2 size={12} />
                        </button>
                        <button
                          onClick={() => {
                            if (order.items.length <= 1) { toast.error("Cannot remove the last item"); return; }
                            if (confirm(`Remove "${item.product_snapshot?.name || "this item"}"?`)) {
                              removeItem.mutate(item.id);
                            }
                          }}
                          disabled={removeItem.isPending}
                          className="w-7 h-7 rounded-lg bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100 disabled:opacity-40"
                          title="Remove"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Totals */}
      <div className="px-5 py-4 border-t border-gray-100 space-y-1.5 text-sm">
        <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
        {order.discount > 0 && <div className="flex justify-between text-green-600"><span>Discount</span><span>−{formatCurrency(order.discount)}</span></div>}
        {order.tax > 0 && <div className="flex justify-between text-gray-500"><span>Tax</span><span>{formatCurrency(order.tax)}</span></div>}
        <div className="flex justify-between font-bold text-gray-900 text-base pt-2 border-t border-gray-100">
          <span>Grand Total</span><span>{formatCurrency(order.total)}</span>
        </div>
        {order.amount_paid > 0 && (
          <div className="flex justify-between text-green-600"><span>Amount Paid</span><span>{formatCurrency(order.amount_paid)}</span></div>
        )}
        {order.refund_amount > 0 && (
          <div className="flex justify-between text-blue-600"><span>Refunded</span><span>{formatCurrency(order.refund_amount)}</span></div>
        )}
      </div>
    </div>
  );
}

function StatusTimeline({ order }: { order: Order }) {
  const isCancelled = order.status === "cancelled";
  const steps = isCancelled
    ? TIMELINE_STEPS.slice(0, 2)
    : TIMELINE_STEPS;

  const currentIdx = steps.findIndex((s) => s.status === order.status);

  return (
    <div className="relative">
      <div className="flex items-start gap-0 overflow-x-auto pb-2">
        {steps.map((step, i) => {
          const done = !isCancelled && i <= currentIdx;
          const active = !isCancelled && i === currentIdx;
          const ts = step.ts ? (order as unknown as Record<string, string | null>)[step.ts] : (i === 0 ? order.created_at : null);
          return (
            <div key={step.status} className="flex-1 flex flex-col items-center min-w-[70px]">
              <div className="flex items-center w-full">
                {i > 0 && <div className={`flex-1 h-0.5 ${done ? "bg-emerald-400" : "bg-gray-200"}`} />}
                <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border-2 transition-all ${
                  active ? "border-emerald-500 bg-emerald-50 scale-110" :
                  done ? "border-emerald-500 bg-emerald-500" : "border-gray-200 bg-white"
                }`}>
                  {done && !active
                    ? <Check size={13} className="text-white" />
                    : <div className={`w-2 h-2 rounded-full ${active ? "bg-emerald-500" : "bg-gray-300"}`} />
                  }
                </div>
                {i < steps.length - 1 && <div className={`flex-1 h-0.5 ${done && i < currentIdx ? "bg-emerald-400" : "bg-gray-200"}`} />}
              </div>
              <p className={`text-[10px] mt-1.5 font-medium text-center leading-tight ${done ? "text-emerald-700" : "text-gray-400"}`}>{step.label}</p>
              {ts && <p className="text-[9px] text-gray-400 text-center">{formatDate(ts)}</p>}
            </div>
          );
        })}
        {isCancelled && (
          <div className="flex-1 flex flex-col items-center min-w-[70px]">
            <div className="flex items-center w-full">
              <div className="flex-1 h-0.5 bg-red-200" />
              <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 border-2 border-red-400 bg-red-50">
                <XCircle size={13} className="text-red-500" />
              </div>
            </div>
            <p className="text-[10px] mt-1.5 font-medium text-red-600 text-center">Cancelled</p>
            {order.cancelled_at && <p className="text-[9px] text-gray-400 text-center">{formatDate(order.cancelled_at)}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function CancelModal({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [custom, setCustom] = useState("");

  const cancel = useMutation({
    mutationFn: () => api.post(`/orders/${order.id}/cancel`, { reason: reason === "Other" ? custom : reason }),
    onSuccess: () => { toast.success("Order cancelled"); onDone(); onClose(); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to cancel"),
  });

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 bg-black/50 z-40" />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
      >
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
              <Ban size={18} className="text-red-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Cancel Order</h3>
              <p className="text-xs text-gray-500">{order.order_number}</p>
            </div>
            <button onClick={onClose} className="ml-auto p-1.5 hover:bg-gray-100 rounded-lg"><X size={16} /></button>
          </div>

          <p className="text-sm text-gray-600 mb-4">Select a cancellation reason:</p>
          <div className="space-y-2 mb-4">
            {CANCEL_REASONS.map((r) => (
              <label key={r} className={`flex items-center gap-3 p-3 border rounded-xl cursor-pointer transition-colors ${reason === r ? "border-red-400 bg-red-50" : "border-gray-200 hover:border-gray-300"}`}>
                <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="accent-red-500" />
                <span className="text-sm text-gray-700">{r}</span>
              </label>
            ))}
          </div>
          {reason === "Other" && (
            <textarea
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Please describe the reason..."
              rows={2}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-red-400 resize-none"
            />
          )}
          <div className="flex gap-3">
            <button
              onClick={() => cancel.mutate()}
              disabled={!reason || cancel.isPending || (reason === "Other" && !custom.trim())}
              className="flex-1 bg-red-600 text-white rounded-xl py-2.5 text-sm font-medium hover:bg-red-700 disabled:opacity-40 transition-colors"
            >
              {cancel.isPending ? "Cancelling…" : "Cancel Order"}
            </button>
            <button onClick={onClose} className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">
              Keep Order
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function PaymentModal({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({
    payment_status: order.payment_status,
    payment_method: order.payment_method || "",
    payment_reference: order.payment_reference || "",
    transaction_id: order.transaction_id || "",
    amount_paid: String(order.amount_paid || ""),
    payment_date: order.payment_date ? order.payment_date.slice(0, 10) : "",
    refund_amount: String(order.refund_amount || ""),
    refund_date: order.refund_date ? order.refund_date.slice(0, 10) : "",
    refund_reference: order.refund_reference || "",
    note: "",
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const isRefund = ["refunded", "partially_refunded"].includes(form.payment_status);
  const isPayment = ["paid", "partially_paid"].includes(form.payment_status);

  const update = useMutation({
    mutationFn: () => api.post(`/orders/${order.id}/payment-status`, {
      payment_status: form.payment_status,
      payment_method:    form.payment_method    || undefined,
      payment_reference: form.payment_reference || undefined,
      transaction_id:    form.transaction_id    || undefined,
      payment_date:      form.payment_date      || undefined,
      amount_paid:       form.amount_paid ? parseFloat(form.amount_paid) : undefined,
      refund_amount:     form.refund_amount ? parseFloat(form.refund_amount) : undefined,
      refund_date:       form.refund_date       || undefined,
      refund_reference:  form.refund_reference  || undefined,
      note:              form.note              || undefined,
    }),
    onSuccess: () => { toast.success("Payment status updated"); onDone(); onClose(); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed"),
  });

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 bg-black/50 z-40" />
      <motion.div
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "tween", duration: 0.3 }}
        className="fixed right-0 inset-y-0 w-full max-w-md bg-white z-50 shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h3 className="font-semibold text-gray-900">Update Payment Status</h3>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg"><X size={16} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-2">Payment Status</label>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_STATUSES.map((s) => (
                <button key={s} type="button" onClick={() => set("payment_status", s)}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${form.payment_status === s ? "border-primary-400 bg-primary-50 text-primary-700" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                  {PAYMENT_META[s]?.label || s}
                </button>
              ))}
            </div>
          </div>

          {isPayment && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Amount Paid (₹)</label>
                  <input type="number" value={form.amount_paid} onChange={(e) => set("amount_paid", e.target.value)} placeholder="0.00" className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Payment Date</label>
                  <input type="date" value={form.payment_date} onChange={(e) => set("payment_date", e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Payment Method</label>
                <select value={form.payment_method} onChange={(e) => set("payment_method", e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400">
                  <option value="">Select method</option>
                  {["Bank Transfer", "Cash", "UPI", "NEFT", "RTGS", "Cheque", "Credit Card", "Online"].map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Reference No.</label>
                  <input value={form.payment_reference} onChange={(e) => set("payment_reference", e.target.value)} placeholder="UTR / Ref #" className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Transaction ID</label>
                  <input value={form.transaction_id} onChange={(e) => set("transaction_id", e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
                </div>
              </div>
            </>
          )}

          {isRefund && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Refund Amount (₹)</label>
                  <input type="number" value={form.refund_amount} onChange={(e) => set("refund_amount", e.target.value)} placeholder="0.00" className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Refund Date</label>
                  <input type="date" value={form.refund_date} onChange={(e) => set("refund_date", e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Refund Reference</label>
                <input value={form.refund_reference} onChange={(e) => set("refund_reference", e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Note (audit trail)</label>
            <textarea value={form.note} onChange={(e) => set("note", e.target.value)} placeholder="Optional note for audit trail..." rows={2} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-400" />
          </div>
        </div>

        <div className="px-6 py-4 border-t flex gap-3">
          <button onClick={() => update.mutate()} disabled={update.isPending} className="flex-1 bg-primary-600 text-white rounded-xl py-2.5 text-sm font-medium hover:bg-primary-700 disabled:opacity-50">
            {update.isPending ? "Saving…" : "Update Payment"}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
        </div>
      </motion.div>
    </>
  );
}

function ShipmentPanel({ order, onDone }: { order: Order; onDone: () => void }) {
  const [form, setForm] = useState({
    tracking_number: order.tracking_number || "",
    courier_company: order.courier_company || "",
    shipping_date: order.shipping_date ? order.shipping_date.slice(0, 10) : "",
    expected_delivery_date: order.expected_delivery_date ? order.expected_delivery_date.slice(0, 10) : "",
  });
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const update = useMutation({
    mutationFn: () => api.patch(`/orders/${order.id}/shipment`, {
      tracking_number:        form.tracking_number        || undefined,
      courier_company:        form.courier_company        || undefined,
      shipping_date:          form.shipping_date          || undefined,
      expected_delivery_date: form.expected_delivery_date || undefined,
    }),
    onSuccess: () => { toast.success("Shipment updated"); onDone(); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed"),
  });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Courier Company</label>
          <input value={form.courier_company} onChange={(e) => set("courier_company", e.target.value)} placeholder="BlueDart, Delhivery…" className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Tracking Number</label>
          <input value={form.tracking_number} onChange={(e) => set("tracking_number", e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Shipping Date</label>
          <input type="date" value={form.shipping_date} onChange={(e) => set("shipping_date", e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Expected Delivery</label>
          <input type="date" value={form.expected_delivery_date} onChange={(e) => set("expected_delivery_date", e.target.value)} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
        </div>
      </div>
      <button onClick={() => update.mutate()} disabled={update.isPending} className="bg-primary-600 text-white rounded-xl px-4 py-2 text-sm font-medium hover:bg-primary-700 disabled:opacity-50">
        {update.isPending ? "Saving…" : "Save Shipment"}
      </button>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [showCancel, setShowCancel] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [activeTab, setActiveTab] = useState<"details" | "shipment" | "history">("details");
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesInput, setNotesInput] = useState("");

  const { data: order, isLoading } = useQuery<Order>({
    queryKey: ["order", id],
    queryFn: () => api.get(`/orders/${id}`).then((r) => r.data),
  });

  const { data: history } = useQuery<AuditEntry[]>({
    queryKey: ["order-history", id],
    queryFn: () => api.get(`/orders/${id}/history`).then((r) => r.data),
    enabled: activeTab === "history",
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["order", id] });
    qc.invalidateQueries({ queryKey: ["admin-orders"] });
    qc.invalidateQueries({ queryKey: ["order-history", id] });
  };

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.patch(`/orders/${id}`, payload),
    onSuccess: () => { invalidate(); toast.success("Order updated"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Update failed"),
  });

  const confirmMutation = useMutation({
    mutationFn: () => api.post(`/orders/${id}/confirm`),
    onSuccess: () => { invalidate(); toast.success("Order confirmed"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Confirmation failed"),
  });

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="p-6 space-y-4 max-w-5xl mx-auto">
          {[...Array(5)].map((_, i) => <div key={i} className="h-24 bg-gray-100 rounded-2xl animate-pulse" />)}
        </div>
      </AdminLayout>
    );
  }

  if (!order) {
    return (
      <AdminLayout>
        <div className="p-6 text-center text-gray-500">Order not found.</div>
      </AdminLayout>
    );
  }

  const meta = STATUS_META[order.status] || STATUS_META.pending;
  const StatusIcon = meta.icon;
  const isLocked = LOCKED_STATUSES.has(order.status);
  const isCancelled = order.status === "cancelled";
  const isTerminal = ["completed", "cancelled", "refunded"].includes(order.status);
  const paymentMeta = PAYMENT_META[order.payment_status] || { label: order.payment_status, cls: "bg-gray-100 text-gray-600" };

  const canConfirm = order.status === "pending";
  const canCancel = ["pending", "confirmed", "processing"].includes(order.status);

  // Next logical status
  const NEXT_STATUS: Record<string, { label: string; status: string; color: string }> = {
    confirmed:  { label: "Mark Processing", status: "processing", color: "bg-indigo-600 hover:bg-indigo-700 text-white" },
    processing: { label: "Mark Packed",     status: "packed",     color: "bg-violet-600 hover:bg-violet-700 text-white" },
    packed:     { label: "Mark Shipped",    status: "shipped",    color: "bg-cyan-600 hover:bg-cyan-700 text-white" },
    shipped:    { label: "Mark Delivered",  status: "delivered",  color: "bg-green-600 hover:bg-green-700 text-white" },
    delivered:  { label: "Complete Order",  status: "completed",  color: "bg-emerald-600 hover:bg-emerald-700 text-white" },
  };
  const nextAction = NEXT_STATUS[order.status];

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5">

        {/* Header */}
        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={() => router.back()} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500">
            <ArrowLeft size={18} />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-heading font-bold text-gray-900">{order.order_number}</h1>
            <p className="text-sm text-gray-500">Placed {formatDate(order.created_at)} · v{order.version_no}</p>
          </div>
          <Link href={`/admin/invoices?order=${order.id}`} className="flex items-center gap-1.5 text-sm text-primary-600 hover:underline font-medium">
            <Receipt size={14} /> Invoice <ExternalLink size={11} />
          </Link>
        </div>

        {/* Status banner */}
        <div className="bg-white rounded-2xl shadow-sm p-4 flex flex-wrap items-center gap-3">
          <div className={`w-10 h-10 ${meta.bg} rounded-xl flex items-center justify-center shrink-0`}>
            <StatusIcon size={18} className={meta.color} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-sm font-bold ${meta.color}`}>{meta.label}</span>
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${paymentMeta.cls}`}>
                {paymentMeta.label}
              </span>
              {isCancelled && order.cancellation_reason && (
                <span className="text-xs text-red-500">Reason: {order.cancellation_reason}</span>
              )}
            </div>
            {isLocked && !isTerminal && (
              <p className="text-xs text-amber-600 mt-0.5 flex items-center gap-1">
                <AlertTriangle size={10} /> Order is locked — items, prices, and customer cannot be edited
              </p>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowPayment(true)}
              className="flex items-center gap-1.5 text-xs border border-gray-200 bg-white px-3 py-2 rounded-xl hover:bg-gray-50 font-medium text-gray-700"
            >
              <CreditCard size={13} /> Payment
            </button>
            {canConfirm && (
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => { if (confirm("Confirm this order? This will lock items and prices.")) confirmMutation.mutate(); }}
                disabled={confirmMutation.isPending}
                className="flex items-center gap-1.5 text-xs bg-blue-600 text-white px-3 py-2 rounded-xl hover:bg-blue-700 font-medium disabled:opacity-50"
              >
                <ShieldCheck size={13} /> {confirmMutation.isPending ? "Confirming…" : "Confirm Order"}
              </motion.button>
            )}
            {nextAction && (
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => updateMutation.mutate({ status: nextAction.status })}
                disabled={updateMutation.isPending}
                className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl font-medium ${nextAction.color}`}
              >
                <Truck size={13} /> {nextAction.label}
              </motion.button>
            )}
            {canCancel && (
              <button
                onClick={() => setShowCancel(true)}
                className="flex items-center gap-1.5 text-xs bg-red-50 text-red-600 border border-red-200 px-3 py-2 rounded-xl hover:bg-red-100 font-medium"
              >
                <Ban size={13} /> Cancel
              </button>
            )}
          </div>
        </div>

        {/* Timeline */}
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">Order Timeline</h2>
          <StatusTimeline order={order} />
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 gap-0">
          {([
            { key: "details",  label: "Details",  icon: FileText },
            { key: "shipment", label: "Shipment", icon: Truck },
            { key: "history",  label: "History",  icon: Activity },
          ] as const).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
                activeTab === key ? "border-primary-500 text-primary-700" : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {/* Tab: Details */}
        {activeTab === "details" && (
          <div className="space-y-5">
            {/* Customer + Addresses */}
            <div className="grid md:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl p-5 shadow-sm">
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5"><User size={12} /> Customer</h3>
                {order.customer ? (
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-gray-900">{order.customer.full_name}</p>
                    <p className="text-gray-500">{order.customer.email}</p>
                    {order.customer.phone && <p className="text-gray-500">{order.customer.phone}</p>}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">No customer info</p>
                )}
              </div>

              <div className="bg-white rounded-2xl p-5 shadow-sm">
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5"><MapPin size={12} /> Addresses</h3>
                <div className="space-y-3 text-sm">
                  {order.shipping_address && (
                    <div>
                      <p className="text-xs text-gray-400 mb-0.5">Shipping</p>
                      <p className="text-gray-700 leading-relaxed">{order.shipping_address}</p>
                    </div>
                  )}
                  {order.billing_address && order.billing_address !== order.shipping_address && (
                    <div>
                      <p className="text-xs text-gray-400 mb-0.5">Billing</p>
                      <p className="text-gray-700 leading-relaxed">{order.billing_address}</p>
                    </div>
                  )}
                  {order.requires_installation && (
                    <span className="inline-flex items-center gap-1 bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full">
                      <Wrench size={10} /> Installation Required
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Order Items */}
            <OrderItemsTable order={order} isLocked={isLocked} onUpdated={invalidate} />
            {/* Payment Details (if filled) */}
            {(order.payment_method || order.payment_reference || order.transaction_id) && (
              <div className="bg-white rounded-2xl p-5 shadow-sm">
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5"><DollarSign size={12} /> Payment Details</h3>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  {order.payment_method && <><dt className="text-gray-400">Method</dt><dd className="font-medium text-gray-800">{order.payment_method}</dd></>}
                  {order.payment_reference && <><dt className="text-gray-400">Reference</dt><dd className="font-medium text-gray-800">{order.payment_reference}</dd></>}
                  {order.transaction_id && <><dt className="text-gray-400">Transaction ID</dt><dd className="font-medium text-gray-800">{order.transaction_id}</dd></>}
                  {order.payment_date && <><dt className="text-gray-400">Payment Date</dt><dd className="font-medium text-gray-800">{formatDate(order.payment_date)}</dd></>}
                  {order.refund_amount > 0 && <><dt className="text-gray-400">Refund Amount</dt><dd className="font-medium text-blue-600">{formatCurrency(order.refund_amount)}</dd></>}
                  {order.refund_reference && <><dt className="text-gray-400">Refund Ref</dt><dd className="font-medium text-gray-800">{order.refund_reference}</dd></>}
                </dl>
              </div>
            )}

            {/* Notes */}
            <div className="bg-white rounded-2xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5"><FileText size={12} /> Notes</h3>
                {!editingNotes && (
                  <button onClick={() => { setNotesInput(order.internal_notes || ""); setEditingNotes(true); }} className="text-xs text-primary-600 hover:underline flex items-center gap-1">
                    <Edit2 size={11} /> Edit Internal Notes
                  </button>
                )}
              </div>
              {order.notes && (
                <div className="bg-gray-50 rounded-xl p-3 mb-3">
                  <p className="text-xs text-gray-400 mb-1">Customer Notes</p>
                  <p className="text-sm text-gray-700">{order.notes}</p>
                </div>
              )}
              {editingNotes ? (
                <div className="space-y-2">
                  <textarea
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    rows={3}
                    placeholder="Internal notes (not visible to customer)..."
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-400"
                  />
                  <div className="flex gap-2">
                    <button onClick={() => { updateMutation.mutate({ internal_notes: notesInput }); setEditingNotes(false); }} className="text-xs bg-primary-600 text-white px-3 py-1.5 rounded-lg hover:bg-primary-700">Save</button>
                    <button onClick={() => setEditingNotes(false)} className="text-xs border border-gray-200 px-3 py-1.5 rounded-lg text-gray-600 hover:bg-gray-50">Cancel</button>
                  </div>
                </div>
              ) : order.internal_notes ? (
                <div className="bg-amber-50 rounded-xl p-3">
                  <p className="text-xs text-amber-600 mb-1">Internal Notes</p>
                  <p className="text-sm text-amber-800">{order.internal_notes}</p>
                </div>
              ) : (
                <p className="text-sm text-gray-400 italic">No internal notes</p>
              )}
            </div>
          </div>
        )}

        {/* Tab: Shipment */}
        {activeTab === "shipment" && (
          <div className="bg-white rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-1.5"><Truck size={12} /> Shipment Details</h3>

            {/* Current shipment info display */}
            {(order.tracking_number || order.courier_company) && (
              <dl className="grid grid-cols-2 gap-3 text-sm mb-4 p-3 bg-gray-50 rounded-xl">
                {order.courier_company && <><dt className="text-gray-400">Courier</dt><dd className="font-medium text-gray-800">{order.courier_company}</dd></>}
                {order.tracking_number && <><dt className="text-gray-400">Tracking No.</dt><dd className="font-medium text-gray-800">{order.tracking_number}</dd></>}
                {order.shipping_date && <><dt className="text-gray-400">Shipped On</dt><dd className="font-medium text-gray-800">{formatDate(order.shipping_date)}</dd></>}
                {order.expected_delivery_date && <><dt className="text-gray-400">Expected By</dt><dd className="font-medium text-gray-800">{formatDate(order.expected_delivery_date)}</dd></>}
              </dl>
            )}

            {!isCancelled && (
              <ShipmentPanel order={order} onDone={invalidate} />
            )}
            {isCancelled && (
              <p className="text-sm text-gray-400 italic">Shipment details cannot be edited for cancelled orders.</p>
            )}
          </div>
        )}

        {/* Tab: History */}
        {activeTab === "history" && (
          <div className="bg-white rounded-2xl p-5 shadow-sm">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4 flex items-center gap-1.5"><Activity size={12} /> Audit History</h3>
            {!history ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}
              </div>
            ) : history.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No history yet</p>
            ) : (
              <div className="relative">
                <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-100" />
                <div className="space-y-4">
                  {history.map((entry) => {
                    const icon = AUDIT_ICONS[entry.action] || "📋";
                    const actionLabel = entry.action.replace("order.", "").replace(/_/g, " ");
                    return (
                      <div key={entry.id} className="flex gap-4 relative">
                        <div className="w-8 h-8 rounded-full bg-white border-2 border-gray-100 flex items-center justify-center shrink-0 z-10 text-sm">
                          {icon}
                        </div>
                        <div className="flex-1 min-w-0 pb-4">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <p className="text-sm font-medium text-gray-800 capitalize">{actionLabel}</p>
                            <span className="text-xs text-gray-400">by {entry.user_name}</span>
                            <span className="text-xs text-gray-400 ml-auto">{formatDate(entry.created_at)}</span>
                          </div>
                          {entry.detail && Object.keys(entry.detail).length > 0 && (
                            <div className="mt-1.5 bg-gray-50 rounded-lg p-2.5 text-xs text-gray-600">
                              {entry.action === "order.payment_status_updated" && (
                                <p>
                                  Payment: <span className="font-medium">{String(entry.detail.from)}</span>
                                  {" → "}
                                  <span className="font-medium text-green-700">{String(entry.detail.to)}</span>
                                  {entry.detail.amount_paid ? ` · ₹${String(entry.detail.amount_paid)}` : ""}
                                  {entry.detail.note ? ` · ${String(entry.detail.note)}` : ""}
                                </p>
                              )}
                              {entry.action === "order.cancelled" && (
                                <p>Reason: <span className="font-medium text-red-600">{String(entry.detail.reason)}</span></p>
                              )}
                              {entry.action === "order.updated" && entry.detail.changes && (
                                <div className="space-y-0.5">
                                  {Object.entries(entry.detail.changes as Record<string, { from: string; to: string }>).map(([field, change]) => (
                                    <p key={field} className="capitalize">
                                      {field.replace(/_/g, " ")}: <span className="line-through text-gray-400">{String(change.from)}</span>
                                      {" → "}
                                      <span className="font-medium">{String(change.to)}</span>
                                    </p>
                                  ))}
                                </div>
                              )}
                              {entry.action === "order.shipment_updated" && entry.detail.changes && (
                                <div className="space-y-0.5">
                                  {Object.entries(entry.detail.changes as Record<string, { from: string; to: string }>).map(([field, change]) => (
                                    <p key={field} className="capitalize">
                                      {field.replace(/_/g, " ")}: <span className="font-medium">{String(change.to)}</span>
                                    </p>
                                  ))}
                                </div>
                              )}
                              {["order.created", "order.confirmed"].includes(entry.action) && (
                                <p className="text-gray-500">{entry.detail.order_number ? `Order ${entry.detail.order_number}` : ""}{entry.detail.grand_total ? ` · ₹${entry.detail.grand_total}` : ""}</p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      <AnimatePresence>
        {showCancel && (
          <CancelModal
            order={order}
            onClose={() => setShowCancel(false)}
            onDone={invalidate}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showPayment && (
          <PaymentModal
            order={order}
            onClose={() => setShowPayment(false)}
            onDone={invalidate}
          />
        )}
      </AnimatePresence>
    </AdminLayout>
  );
}
