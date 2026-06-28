"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone, Users, Mail, MessageCircle, MapPin, Plus, Check,
  Clock, Trash2, ChevronDown, ChevronUp, X,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import { formatDate } from "@/lib/utils";

type FollowUpType = "call" | "meeting" | "email" | "whatsapp" | "site_visit";
type FollowUpStatus = "pending" | "completed" | "cancelled";

interface FollowUp {
  id: number;
  quotation_id: number;
  type: FollowUpType;
  status: FollowUpStatus;
  scheduled_at: string;
  completed_at: string | null;
  assigned_to: number | null;
  notes: string | null;
  outcome: string | null;
  next_followup_date: string | null;
  created_at: string;
}

const TYPE_CONFIG: Record<FollowUpType, { icon: typeof Phone; label: string; color: string }> = {
  call:       { icon: Phone,          label: "Call",        color: "bg-blue-100 text-blue-600" },
  meeting:    { icon: Users,          label: "Meeting",     color: "bg-purple-100 text-purple-600" },
  email:      { icon: Mail,           label: "Email",       color: "bg-indigo-100 text-indigo-600" },
  whatsapp:   { icon: MessageCircle,  label: "WhatsApp",    color: "bg-green-100 text-green-600" },
  site_visit: { icon: MapPin,         label: "Site Visit",  color: "bg-amber-100 text-amber-600" },
};

const STATUS_COLORS: Record<FollowUpStatus, string> = {
  pending:   "bg-amber-100 text-amber-700",
  completed: "bg-green-100 text-green-700",
  cancelled: "bg-gray-100 text-gray-500",
};

function toLocalDatetimeInput(iso: string): string {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

interface Props { quotationId: number; }

export function FollowUpPanel({ quotationId }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [completeId, setCompleteId] = useState<number | null>(null);
  const [outcome, setOutcome] = useState("");

  const [form, setForm] = useState({
    type: "call" as FollowUpType,
    scheduled_at: "",
    notes: "",
  });

  const { data: followups = [] } = useQuery<FollowUp[]>({
    queryKey: ["followups", quotationId],
    queryFn: () => api.get("/follow-ups", { params: { quotation_id: quotationId, size: 50 } }).then((r) => r.data.items),
    enabled: open,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["followups", quotationId] });

  const create = useMutation({
    mutationFn: () => api.post("/follow-ups", {
      quotation_id: quotationId,
      type: form.type,
      scheduled_at: new Date(form.scheduled_at).toISOString(),
      notes: form.notes || undefined,
    }).then((r) => r.data),
    onSuccess: () => { invalidate(); setShowForm(false); setForm({ type: "call", scheduled_at: "", notes: "" }); toast.success("Follow-up scheduled"); },
    onError: () => toast.error("Failed to create follow-up"),
  });

  const complete = useMutation({
    mutationFn: (id: number) => api.patch(`/follow-ups/${id}`, { status: "completed", outcome }).then((r) => r.data),
    onSuccess: () => { invalidate(); setCompleteId(null); setOutcome(""); toast.success("Marked as completed"); },
    onError: () => toast.error("Failed to update"),
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/follow-ups/${id}`),
    onSuccess: () => { invalidate(); toast.success("Deleted"); },
    onError: () => toast.error("Failed to delete"),
  });

  const pending = followups.filter((f) => f.status === "pending");
  const done    = followups.filter((f) => f.status !== "pending");

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Phone size={15} />
          Follow-ups
          {pending.length > 0 && (
            <span className="ml-1 bg-amber-100 text-amber-700 text-xs font-bold px-2 py-0.5 rounded-full">
              {pending.length}
            </span>
          )}
        </span>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-gray-100"
          >
            <div className="px-5 py-4 space-y-3">
              {/* Add button */}
              <button
                onClick={() => setShowForm((v) => !v)}
                className="flex items-center gap-2 text-xs text-primary-600 hover:text-primary-800 font-medium"
              >
                <Plus size={13} /> Schedule Follow-up
              </button>

              {/* Create form */}
              <AnimatePresence>
                {showForm && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="bg-gray-50 rounded-xl p-4 space-y-3 border border-gray-200"
                  >
                    <div className="flex gap-2 flex-wrap">
                      {(Object.keys(TYPE_CONFIG) as FollowUpType[]).map((t) => {
                        const { icon: Icon, label, color } = TYPE_CONFIG[t];
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, type: t }))}
                            className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg font-medium border transition-colors ${
                              form.type === t ? `${color} border-current` : "border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
                            }`}
                          >
                            <Icon size={11} /> {label}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      type="datetime-local"
                      value={form.scheduled_at}
                      onChange={(e) => setForm((f) => ({ ...f, scheduled_at: e.target.value }))}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                    />
                    <textarea
                      value={form.notes}
                      onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                      placeholder="Notes (optional)…"
                      rows={2}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-400"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => create.mutate()}
                        disabled={!form.scheduled_at || create.isPending}
                        className="flex-1 bg-primary-600 hover:bg-primary-700 text-white text-xs font-medium py-2 rounded-xl disabled:opacity-50 transition-colors"
                      >
                        {create.isPending ? "Saving…" : "Save"}
                      </button>
                      <button onClick={() => setShowForm(false)} className="px-3 border border-gray-200 rounded-xl text-xs text-gray-600 hover:bg-gray-100">
                        <X size={13} />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Pending list */}
              {pending.length === 0 && done.length === 0 && (
                <p className="text-xs text-gray-400 py-1">No follow-ups yet</p>
              )}

              {pending.map((fu) => {
                const { icon: Icon, label, color } = TYPE_CONFIG[fu.type];
                const isPast = new Date(fu.scheduled_at) < new Date();
                return (
                  <div key={fu.id} className={`flex items-start gap-3 p-3 rounded-xl border ${isPast ? "border-red-200 bg-red-50" : "border-gray-200 bg-white"} group`}>
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${color}`}>
                      <Icon size={13} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-semibold text-gray-700">{label}</p>
                        {isPast && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-medium">Overdue</span>}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                        <Clock size={10} /> {new Date(fu.scheduled_at).toLocaleString("en-IN")}
                      </p>
                      {fu.notes && <p className="text-xs text-gray-400 mt-1 truncate">{fu.notes}</p>}
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={() => { setCompleteId(fu.id); setOutcome(""); }}
                        className="p-1.5 rounded-lg bg-green-50 text-green-600 hover:bg-green-100 transition-colors"
                        title="Mark complete"
                      >
                        <Check size={12} />
                      </button>
                      <button
                        onClick={() => { if (confirm("Delete this follow-up?")) remove.mutate(fu.id); }}
                        className="p-1.5 rounded-lg bg-gray-50 text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                        title="Delete"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Completed (collapsed) */}
              {done.length > 0 && (
                <details className="text-xs">
                  <summary className="cursor-pointer text-gray-400 hover:text-gray-600 select-none py-1">
                    {done.length} completed / cancelled
                  </summary>
                  <div className="mt-2 space-y-2">
                    {done.map((fu) => {
                      const { icon: Icon, label, color } = TYPE_CONFIG[fu.type];
                      return (
                        <div key={fu.id} className="flex items-start gap-2 opacity-60">
                          <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${color}`}>
                            <Icon size={11} />
                          </div>
                          <div>
                            <p className="font-medium text-gray-600">{label}</p>
                            <p className="text-gray-400">{new Date(fu.scheduled_at).toLocaleDateString("en-IN")}</p>
                            {fu.outcome && <p className="text-gray-500 italic">"{fu.outcome}"</p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </details>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Complete modal */}
      <AnimatePresence>
        {completeId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-5 space-y-4">
              <h3 className="font-semibold text-gray-900">Mark Follow-up Complete</h3>
              <textarea value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Outcome / notes (optional)…" rows={3}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-green-400" />
              <div className="flex gap-3">
                <button onClick={() => complete.mutate(completeId!)} disabled={complete.isPending}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50 transition-colors">
                  {complete.isPending ? "Saving…" : "Mark Complete"}
                </button>
                <button onClick={() => setCompleteId(null)} className="px-4 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
