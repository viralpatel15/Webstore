"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Clock, ChevronDown, FileText, Plus, X } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { formatDate } from "@/lib/utils";
import toast from "react-hot-toast";

interface Inquiry {
  id: number;
  inquiry_number: string;
  customer_id?: number;
  name: string;
  email?: string;
  phone?: string;
  message?: string;
  source: string;
  status: string;
  notes?: string;
  created_at: string;
}

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  contacted: "bg-indigo-100 text-indigo-700",
  quotation_sent: "bg-amber-100 text-amber-700",
  negotiation: "bg-orange-100 text-orange-700",
  won: "bg-green-100 text-green-700",
  lost: "bg-red-100 text-red-700",
};

const STATUS_OPTIONS = ["new", "contacted", "quotation_sent", "negotiation", "won", "lost"];
const SOURCE_OPTIONS = ["website", "whatsapp", "phone", "walk_in"];
const SOURCE_ICONS: Record<string, string> = { website: "🌐", whatsapp: "💬", phone: "📞", walk_in: "🚶" };

function NewInquiryDrawer({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    source: "phone",
    message: "",
    notes: "",
  });

  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const create = useMutation({
    mutationFn: () => api.post("/inquiries", {
      name: form.name,
      phone: form.phone || undefined,
      email: form.email || undefined,
      source: form.source,
      message: form.message || undefined,
    }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-inquiries"] });
      toast.success("Inquiry created");
      onClose();
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to create"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error("Name is required"); return; }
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
        className="fixed right-0 inset-y-0 w-full max-w-md bg-white z-50 shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-heading font-semibold text-gray-900 text-lg">New Inquiry</h2>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500"><X size={18} /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Name */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Customer Name <span className="text-red-400">*</span></label>
            <input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Rajesh Sharma"
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>

          {/* Phone + Email */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="+91 XXXXX XXXXX"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder="optional"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
              />
            </div>
          </div>

          {/* Source */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Source</label>
            <div className="grid grid-cols-2 gap-2">
              {SOURCE_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => set("source", s)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                    form.source === s
                      ? "border-primary-400 bg-primary-50 text-primary-700"
                      : "border-gray-200 text-gray-600 hover:border-gray-300"
                  }`}
                >
                  <span>{SOURCE_ICONS[s]}</span>
                  <span className="capitalize">{s.replace("_", " ")}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Message */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Message / Requirement</label>
            <textarea
              value={form.message}
              onChange={(e) => set("message", e.target.value)}
              placeholder="What products or services is the customer interested in?"
              rows={4}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>
        </form>

        <div className="px-6 py-4 border-t border-gray-100 flex gap-3">
          <button
            onClick={handleSubmit}
            disabled={create.isPending}
            className="flex-1 bg-primary-600 text-white rounded-xl py-2.5 text-sm font-medium hover:bg-primary-700 disabled:opacity-50 transition-colors"
          >
            {create.isPending ? "Saving…" : "Create Inquiry"}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">
            Cancel
          </button>
        </div>
      </motion.div>
    </>
  );
}

export default function AdminInquiriesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [showNew, setShowNew] = useState(false);
  const qc = useQueryClient();
  const router = useRouter();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-inquiries", search, statusFilter, page],
    queryFn: () => api.get("/inquiries", { params: { search: search || undefined, status: statusFilter || undefined, page, size: 20 } }).then((r) => r.data),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => api.patch(`/inquiries/${id}`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-inquiries"] }); toast.success("Status updated"); },
    onError: () => toast.error("Failed to update"),
  });

  return (
    <AdminLayout><PermissionGuard module="Inquiries">
      <div className="p-4 sm:p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-heading font-bold text-gray-900">Inquiries</h1>
            <p className="text-gray-500 text-sm">{data?.total ?? 0} total inquiries</p>
          </div>
          <button
            onClick={() => setShowNew(true)}
            className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            <Plus size={16} /> New Inquiry
          </button>
        </div>

        <div className="flex gap-4 mb-6 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search by name or number..." className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
          </div>
          <div className="relative">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="appearance-none bg-white border border-gray-200 rounded-xl px-4 py-2.5 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400">
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Inquiry</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Contact</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Message</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Source</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Date</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Status</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {isLoading
                  ? [...Array(6)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        {[...Array(7)].map((_, j) => <td key={j} className="px-5 py-4"><div className="h-4 bg-gray-200 rounded" /></td>)}
                      </tr>
                    ))
                  : data?.items?.map((inq: Inquiry) => (
                      <motion.tr key={inq.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-gray-800">{inq.inquiry_number}</p>
                          <p className="text-xs text-gray-400 flex items-center gap-1"><Clock size={10} /> {formatDate(inq.created_at)}</p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-medium text-gray-700">{inq.name}</p>
                          <p className="text-xs text-gray-400">{inq.phone || inq.email || "—"}</p>
                        </td>
                        <td className="px-5 py-4 max-w-xs">
                          <p className="text-gray-600 line-clamp-2 text-xs">{inq.message || "—"}</p>
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-lg">{SOURCE_ICONS[inq.source] || "📋"}</span>
                          <span className="text-xs text-gray-500 ml-1 capitalize">{inq.source.replace("_", " ")}</span>
                        </td>
                        <td className="px-5 py-4 text-xs text-gray-500">{formatDate(inq.created_at)}</td>
                        <td className="px-5 py-4">
                          <select
                            value={inq.status}
                            onChange={(e) => updateStatus.mutate({ id: inq.id, status: e.target.value })}
                            className={`text-xs border rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-400 ${STATUS_COLORS[inq.status] || "border-gray-200"}`}
                          >
                            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                          </select>
                        </td>
                        <td className="px-5 py-4">
                          <button
                            onClick={() => {
                              const params = new URLSearchParams();
                              if (inq.name) params.set("customer_name", inq.name);
                              if (inq.customer_id) params.set("customer_id", String(inq.customer_id));
                              params.set("inquiry_id", String(inq.id));
                              params.set("inquiry_number", inq.inquiry_number);
                              router.push(`/admin/quotations/new?${params.toString()}`);
                            }}
                            title="Convert to Quotation"
                            className="inline-flex items-center gap-1.5 text-xs bg-primary-50 text-primary-700 border border-primary-200 rounded-lg px-3 py-1.5 hover:bg-primary-100 transition-colors font-medium"
                          >
                            <FileText size={13} /> Quote
                          </button>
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
        {showNew && <NewInquiryDrawer onClose={() => setShowNew(false)} />}
      </AnimatePresence>
    </PermissionGuard></AdminLayout>
  );
}
