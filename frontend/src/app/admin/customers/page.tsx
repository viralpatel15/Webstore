"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, User, Clock, Plus, X, MapPin, Phone, Mail,
  Building2, FileText, Pencil, Check, ChevronRight,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import { CreateCustomerModal } from "@/components/admin/quotations/CreateCustomerModal";
import api from "@/lib/api";
import { formatDate, formatCurrency } from "@/lib/utils";
import toast from "react-hot-toast";

const INDIA_STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat",
  "Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh",
  "Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan",
  "Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal",
  "Andaman & Nicobar","Chandigarh","Dadra & Nagar Haveli","Daman & Diu","Delhi",
  "Lakshadweep","Puducherry",
];

interface Customer {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  is_active: boolean;
  created_at: string;
  city: string | null;
  state: string | null;
  pincode: string | null;
  address: string | null;
  address_line2: string | null;
  gst_number: string | null;
}

const ROLE_COLORS: Record<string, string> = {
  admin:    "bg-purple-100 text-purple-700",
  sales:    "bg-blue-100 text-blue-700",
  engineer: "bg-orange-100 text-orange-700",
  customer: "bg-green-100 text-green-700",
};

// ── Customer Detail Drawer ──────────────────────────────────────────────────

function CustomerDrawer({ customer, onClose, onUpdated }: {
  customer: Customer;
  onClose: () => void;
  onUpdated: (c: Customer) => void;
}) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    full_name:     customer.full_name,
    phone:         customer.phone         ?? "",
    address:       customer.address       ?? "",
    address_line2: customer.address_line2 ?? "",
    city:          customer.city          ?? "",
    state:         customer.state         ?? "",
    pincode:       customer.pincode       ?? "",
    gst_number:    customer.gst_number    ?? "",
  });

  const set = (k: keyof typeof form, v: string) => setForm(f => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () =>
      api.patch(`/admin/users/${customer.id}`, {
        full_name:     form.full_name     || null,
        phone:         form.phone         || null,
        address:       form.address       || null,
        address_line2: form.address_line2 || null,
        city:          form.city          || null,
        state:         form.state         || null,
        pincode:       form.pincode       || null,
        gst_number:    form.gst_number    || null,
      }).then(r => r.data),
    onSuccess: (updated: any) => {
      qc.invalidateQueries({ queryKey: ["admin-customers"] });
      qc.invalidateQueries({ queryKey: ["customer-picker-list"] });
      toast.success("Customer updated");
      setEditing(false);
      onUpdated({ ...customer, ...updated });
    },
    onError: () => toast.error("Failed to update"),
  });

  // Quotations for this customer
  const { data: quotations = [] } = useQuery({
    queryKey: ["customer-quotations", customer.id],
    queryFn: () => api.get("/quotations", { params: { customer_id: customer.id, size: 10 } }).then(r => r.data?.items ?? []),
  });

  const inputCls = "w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary-400";

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="flex-1 bg-black/40" onClick={onClose} />

      {/* Panel */}
      <motion.div
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 300 }}
        className="w-full max-w-lg bg-white h-full flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center font-bold text-primary-700 text-lg">
              {customer.full_name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-semibold text-gray-800">{editing ? form.full_name || "—" : customer.full_name}</h2>
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full capitalize ${ROLE_COLORS[customer.role] ?? "bg-gray-100 text-gray-600"}`}>
                {customer.role}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!editing && (
              <button onClick={() => setEditing(true)}
                className="flex items-center gap-1.5 text-xs text-primary-600 hover:text-primary-800 font-medium border border-primary-200 hover:border-primary-400 px-3 py-1.5 rounded-lg transition-colors">
                <Pencil size={12} /> Edit
              </button>
            )}
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1"><X size={18} /></button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

          {/* Contact info */}
          <section>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Contact</p>
            {editing ? (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Full Name</label>
                  <input value={form.full_name} onChange={e => set("full_name", e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Phone No</label>
                  <input type="tel" value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="+91 98765 43210" className={inputCls} />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Mail size={13} className="text-gray-400 shrink-0" /> {customer.email}
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Phone size={13} className="text-gray-400 shrink-0" /> {customer.phone || <span className="text-gray-400 italic">No phone</span>}
                </div>
              </div>
            )}
          </section>

          {/* Billing address */}
          <section>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Billing Address</p>
            {editing ? (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Address Line 1</label>
                  <input value={form.address} onChange={e => set("address", e.target.value)} placeholder="Flat / Building / Street" className={inputCls} />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">Address Line 2</label>
                  <input value={form.address_line2} onChange={e => set("address_line2", e.target.value)} placeholder="Area / Landmark (optional)" className={inputCls} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-xs font-medium text-gray-600 block mb-1">City</label>
                    <input value={form.city} onChange={e => set("city", e.target.value)} placeholder="Ahmedabad" className={inputCls} />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-600 block mb-1">State</label>
                    <select value={form.state} onChange={e => set("state", e.target.value)}
                      className="w-full text-sm border border-gray-200 rounded-xl px-2 py-2 focus:outline-none focus:ring-1 focus:ring-primary-400 bg-white">
                      <option value="">—</option>
                      {INDIA_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-gray-600 block mb-1">Pincode</label>
                    <input value={form.pincode} onChange={e => set("pincode", e.target.value)} placeholder="380001" className={inputCls} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2 text-sm text-gray-700">
                <MapPin size={13} className="text-gray-400 shrink-0 mt-0.5" />
                {[customer.address, customer.address_line2, customer.city, customer.state, customer.pincode].filter(Boolean).length > 0
                  ? <span>{[customer.address, customer.address_line2, customer.city, customer.state, customer.pincode].filter(Boolean).join(", ")}</span>
                  : <span className="text-gray-400 italic">No address on file</span>
                }
              </div>
            )}
          </section>

          {/* GST */}
          <section>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">GST Details</p>
            {editing ? (
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">GST Number</label>
                <input
                  value={form.gst_number}
                  onChange={e => set("gst_number", e.target.value.toUpperCase())}
                  placeholder="22AAAAA0000A1Z5"
                  maxLength={15}
                  className={`${inputCls} font-mono tracking-wider uppercase`}
                />
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm">
                <Building2 size={13} className="text-gray-400 shrink-0" />
                {customer.gst_number
                  ? <span className="font-mono font-medium text-gray-800">{customer.gst_number}</span>
                  : <span className="text-gray-400 italic">No GST number</span>}
              </div>
            )}
          </section>

          {/* Edit action buttons */}
          {editing && (
            <div className="flex gap-2">
              <button type="button" onClick={() => save.mutate()} disabled={save.isPending}
                className="flex items-center gap-1.5 text-sm bg-primary-600 hover:bg-primary-700 text-white font-semibold px-4 py-2 rounded-xl disabled:opacity-50 transition-colors">
                <Check size={13} /> {save.isPending ? "Saving…" : "Save Changes"}
              </button>
              <button type="button" onClick={() => { setEditing(false); setForm({ full_name: customer.full_name, phone: customer.phone ?? "", address: customer.address ?? "", address_line2: customer.address_line2 ?? "", city: customer.city ?? "", state: customer.state ?? "", pincode: customer.pincode ?? "", gst_number: customer.gst_number ?? "" }); }}
                className="text-sm text-gray-500 hover:text-gray-700 px-4 py-2 rounded-xl border border-gray-200 transition-colors">
                Cancel
              </button>
            </div>
          )}

          {/* Quotation history */}
          <section>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-3">Recent Quotations</p>
            {quotations.length === 0 ? (
              <p className="text-xs text-gray-400 italic">No quotations yet</p>
            ) : (
              <div className="space-y-2">
                {quotations.map((q: any) => (
                  <a key={q.id} href={`/admin/quotations/${q.id}`}
                    className="flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:border-primary-200 hover:bg-primary-50/30 transition-colors group">
                    <div>
                      <p className="text-xs font-semibold text-gray-800">{q.reference}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">{formatDate(q.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-gray-700">{formatCurrency(q.grand_total)}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium capitalize ${
                        q.status === "accepted" || q.status === "converted" ? "bg-green-100 text-green-700" :
                        q.status === "rejected" || q.status === "expired" ? "bg-red-100 text-red-600" :
                        "bg-gray-100 text-gray-600"
                      }`}>{q.status}</span>
                      <ChevronRight size={12} className="text-gray-400 group-hover:text-primary-600" />
                    </div>
                  </a>
                ))}
              </div>
            )}
          </section>

          {/* Meta */}
          <section className="border-t border-gray-100 pt-4">
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <Clock size={11} /> Joined {formatDate(customer.created_at)}
            </div>
          </section>
        </div>
      </motion.div>
    </div>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────

export default function AdminCustomersPage() {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<Customer | null>(null);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-customers", search, roleFilter, page],
    queryFn: () =>
      api.get("/admin/users", {
        params: {
          role: roleFilter !== "all" ? roleFilter : undefined,
          size: 20,
        },
      }).then(r => {
        const items: Customer[] = r.data?.items ?? r.data ?? [];
        const q = search.trim().toLowerCase();
        const filtered = q ? items.filter(c =>
          c.full_name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          (c.phone ?? "").includes(q)
        ) : items;
        return filtered;
      }),
  });

  const customers: Customer[] = data ?? [];

  return (
    <AdminLayout><PermissionGuard module="Customers">
      <div className="p-4 sm:p-6 max-w-7xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
            <p className="text-gray-500 text-sm mt-0.5">{customers.length} users</p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors"
          >
            <Plus size={15} /> New Customer
          </button>
        </div>

        {/* Filters */}
        <div className="flex gap-3 mb-6 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search name, email or phone…"
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>
          <select
            value={roleFilter}
            onChange={e => { setRoleFilter(e.target.value); setPage(1); }}
            className="text-sm border border-gray-200 rounded-xl px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-primary-400"
          >
            <option value="all">All roles</option>
            <option value="customer">Customer</option>
            <option value="sales">Sales</option>
            <option value="admin">Admin</option>
            <option value="engineer">Engineer</option>
          </select>
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Customer</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Contact</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Address</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">GST</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Role</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {isLoading
                  ? [...Array(8)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        {[...Array(6)].map((_, j) => (
                          <td key={j} className="px-5 py-4"><div className="h-4 bg-gray-200 rounded" /></td>
                        ))}
                      </tr>
                    ))
                  : customers.length === 0
                  ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-16 text-center text-gray-400">
                        <User size={32} className="mx-auto mb-2 opacity-30" />
                        <p className="text-sm">No customers found</p>
                        <button onClick={() => setShowCreate(true)} className="mt-3 text-xs text-primary-600 hover:underline">
                          + Create first customer
                        </button>
                      </td>
                    </tr>
                  )
                  : customers.map((c) => (
                      <motion.tr
                        key={c.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        onClick={() => setSelected(c)}
                        className="hover:bg-primary-50/30 transition-colors cursor-pointer group"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 bg-primary-100 rounded-xl flex items-center justify-center font-bold text-primary-700 shrink-0">
                              {c.full_name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-800 group-hover:text-primary-700 transition-colors">{c.full_name}</p>
                              <p className="text-xs text-gray-400">{c.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1.5 text-gray-700">
                            <Phone size={11} className="text-gray-400" />
                            {c.phone || <span className="text-gray-400">—</span>}
                          </div>
                        </td>
                        <td className="px-5 py-4 text-gray-500 text-xs max-w-[180px]">
                          {[c.city, c.state].filter(Boolean).join(", ") || <span className="text-gray-300">—</span>}
                          {c.pincode && <span className="ml-1 text-gray-400">- {c.pincode}</span>}
                        </td>
                        <td className="px-5 py-4">
                          {c.gst_number
                            ? <span className="font-mono text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded">{c.gst_number}</span>
                            : <span className="text-gray-300 text-xs">—</span>}
                        </td>
                        <td className="px-5 py-4">
                          <span className={`text-xs font-medium px-2 py-1 rounded-full capitalize ${ROLE_COLORS[c.role] ?? "bg-gray-100 text-gray-600"}`}>
                            {c.role}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-gray-400 text-xs">
                          <div className="flex items-center gap-1"><Clock size={10} /> {formatDate(c.created_at)}</div>
                        </td>
                      </motion.tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create modal */}
      {showCreate && (
        <CreateCustomerModal
          onClose={() => setShowCreate(false)}
          onCreated={(c) => {
            setShowCreate(false);
            qc.invalidateQueries({ queryKey: ["admin-customers"] });
            setSelected(c as unknown as Customer);
          }}
        />
      )}

      {/* Detail drawer */}
      <AnimatePresence>
        {selected && (
          <CustomerDrawer
            key={selected.id}
            customer={selected}
            onClose={() => setSelected(null)}
            onUpdated={(updated) => setSelected(updated)}
          />
        )}
      </AnimatePresence>
    </PermissionGuard></AdminLayout>
  );
}
