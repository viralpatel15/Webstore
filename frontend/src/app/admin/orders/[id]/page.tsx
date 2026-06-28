"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ArrowLeft, Package, CheckCircle2, Truck, MapPin, Clock, XCircle,
  Edit2, Save, X, Receipt, ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/AdminLayout";
import api from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";
import toast from "react-hot-toast";

const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

const STATUS_META: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  pending:    { label: "Pending",    color: "text-amber-700",  bg: "bg-amber-100",   icon: Clock },
  confirmed:  { label: "Confirmed",  color: "text-blue-700",   bg: "bg-blue-100",    icon: CheckCircle2 },
  processing: { label: "Processing", color: "text-indigo-700", bg: "bg-indigo-100",  icon: Package },
  shipped:    { label: "Shipped",    color: "text-cyan-700",   bg: "bg-cyan-100",    icon: Truck },
  delivered:  { label: "Delivered",  color: "text-green-700",  bg: "bg-green-100",   icon: MapPin },
  cancelled:  { label: "Cancelled",  color: "text-red-700",    bg: "bg-red-100",     icon: XCircle },
};

const PAYMENT_STATUS_COLORS: Record<string, string> = {
  unpaid: "bg-red-100 text-red-700",
  partial: "bg-amber-100 text-amber-700",
  paid: "bg-green-100 text-green-700",
  refunded: "bg-gray-100 text-gray-600",
};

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
  shipping_address: string | null;
  notes: string | null;
  requires_installation: boolean;
  tracking_number: string | null;
  confirmed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  items: OrderItem[];
  customer: { id: number; full_name: string; email: string; phone: string | null } | null;
}

const TIMELINE_STEPS = [
  { status: "pending",    label: "Order Placed",   ts_field: null },
  { status: "confirmed",  label: "Confirmed",      ts_field: "confirmed_at" },
  { status: "processing", label: "Processing",     ts_field: null },
  { status: "shipped",    label: "Shipped",        ts_field: "shipped_at" },
  { status: "delivered",  label: "Delivered",      ts_field: "delivered_at" },
];

function StatusTimeline({ order }: { order: Order }) {
  const currentIdx = TIMELINE_STEPS.findIndex((s) => s.status === order.status);
  const isCancelled = order.status === "cancelled";
  return (
    <div className="relative flex items-start gap-0">
      {TIMELINE_STEPS.map((step, i) => {
        const done = !isCancelled && i <= currentIdx;
        const active = !isCancelled && i === currentIdx;
        const ts = step.ts_field ? (order as Record<string, string | null>)[step.ts_field] : (i === 0 ? order.created_at : null);
        return (
          <div key={step.status} className="flex-1 flex flex-col items-center">
            <div className="flex items-center w-full">
              {i > 0 && <div className={`flex-1 h-0.5 ${done ? "bg-emerald-500" : "bg-gray-200"}`} />}
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border-2 ${
                active ? "border-emerald-500 bg-emerald-50" :
                done ? "border-emerald-500 bg-emerald-500" :
                "border-gray-200 bg-white"
              }`}>
                {done && !active
                  ? <CheckCircle2 size={16} className="text-white" />
                  : <div className={`w-2.5 h-2.5 rounded-full ${active ? "bg-emerald-500" : "bg-gray-300"}`} />
                }
              </div>
              {i < TIMELINE_STEPS.length - 1 && <div className={`flex-1 h-0.5 ${done && i < currentIdx ? "bg-emerald-500" : "bg-gray-200"}`} />}
            </div>
            <p className={`text-xs mt-2 font-medium text-center ${done ? "text-emerald-700" : "text-gray-400"}`}>{step.label}</p>
            {ts && <p className="text-[10px] text-gray-400 mt-0.5 text-center">{formatDate(ts)}</p>}
          </div>
        );
      })}
      {isCancelled && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="bg-red-100 text-red-700 text-xs font-medium px-3 py-1 rounded-full border border-red-200">
            Order Cancelled {order.cancelled_at ? `· ${formatDate(order.cancelled_at)}` : ""}
          </span>
        </div>
      )}
    </div>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [editingStatus, setEditingStatus] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [trackingInput, setTrackingInput] = useState("");
  const [editingTracking, setEditingTracking] = useState(false);

  const { data: order, isLoading } = useQuery<Order>({
    queryKey: ["order", id],
    queryFn: () => api.get(`/orders/${id}`).then((r) => r.data),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.patch(`/orders/${id}`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["order", id] });
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success("Order updated");
      setEditingStatus(false);
      setEditingTracking(false);
    },
    onError: () => toast.error("Update failed"),
  });

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="p-6 space-y-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />)}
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

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 space-y-6 max-w-5xl mx-auto">
        {/* Back + Header */}
        <div className="flex items-center gap-4">
          <button onClick={() => router.back()} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500">
            <ArrowLeft size={18} />
          </button>
          <div className="flex-1">
            <h1 className="text-xl font-heading font-bold text-gray-900">{order.order_number}</h1>
            <p className="text-sm text-gray-500">Placed {formatDate(order.created_at)}</p>
          </div>
          <Link href={`/admin/invoices?order=${order.id}`} className="flex items-center gap-2 text-sm text-primary-600 hover:underline">
            <Receipt size={15} /> View Invoice
          </Link>
        </div>

        {/* Status + Actions */}
        <div className="bg-white rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div className={`w-10 h-10 ${meta.bg} rounded-xl flex items-center justify-center`}>
              <StatusIcon size={18} className={meta.color} />
            </div>
            <div>
              <p className="text-xs text-gray-400">Order Status</p>
              <span className={`text-sm font-semibold ${meta.color}`}>{meta.label}</span>
            </div>
            <div className={`ml-4 px-2 py-1 rounded-full text-xs font-medium ${PAYMENT_STATUS_COLORS[order.payment_status]}`}>
              {order.payment_status}
            </div>
          </div>

          {!editingStatus ? (
            <button onClick={() => { setNewStatus(order.status); setEditingStatus(true); }} className="flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 font-medium">
              <Edit2 size={14} /> Change Status
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-400">
                {ORDER_STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
              </select>
              <button onClick={() => updateMutation.mutate({ status: newStatus })} className="p-1.5 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600">
                <Save size={14} />
              </button>
              <button onClick={() => setEditingStatus(false)} className="p-1.5 bg-gray-100 text-gray-500 rounded-lg hover:bg-gray-200">
                <X size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Timeline */}
        <div className="bg-white rounded-2xl p-6 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700 mb-6">Order Timeline</h2>
          <StatusTimeline order={order} />
        </div>

        {/* Two-column: Customer + Shipping */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Customer */}
          <div className="bg-white rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Customer</h2>
            {order.customer ? (
              <div className="space-y-2 text-sm">
                <p className="font-medium text-gray-900">{order.customer.full_name}</p>
                <p className="text-gray-500">{order.customer.email}</p>
                {order.customer.phone && <p className="text-gray-500">{order.customer.phone}</p>}
                <Link href={`/admin/customers?id=${order.customer.id}`} className="text-primary-600 text-xs hover:underline flex items-center gap-1 mt-2">
                  View Customer <ExternalLink size={11} />
                </Link>
              </div>
            ) : (
              <p className="text-sm text-gray-400">No customer info</p>
            )}
          </div>

          {/* Shipping + Tracking */}
          <div className="bg-white rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Shipping</h2>
            <div className="text-sm text-gray-600 space-y-2">
              {order.shipping_address && <p className="leading-relaxed">{order.shipping_address}</p>}
              {order.requires_installation && (
                <span className="inline-block bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full">Needs Installation</span>
              )}
              <div className="flex items-center gap-2 mt-3">
                <p className="text-xs text-gray-400">Tracking:</p>
                {!editingTracking ? (
                  <>
                    <span className="text-sm font-medium text-gray-800">{order.tracking_number || "—"}</span>
                    <button onClick={() => { setTrackingInput(order.tracking_number || ""); setEditingTracking(true); }} className="text-primary-600 hover:text-primary-700">
                      <Edit2 size={12} />
                    </button>
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <input value={trackingInput} onChange={(e) => setTrackingInput(e.target.value)} placeholder="Enter tracking number" className="text-sm border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-primary-400" />
                    <button onClick={() => updateMutation.mutate({ tracking_number: trackingInput })} className="p-1 bg-emerald-500 text-white rounded hover:bg-emerald-600">
                      <Save size={12} />
                    </button>
                    <button onClick={() => setEditingTracking(false)} className="p-1 bg-gray-100 text-gray-500 rounded hover:bg-gray-200">
                      <X size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Order Items */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-700">Items ({order.items.length})</h2>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-5 py-3 text-left font-semibold text-gray-500">Product</th>
                <th className="px-5 py-3 text-right font-semibold text-gray-500">Qty</th>
                <th className="px-5 py-3 text-right font-semibold text-gray-500">Unit Price</th>
                <th className="px-5 py-3 text-right font-semibold text-gray-500">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-5 py-3">
                    <p className="font-medium text-gray-800">{item.product_snapshot?.name || `Product #${item.product_id}`}</p>
                    {item.product_snapshot?.sku && <p className="text-xs text-gray-400">SKU: {item.product_snapshot.sku}</p>}
                  </td>
                  <td className="px-5 py-3 text-right text-gray-700">{item.quantity}</td>
                  <td className="px-5 py-3 text-right text-gray-700">{formatCurrency(item.unit_price)}</td>
                  <td className="px-5 py-3 text-right font-semibold text-gray-900">{formatCurrency(item.total_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-5 py-4 border-t border-gray-100 space-y-1 text-sm">
            <div className="flex justify-between text-gray-500"><span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between text-green-600"><span>Discount</span><span>−{formatCurrency(order.discount)}</span></div>}
            {order.tax > 0 && <div className="flex justify-between text-gray-500"><span>Tax</span><span>{formatCurrency(order.tax)}</span></div>}
            <div className="flex justify-between font-bold text-gray-900 text-base pt-2 border-t border-gray-100"><span>Total</span><span>{formatCurrency(order.total)}</span></div>
          </div>
        </div>

        {/* Notes */}
        {order.notes && (
          <div className="bg-white rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-gray-700 mb-2">Notes</h2>
            <p className="text-sm text-gray-600">{order.notes}</p>
          </div>
        )}

        {/* Quick status action buttons */}
        <div className="flex flex-wrap gap-3">
          {order.status === "pending" && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => updateMutation.mutate({ status: "confirmed" })}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700"
            >
              <CheckCircle2 size={15} /> Confirm Order
            </motion.button>
          )}
          {order.status === "confirmed" && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => updateMutation.mutate({ status: "processing" })}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700"
            >
              <Package size={15} /> Mark Processing
            </motion.button>
          )}
          {order.status === "processing" && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => updateMutation.mutate({ status: "shipped" })}
              className="flex items-center gap-2 px-5 py-2.5 bg-cyan-600 text-white rounded-xl text-sm font-medium hover:bg-cyan-700"
            >
              <Truck size={15} /> Mark Shipped
            </motion.button>
          )}
          {order.status === "shipped" && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => updateMutation.mutate({ status: "delivered" })}
              className="flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700"
            >
              <MapPin size={15} /> Mark Delivered
            </motion.button>
          )}
          {!["delivered", "cancelled"].includes(order.status) && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => { if (confirm("Cancel this order?")) updateMutation.mutate({ status: "cancelled" }); }}
              className="flex items-center gap-2 px-5 py-2.5 bg-red-50 text-red-600 border border-red-200 rounded-xl text-sm font-medium hover:bg-red-100"
            >
              <XCircle size={15} /> Cancel Order
            </motion.button>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
