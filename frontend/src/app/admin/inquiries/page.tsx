"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Clock, ChevronDown, FileText, Plus, X, Eye,
  Phone, Mail, MapPin, MessageSquare, Calendar, Trash2, Edit2, Check,
} from "lucide-react";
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
  product_ids?: number[];
  source: string;
  status: string;
  notes?: string;
  follow_up_date?: string;
  assigned_to?: number;
  created_at: string;
  updated_at: string;
}

interface FollowUp {
  id: number;
  type: string;
  status: string;
  scheduled_at: string;
  completed_at?: string;
  notes?: string;
  outcome?: string;
  next_followup_date?: string;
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

const FOLLOWUP_TYPE_COLORS: Record<string, string> = {
  call: "bg-blue-50 text-blue-700",
  meeting: "bg-purple-50 text-purple-700",
  email: "bg-green-50 text-green-700",
  whatsapp: "bg-emerald-50 text-emerald-700",
  site_visit: "bg-amber-50 text-amber-700",
};

const FOLLOWUP_TYPE_ICONS: Record<string, string> = {
  call: "📞",
  meeting: "🤝",
  email: "📧",
  whatsapp: "💬",
  site_visit: "🏠",
};

const STATUS_OPTIONS = ["new", "contacted", "quotation_sent", "negotiation", "won", "lost"];
const SOURCE_OPTIONS = ["website", "whatsapp", "phone", "walk_in"];
const SOURCE_ICONS: Record<string, string> = { website: "🌐", whatsapp: "💬", phone: "📞", walk_in: "🚶" };
const FOLLOWUP_TYPES = ["call", "meeting", "email", "whatsapp", "site_visit"];

// ─── New Inquiry Drawer ───────────────────────────────────────────────────────

function NewInquiryDrawer({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: "", phone: "", email: "", source: "phone", message: "" });
  const set = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const create = useMutation({
    mutationFn: () => api.post("/inquiries", {
      name: form.name,
      phone: form.phone || undefined,
      email: form.email || undefined,
      source: form.source,
      message: form.message || undefined,
    }).then((r) => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-inquiries"] }); toast.success("Inquiry created"); onClose(); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to create"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error("Name is required"); return; }
    create.mutate();
  };

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 bg-black/40 z-40" />
      <motion.div
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "tween", duration: 0.3 }}
        className="fixed right-0 inset-y-0 w-full max-w-md bg-white z-50 shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="font-heading font-semibold text-gray-900 text-lg">New Inquiry</h2>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Customer Name <span className="text-red-400">*</span></label>
            <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Rajesh Sharma" className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Phone</label>
              <input value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 XXXXX XXXXX" className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">Email</label>
              <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="optional" className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Source</label>
            <div className="grid grid-cols-2 gap-2">
              {SOURCE_OPTIONS.map((s) => (
                <button key={s} type="button" onClick={() => set("source", s)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors ${form.source === s ? "border-primary-400 bg-primary-50 text-primary-700" : "border-gray-200 text-gray-600 hover:border-gray-300"}`}>
                  <span>{SOURCE_ICONS[s]}</span><span className="capitalize">{s.replace("_", " ")}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">Message / Requirement</label>
            <textarea value={form.message} onChange={(e) => set("message", e.target.value)} placeholder="What products or services is the customer interested in?" rows={4} className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-400" />
          </div>
        </form>
        <div className="px-6 py-4 border-t border-gray-100 flex gap-3">
          <button onClick={handleSubmit} disabled={create.isPending} className="flex-1 bg-primary-600 text-white rounded-xl py-2.5 text-sm font-medium hover:bg-primary-700 disabled:opacity-50 transition-colors">
            {create.isPending ? "Saving…" : "Create Inquiry"}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
        </div>
      </motion.div>
    </>
  );
}

// ─── Quote Button — auto-creates customer if not yet linked ───────────────────

function QuoteButton({ inq }: { inq: Inquiry }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [loading, setLoading] = useState(false);

  const navigate = (customerId: number) => {
    const params = new URLSearchParams();
    params.set("customer_id", String(customerId));
    params.set("customer_name", inq.name);
    if (inq.phone) params.set("phone", inq.phone);
    if (inq.email) params.set("email", inq.email);
    if (inq.message) params.set("message", inq.message);
    if (inq.product_ids?.length) params.set("product_ids", JSON.stringify(inq.product_ids));
    params.set("inquiry_id", String(inq.id));
    params.set("inquiry_number", inq.inquiry_number);
    router.push(`/admin/quotations/new?${params.toString()}`);
  };

  const handleClick = async () => {
    // Already linked to a customer — go directly
    if (inq.customer_id) {
      navigate(inq.customer_id);
      return;
    }

    // No customer yet — create one from inquiry contact details
    setLoading(true);
    try {
      // Need a valid email; generate a placeholder if missing
      const email = inq.email || `${inq.name.toLowerCase().replace(/\s+/g, ".")}.${inq.id}@inquiry.local`;
      const res = await api.post("/admin/users", {
        full_name: inq.name,
        email,
        phone: inq.phone || undefined,
      });
      const newCustomer = res.data;

      // Link the new customer back to this inquiry so future clicks skip creation
      await api.patch(`/inquiries/${inq.id}`, { customer_id: newCustomer.id });
      qc.invalidateQueries({ queryKey: ["inquiries"] });

      toast.success(`Customer "${inq.name}" created and linked`);
      navigate(newCustomer.id);
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      // If email already exists, try to find the existing customer by email and use them
      if (typeof detail === "string" && detail.includes("already registered") && inq.email) {
        try {
          const listRes = await api.get("/admin/users", { params: { role: "customer", size: 500 } });
          const customers: any[] = listRes.data?.items ?? listRes.data ?? [];
          const existing = customers.find((c: any) => c.email === inq.email);
          if (existing) {
            await api.patch(`/inquiries/${inq.id}`, { customer_id: existing.id });
            qc.invalidateQueries({ queryKey: ["inquiries"] });
            toast.success(`Linked to existing customer "${existing.full_name}"`);
            navigate(existing.id);
            return;
          }
        } catch {
          // fall through to error
        }
      }
      toast.error(typeof detail === "string" ? detail : "Failed to create customer");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      title="Convert to Quotation"
      className="inline-flex items-center gap-1 text-xs bg-primary-50 text-primary-700 border border-primary-200 rounded-lg px-2.5 py-1.5 hover:bg-primary-100 transition-colors font-medium disabled:opacity-60"
    >
      {loading ? (
        <span className="w-3 h-3 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" />
      ) : (
        <FileText size={13} />
      )}
      {loading ? "Creating…" : "Quote"}
    </button>
  );
}

// ─── Inquiry Detail Drawer ────────────────────────────────────────────────────

function InquiryDetailDrawer({ inquiry, onClose }: { inquiry: Inquiry; onClose: () => void }) {
  const qc = useQueryClient();
  const [editingFu, setEditingFu] = useState<FollowUp | null>(null);
  const [fuForm, setFuForm] = useState({ type: "call", scheduled_at: "", notes: "" });
  const [showAddFu, setShowAddFu] = useState(false);

  const { data: followups, isLoading: fuLoading } = useQuery<FollowUp[]>({
    queryKey: ["followups", inquiry.id],
    queryFn: () => api.get("/follow-ups", { params: { linked_type: "inquiry", linked_id: inquiry.id, size: 100 } }).then((r) => r.data?.items ?? r.data),
  });

  const addFu = useMutation({
    mutationFn: () => api.post("/follow-ups", {
      linked_type: "inquiry",
      linked_id: inquiry.id,
      type: fuForm.type,
      scheduled_at: fuForm.scheduled_at || undefined,
      notes: fuForm.notes || undefined,
    }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["followups", inquiry.id] });
      toast.success("Follow-up added");
      setFuForm({ type: "call", scheduled_at: "", notes: "" });
      setShowAddFu(false);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed"),
  });

  const updateFu = useMutation({
    mutationFn: ({ id, data }: { id: number; data: object }) => api.patch(`/follow-ups/${id}`, data).then((r) => r.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["followups", inquiry.id] }); toast.success("Updated"); setEditingFu(null); },
    onError: () => toast.error("Failed to update"),
  });

  const deleteFu = useMutation({
    mutationFn: (id: number) => api.delete(`/follow-ups/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["followups", inquiry.id] }); toast.success("Deleted"); },
    onError: () => toast.error("Failed to delete"),
  });

  const startEdit = (fu: FollowUp) => {
    setEditingFu(fu);
    setFuForm({
      type: fu.type,
      scheduled_at: fu.scheduled_at ? fu.scheduled_at.slice(0, 16) : "",
      notes: fu.notes || "",
    });
    setShowAddFu(false);
  };

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 bg-black/40 z-40" />
      <motion.div
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "tween", duration: 0.3 }}
        className="fixed right-0 inset-y-0 w-full max-w-lg bg-white z-50 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="font-heading font-semibold text-gray-900 text-lg">{inquiry.inquiry_number}</h2>
            <p className="text-xs text-gray-400">{formatDate(inquiry.created_at)}</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Inquiry Info */}
          <div className="p-6 space-y-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${STATUS_COLORS[inquiry.status] || "bg-gray-100 text-gray-600"}`}>
                {inquiry.status.replace("_", " ")}
              </span>
              <span className="text-xs text-gray-400 capitalize">{SOURCE_ICONS[inquiry.source]} {inquiry.source.replace("_", " ")}</span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-start gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center shrink-0 mt-0.5">
                  <MessageSquare size={13} className="text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-400">Name</p>
                  <p className="font-medium text-gray-800">{inquiry.name}</p>
                </div>
              </div>

              {inquiry.phone && (
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-lg bg-green-50 flex items-center justify-center shrink-0 mt-0.5">
                    <Phone size={13} className="text-green-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Phone</p>
                    <p className="font-medium text-gray-800">{inquiry.phone}</p>
                  </div>
                </div>
              )}

              {inquiry.email && (
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-lg bg-purple-50 flex items-center justify-center shrink-0 mt-0.5">
                    <Mail size={13} className="text-purple-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Email</p>
                    <p className="font-medium text-gray-800">{inquiry.email}</p>
                  </div>
                </div>
              )}

              {inquiry.follow_up_date && (
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-50 flex items-center justify-center shrink-0 mt-0.5">
                    <Calendar size={13} className="text-amber-600" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-400">Follow-up Date</p>
                    <p className="font-medium text-gray-800">{formatDate(inquiry.follow_up_date)}</p>
                  </div>
                </div>
              )}
            </div>

            {inquiry.message && (
              <div className="bg-gray-50 rounded-xl p-3">
                <p className="text-xs text-gray-400 mb-1">Message</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{inquiry.message}</p>
              </div>
            )}

            {inquiry.notes && (
              <div className="bg-amber-50 rounded-xl p-3">
                <p className="text-xs text-amber-600 mb-1">Notes</p>
                <p className="text-sm text-amber-800 whitespace-pre-wrap">{inquiry.notes}</p>
              </div>
            )}
          </div>

          {/* Follow-ups */}
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-800 text-sm">Follow-ups</h3>
              <button
                onClick={() => { setShowAddFu(true); setEditingFu(null); setFuForm({ type: "call", scheduled_at: "", notes: "" }); }}
                className="flex items-center gap-1 text-xs bg-primary-50 text-primary-700 border border-primary-200 px-3 py-1.5 rounded-lg hover:bg-primary-100 transition-colors font-medium"
              >
                <Plus size={12} /> Schedule Call / Follow-up
              </button>
            </div>

            {/* Add / Edit form */}
            <AnimatePresence>
              {(showAddFu || editingFu) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden mb-4"
                >
                  <div className="bg-blue-50 rounded-xl p-4 space-y-3">
                    <p className="text-xs font-semibold text-blue-800">{editingFu ? "Edit Follow-up" : "New Follow-up"}</p>

                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Type</label>
                      <div className="flex flex-wrap gap-2">
                        {FOLLOWUP_TYPES.map((t) => (
                          <button key={t} type="button" onClick={() => setFuForm((f) => ({ ...f, type: t }))}
                            className={`text-xs px-2.5 py-1.5 rounded-lg border font-medium transition-colors ${fuForm.type === t ? "border-blue-400 bg-blue-100 text-blue-700" : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"}`}>
                            {FOLLOWUP_TYPE_ICONS[t]} {t.replace("_", " ")}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Scheduled At</label>
                      <input
                        type="datetime-local"
                        value={fuForm.scheduled_at}
                        onChange={(e) => setFuForm((f) => ({ ...f, scheduled_at: e.target.value }))}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
                      <textarea
                        value={fuForm.notes}
                        onChange={(e) => setFuForm((f) => ({ ...f, notes: e.target.value }))}
                        placeholder="What to discuss, follow-up goal..."
                        rows={2}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white"
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          if (editingFu) {
                            updateFu.mutate({ id: editingFu.id, data: { type: fuForm.type, scheduled_at: fuForm.scheduled_at || undefined, notes: fuForm.notes || undefined } });
                          } else {
                            addFu.mutate();
                          }
                        }}
                        disabled={addFu.isPending || updateFu.isPending}
                        className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-xs font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
                      >
                        {(addFu.isPending || updateFu.isPending) ? "Saving…" : editingFu ? "Update" : "Add Follow-up"}
                      </button>
                      <button
                        onClick={() => { setShowAddFu(false); setEditingFu(null); }}
                        className="px-3 py-2 border border-gray-200 bg-white rounded-lg text-xs text-gray-600 hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Follow-up list */}
            {fuLoading ? (
              <div className="space-y-2">
                {[1, 2].map((i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}
              </div>
            ) : !followups?.length ? (
              <div className="text-center py-8 text-gray-400 text-sm">No follow-ups yet. Schedule the first one!</div>
            ) : (
              <div className="space-y-3">
                {followups.map((fu) => (
                  <div key={fu.id} className="bg-gray-50 rounded-xl p-3.5 relative group">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${FOLLOWUP_TYPE_COLORS[fu.type] || "bg-gray-100 text-gray-600"}`}>
                            {FOLLOWUP_TYPE_ICONS[fu.type]} {fu.type.replace("_", " ")}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${fu.status === "completed" ? "bg-green-100 text-green-700" : fu.status === "cancelled" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700"}`}>
                            {fu.status}
                          </span>
                        </div>
                        {fu.scheduled_at && (
                          <p className="text-xs text-gray-500 flex items-center gap-1">
                            <Calendar size={10} /> {formatDate(fu.scheduled_at)}
                          </p>
                        )}
                        {fu.notes && <p className="text-sm text-gray-700 mt-1">{fu.notes}</p>}
                        {fu.outcome && (
                          <p className="text-xs text-green-700 bg-green-50 rounded-lg px-2 py-1 mt-1">{fu.outcome}</p>
                        )}
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        {fu.status === "pending" && (
                          <button
                            onClick={() => updateFu.mutate({ id: fu.id, data: { status: "completed" } })}
                            title="Mark completed"
                            className="w-7 h-7 rounded-lg bg-green-50 text-green-600 flex items-center justify-center hover:bg-green-100"
                          >
                            <Check size={12} />
                          </button>
                        )}
                        <button onClick={() => startEdit(fu)} className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100">
                          <Edit2 size={12} />
                        </button>
                        <button onClick={() => { if (confirm("Delete this follow-up?")) deleteFu.mutate(fu.id); }} className="w-7 h-7 rounded-lg bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AdminInquiriesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [showNew, setShowNew] = useState(false);
  const [viewInquiry, setViewInquiry] = useState<Inquiry | null>(null);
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
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Actions</th>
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
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setViewInquiry(inq)}
                              title="View details & follow-ups"
                              className="inline-flex items-center gap-1 text-xs bg-gray-50 text-gray-700 border border-gray-200 rounded-lg px-2.5 py-1.5 hover:bg-gray-100 transition-colors font-medium"
                            >
                              <Eye size={13} /> View
                            </button>
                            <QuoteButton inq={inq} />
                          </div>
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
      <AnimatePresence>
        {viewInquiry && <InquiryDetailDrawer inquiry={viewInquiry} onClose={() => setViewInquiry(null)} />}
      </AnimatePresence>
    </PermissionGuard></AdminLayout>
  );
}
