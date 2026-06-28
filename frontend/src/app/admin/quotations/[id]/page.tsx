"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, CheckCircle, XCircle, RefreshCw, ShoppingCart,
  ChevronDown, ChevronUp, AlertTriangle, TrendingUp, Clock,
  FileText, Send, History, Download, Mail, MessageCircle, Receipt,
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

import { AdminLayout } from "@/components/admin/AdminLayout";
import { quotationApi } from "@/lib/quotation-api";
import api from "@/lib/api";
import { FollowUpPanel } from "@/components/admin/quotations/FollowUpPanel";
import { AttachmentPanel } from "@/components/admin/quotations/AttachmentPanel";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/auth";
import type { Quotation, QuotationStatus, QuotationSend } from "@/types/quotation";

/* ─── Status UI helpers ─────────────────────────────────────── */
const STATUS_COLORS: Record<QuotationStatus, string> = {
  draft:            "bg-gray-100 text-gray-600",
  pending_approval: "bg-amber-100 text-amber-700",
  approved:         "bg-blue-100 text-blue-700",
  sent:             "bg-indigo-100 text-indigo-700",
  viewed:           "bg-purple-100 text-purple-700",
  negotiation:      "bg-orange-100 text-orange-700",
  revised:          "bg-cyan-100 text-cyan-700",
  accepted:         "bg-green-100 text-green-700",
  rejected:         "bg-red-100 text-red-700",
  expired:          "bg-rose-100 text-rose-700",
  converted:        "bg-teal-100 text-teal-700",
};

const APPROVAL_LEVEL_LABEL: Record<string, string> = {
  auto: "Auto-Approved",
  manager: "Manager Approval",
  director: "Director Approval",
};

/* ─── Approval modal ────────────────────────────────────────── */
function ApprovalModal({
  onClose, onDecide, isPending,
}: { onClose: () => void; onDecide: (approve: boolean, comment: string) => void; isPending: boolean }) {
  const [comment, setComment] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4"
      >
        <h3 className="font-semibold text-gray-900 text-lg">Approval Decision</h3>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Add a comment (optional)…"
          rows={3}
          className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-400"
        />
        <div className="flex gap-3">
          <button
            onClick={() => onDecide(true, comment)}
            disabled={isPending}
            className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50 transition-colors"
          >
            <CheckCircle size={15} /> Approve
          </button>
          <button
            onClick={() => onDecide(false, comment)}
            disabled={isPending}
            className="flex-1 flex items-center justify-center gap-2 bg-red-500 hover:bg-red-600 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50 transition-colors"
          >
            <XCircle size={15} /> Reject
          </button>
        </div>
        <button
          onClick={onClose}
          className="w-full text-sm text-gray-500 hover:text-gray-700 py-1"
        >
          Cancel
        </button>
      </motion.div>
    </div>
  );
}

/* ─── Send Modal ────────────────────────────────────────────── */
const SEND_STATUS_COLORS: Record<string, string> = {
  queued:    "bg-gray-100 text-gray-600",
  sent:      "bg-blue-100 text-blue-700",
  delivered: "bg-green-100 text-green-700",
  failed:    "bg-red-100 text-red-700",
};

function SendModal({
  quotationId,
  onClose,
}: { quotationId: number; onClose: () => void }) {
  const [tab, setTab] = useState<"email" | "whatsapp">("email");
  const [recipient, setRecipient] = useState("");
  const qc = useQueryClient();

  const sendEmail = useMutation({
    mutationFn: () => quotationApi.sendEmail(quotationId, recipient),
    onSuccess: () => {
      toast.success("Email queued — will be sent shortly");
      qc.invalidateQueries({ queryKey: ["quotation-sends", quotationId] });
      qc.invalidateQueries({ queryKey: ["quotation", quotationId] });
      setRecipient("");
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to send email"),
  });

  const sendWA = useMutation({
    mutationFn: () => quotationApi.sendWhatsapp(quotationId, recipient),
    onSuccess: () => {
      toast.success("WhatsApp message queued");
      qc.invalidateQueries({ queryKey: ["quotation-sends", quotationId] });
      qc.invalidateQueries({ queryKey: ["quotation", quotationId] });
      setRecipient("");
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to send WhatsApp"),
  });

  const isPending = sendEmail.isPending || sendWA.isPending;

  const handleSend = () => {
    if (!recipient.trim()) { toast.error("Enter a recipient"); return; }
    if (tab === "email") sendEmail.mutate();
    else sendWA.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4"
      >
        <h3 className="font-semibold text-gray-900 text-lg flex items-center gap-2">
          <Send size={17} /> Send Quotation
        </h3>

        {/* Tab */}
        <div className="flex rounded-xl overflow-hidden border border-gray-200">
          {(["email", "whatsapp"] as const).map((t) => (
            <button
              key={t}
              onClick={() => { setTab(t); setRecipient(""); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${
                tab === t ? "bg-primary-600 text-white" : "bg-white text-gray-600 hover:bg-gray-50"
              }`}
            >
              {t === "email" ? <Mail size={14} /> : <MessageCircle size={14} />}
              {t === "email" ? "Email" : "WhatsApp"}
            </button>
          ))}
        </div>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">
            {tab === "email" ? "Email Address" : "Phone Number (e.g. +919876543210)"}
          </label>
          <input
            type={tab === "email" ? "email" : "tel"}
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder={tab === "email" ? "customer@example.com" : "+91XXXXXXXXXX"}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
          />
          {tab === "email" && (
            <p className="text-xs text-gray-400 mt-1">PDF will be attached to the email</p>
          )}
          {tab === "whatsapp" && (
            <p className="text-xs text-gray-400 mt-1">Requires Twilio credentials in .env — PDF link will be included</p>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleSend}
            disabled={isPending}
            className="flex-1 flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium py-2.5 rounded-xl disabled:opacity-50 transition-colors"
          >
            <Send size={14} /> {isPending ? "Sending…" : "Send Now"}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">
            Cancel
          </button>
        </div>
      </motion.div>
    </div>
  );
}

/* ─── Send History Panel ────────────────────────────────────── */
function SendHistoryPanel({ quotationId, show }: { quotationId: number; show: boolean }) {
  const { data: sends } = useQuery({
    queryKey: ["quotation-sends", quotationId],
    queryFn: () => quotationApi.sends(quotationId),
    enabled: show,
  });

  if (!show) return null;
  return (
    <div className="px-5 pb-5 pt-3 border-t border-gray-100 space-y-2">
      {!sends || sends.length === 0 ? (
        <p className="text-xs text-gray-400">No sends yet</p>
      ) : (
        sends.map((s: QuotationSend) => (
          <div key={s.id} className="flex items-start justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              {s.channel === "email" ? <Mail size={12} className="text-blue-500 shrink-0" /> : <MessageCircle size={12} className="text-green-500 shrink-0" />}
              <div>
                <p className="font-medium text-gray-700">{s.recipient}</p>
                <p className="text-gray-400">{formatDate(s.created_at)}</p>
                {s.error && <p className="text-red-500 mt-0.5">{s.error}</p>}
              </div>
            </div>
            <span className={`shrink-0 px-2 py-0.5 rounded-full font-medium capitalize ${SEND_STATUS_COLORS[s.status] || "bg-gray-100 text-gray-600"}`}>
              {s.status}
            </span>
          </div>
        ))
      )}
    </div>
  );
}

/* ─── Main page ─────────────────────────────────────────────── */
export default function QuotationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qid = Number(id);
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useAuthStore();

  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showSendModal, setShowSendModal] = useState(false);
  const [showMargin, setShowMargin] = useState(false);
  const [showRevisions, setShowRevisions] = useState(false);
  const [showSendHistory, setShowSendHistory] = useState(false);

  const { data: q, isLoading } = useQuery({
    queryKey: ["quotation", qid],
    queryFn: () => quotationApi.get(qid),
    enabled: !!qid,
  });

  const { data: margin } = useQuery({
    queryKey: ["quotation-margin", qid],
    queryFn: () => quotationApi.margin(qid),
    enabled: !!qid && showMargin,
  });

  const { data: revisions } = useQuery({
    queryKey: ["quotation-revisions", qid],
    queryFn: () => quotationApi.revisions(qid),
    enabled: !!qid && showRevisions,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["quotation", qid] });

  const submit = useMutation({
    mutationFn: () => quotationApi.submit(qid),
    onSuccess: (q) => { invalidate(); qc.invalidateQueries({ queryKey: ["quotations"] }); toast.success(q.status === "approved" ? "Auto-approved!" : "Submitted for approval"); },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to submit"),
  });

  const decide = useMutation({
    mutationFn: ({ approve, comment }: { approve: boolean; comment: string }) =>
      quotationApi.decide(qid, approve, comment),
    onSuccess: (q) => {
      invalidate();
      qc.invalidateQueries({ queryKey: ["quotations"] });
      setShowApprovalModal(false);
      toast.success(q.status === "approved" ? "Quotation approved" : "Quotation rejected");
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed"),
  });

  const revise = useMutation({
    mutationFn: () => quotationApi.revise(qid),
    onSuccess: (newQ) => {
      qc.invalidateQueries({ queryKey: ["quotations"] });
      toast.success(`Revision ${newQ.reference} created`);
      router.push(`/admin/quotations/${newQ.id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to revise"),
  });

  const convert = useMutation({
    mutationFn: () => quotationApi.convert(qid),
    onSuccess: (r) => {
      invalidate();
      qc.invalidateQueries({ queryKey: ["quotations"] });
      toast.success(r.message);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Conversion failed"),
  });

  const generateInvoice = useMutation({
    mutationFn: (orderId: number) => api.post(`/invoices/from-order/${orderId}`).then((r) => r.data),
    onSuccess: (inv) => {
      toast.success(`Invoice ${inv.invoice_number} generated`);
      router.push(`/admin/invoices`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Failed to generate invoice"),
  });

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="p-6 space-y-4 max-w-5xl mx-auto">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl h-32 animate-pulse" />
          ))}
        </div>
      </AdminLayout>
    );
  }

  if (!q) {
    return (
      <AdminLayout>
        <div className="p-6 text-center text-gray-400">Quotation not found.</div>
      </AdminLayout>
    );
  }

  const pendingApproval = q.approvals.find((a) => a.status === "pending");
  const canSubmit = ["draft", "negotiation"].includes(q.status);
  const canApprove = q.status === "pending_approval" && ["admin", "sales"].includes(user?.role ?? "");
  const canRevise = q.is_latest && ["approved", "accepted", "rejected", "sent", "viewed", "negotiation"].includes(q.status);
  const canConvert = ["approved", "accepted"].includes(q.status) && !q.converted_order_id;

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Link href="/admin/quotations" className="p-2 rounded-xl hover:bg-gray-100 text-gray-500">
              <ArrowLeft size={18} />
            </Link>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-heading font-bold text-gray-900">{q.reference}</h1>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize ${STATUS_COLORS[q.status]}`}>
                  {q.status.replace("_", " ")}
                </span>
                {!q.is_latest && (
                  <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">Superseded</span>
                )}
              </div>
              <p className="text-gray-500 text-sm mt-0.5">
                Created {formatDate(q.created_at)}
                {q.valid_till && <> · Valid till {formatDate(q.valid_till)}</>}
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* PDF Download — must fetch with auth token; can't use a plain <a> */}
            <button
              onClick={async () => {
                const token = localStorage.getItem("access_token");
                try {
                  const res = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/v1/quotations/${qid}/pdf`,
                    { headers: { Authorization: `Bearer ${token}` } }
                  );
                  if (!res.ok) throw new Error(`Server returned ${res.status}`);
                  const blob = await res.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `quotation-${qid}.pdf`;
                  a.click();
                  URL.revokeObjectURL(url);
                } catch (e) {
                  toast.error("Failed to download PDF");
                }
              }}
              className="inline-flex items-center gap-2 border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
            >
              <Download size={14} /> PDF
            </button>
            {/* Send button */}
            <button
              onClick={() => setShowSendModal(true)}
              className="inline-flex items-center gap-2 border border-primary-200 bg-primary-50 hover:bg-primary-100 text-primary-700 text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
            >
              <Send size={14} /> Send
            </button>
            {canSubmit && (
              <button
                onClick={() => submit.mutate()}
                disabled={submit.isPending}
                className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl disabled:opacity-50 transition-colors"
              >
                <Send size={14} /> Submit for Approval
              </button>
            )}
            {canApprove && (
              <button
                onClick={() => setShowApprovalModal(true)}
                className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
              >
                <AlertTriangle size={14} /> Review Approval
              </button>
            )}
            {canRevise && (
              <button
                onClick={() => revise.mutate()}
                disabled={revise.isPending}
                className="inline-flex items-center gap-2 border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium px-4 py-2.5 rounded-xl disabled:opacity-50 transition-colors"
              >
                <RefreshCw size={14} /> Create Revision
              </button>
            )}
            {canConvert && (
              <button
                onClick={() => {
                  if (confirm(`Convert ${q.reference} to a Sales Order?`)) convert.mutate();
                }}
                disabled={convert.isPending}
                className="inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl disabled:opacity-50 transition-colors"
              >
                <ShoppingCart size={14} /> Convert to Order
              </button>
            )}
          </div>
        </div>

        {/* Pending approval banner */}
        {q.status === "pending_approval" && pendingApproval && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl p-4"
          >
            <AlertTriangle size={18} className="shrink-0" />
            <div className="flex-1">
              <p className="font-semibold text-sm">Awaiting {APPROVAL_LEVEL_LABEL[pendingApproval.level]}</p>
              <p className="text-xs mt-0.5">
                Discount: <strong>{pendingApproval.discount_percent}%</strong> — requires {pendingApproval.level} level sign-off
              </p>
            </div>
            {canApprove && (
              <button
                onClick={() => setShowApprovalModal(true)}
                className="text-xs font-medium bg-amber-200 hover:bg-amber-300 text-amber-900 px-3 py-1.5 rounded-lg transition-colors"
              >
                Decide
              </button>
            )}
          </motion.div>
        )}

        {/* Converted banner */}
        {q.converted_order_id && (
          <div className="flex items-center gap-3 bg-teal-50 border border-teal-200 text-teal-800 rounded-2xl p-4 flex-wrap">
            <ShoppingCart size={18} className="shrink-0" />
            <p className="text-sm font-medium flex-1">
              Converted to Sales Order #{q.converted_order_id} ·{" "}
              <Link href={`/admin/orders/${q.converted_order_id}`} className="underline hover:no-underline">View Order</Link>
            </p>
            <button
              onClick={() => q.converted_order_id && generateInvoice.mutate(q.converted_order_id)}
              disabled={generateInvoice.isPending}
              className="flex items-center gap-2 text-sm font-medium bg-teal-600 text-white px-4 py-2 rounded-xl hover:bg-teal-700 disabled:opacity-50 transition-colors"
            >
              <Receipt size={14} /> {generateInvoice.isPending ? "Generating…" : "Generate Invoice"}

            </button>
          </div>
        )}

        {/* 2-col layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Left: main details */}
          <div className="lg:col-span-2 space-y-6">

            {/* Project info */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl shadow-sm p-6"
            >
              <h2 className="font-semibold text-gray-800 mb-4">Project Details</h2>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <div>
                  <dt className="text-gray-500 text-xs">Customer Category</dt>
                  <dd className="font-medium capitalize mt-0.5">{q.customer_category}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 text-xs">Project Name</dt>
                  <dd className="font-medium mt-0.5">{q.project_name || "—"}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 text-xs">Project Location</dt>
                  <dd className="font-medium mt-0.5">{q.project_location || "—"}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 text-xs">Place of Supply</dt>
                  <dd className="font-medium mt-0.5">{q.place_of_supply || "—"}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 text-xs">Supply Type</dt>
                  <dd className="font-medium mt-0.5">{q.is_interstate ? "Inter-state (IGST)" : "Intra-state (CGST+SGST)"}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 text-xs">Discount Level</dt>
                  <dd className="font-medium mt-0.5">
                    {q.effective_discount_percent}% —{" "}
                    <span className="text-xs text-gray-500">{APPROVAL_LEVEL_LABEL[q.approval_level]}</span>
                  </dd>
                </div>
              </dl>
              {q.notes && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <p className="text-xs text-gray-500 mb-1">Notes</p>
                  <p className="text-sm text-gray-700">{q.notes}</p>
                </div>
              )}
            </motion.div>

            {/* Line Items */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="bg-white rounded-2xl shadow-sm overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <h2 className="font-semibold text-gray-800">Line Items ({q.items.length})</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      {["#", "Product", "Qty", "Rate", "Disc", "Taxable", "GST", "Total"].map((h) => (
                        <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {q.items.map((it, i) => (
                      <tr key={it.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 text-gray-400 text-xs">{i + 1}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-800">{it.product_name}</p>
                          {it.description && <p className="text-xs text-gray-400">{it.description}</p>}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{it.quantity} {it.unit}</td>
                        <td className="px-4 py-3 text-gray-600">{formatCurrency(it.rate)}</td>
                        <td className="px-4 py-3">
                          {it.discount_percent > 0 ? (
                            <span className="text-green-600 text-xs">{it.discount_percent}%</span>
                          ) : "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-600">{formatCurrency(it.line_taxable)}</td>
                        <td className="px-4 py-3 text-gray-500 text-xs">{it.tax_percent}%</td>
                        <td className="px-4 py-3 font-semibold text-gray-800">{formatCurrency(it.line_total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>

            {/* Approval History */}
            {q.approvals.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-white rounded-2xl shadow-sm p-6"
              >
                <h2 className="font-semibold text-gray-800 mb-4">Approval History</h2>
                <div className="space-y-3">
                  {q.approvals.map((a) => (
                    <div key={a.id} className="flex items-start gap-3 text-sm">
                      <div className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        a.status === "approved" ? "bg-green-100 text-green-600" :
                        a.status === "rejected" ? "bg-red-100 text-red-500" : "bg-amber-100 text-amber-600"
                      }`}>
                        {a.status === "approved" ? <CheckCircle size={11} /> :
                         a.status === "rejected" ? <XCircle size={11} /> :
                         <Clock size={11} />}
                      </div>
                      <div>
                        <p className="font-medium text-gray-700 capitalize">
                          {APPROVAL_LEVEL_LABEL[a.level]} —{" "}
                          <span className={`capitalize ${
                            a.status === "approved" ? "text-green-600" :
                            a.status === "rejected" ? "text-red-500" : "text-amber-600"
                          }`}>{a.status}</span>
                        </p>
                        <p className="text-xs text-gray-400">
                          {a.decided_at ? `Decided ${formatDate(a.decided_at)}` : `Requested ${formatDate(a.created_at)}`}
                          {a.discount_percent > 0 && ` · ${a.discount_percent}% discount`}
                        </p>
                        {a.comment && <p className="text-xs text-gray-600 mt-1 italic">"{a.comment}"</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Terms */}
            {q.terms && Object.keys(q.terms).length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="bg-white rounded-2xl shadow-sm p-6"
              >
                <h2 className="font-semibold text-gray-800 mb-4">Terms & Conditions</h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  {Object.entries(q.terms).map(([key, val]) => (
                    <div key={key}>
                      <dt className="text-xs font-medium text-gray-500 capitalize mb-0.5">{key} Terms</dt>
                      <dd className="text-gray-700">{String(val)}</dd>
                    </div>
                  ))}
                </dl>
              </motion.div>
            )}
          </div>

          {/* Right: financials */}
          <div className="space-y-4">

            {/* Price Summary */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl shadow-sm p-5 space-y-2.5 text-sm"
            >
              <h2 className="font-semibold text-gray-800 mb-3">Price Summary</h2>
              <Row label="Subtotal" value={formatCurrency(q.subtotal)} />
              {q.discount_total > 0 && (
                <Row label="Discount" value={`− ${formatCurrency(q.discount_total)}`} cls="text-green-600" />
              )}
              <Row label="Taxable Amount" value={formatCurrency(q.taxable_amount)} />
              <div className="border-t border-gray-100 pt-2 space-y-1.5">
                {q.is_interstate ? (
                  <Row label="IGST" value={formatCurrency(q.igst)} cls="text-gray-500" />
                ) : (
                  <>
                    <Row label="CGST" value={formatCurrency(q.cgst)} cls="text-gray-500" />
                    <Row label="SGST" value={formatCurrency(q.sgst)} cls="text-gray-500" />
                  </>
                )}
              </div>
              {q.additional_charges && q.additional_charges.length > 0 && (
                <div className="border-t border-gray-100 pt-2 space-y-1.5">
                  {q.additional_charges.map((c, i) => (
                    <Row key={i} label={c.label} value={formatCurrency(c.amount)} cls="text-gray-500" />
                  ))}
                </div>
              )}
              <div className="border-t-2 border-gray-200 pt-3 flex justify-between items-center">
                <span className="font-bold text-gray-900">Grand Total</span>
                <span className="text-xl font-bold text-primary-700">{formatCurrency(q.grand_total)}</span>
              </div>
            </motion.div>

            {/* Margin (toggle) */}
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
              <button
                onClick={() => setShowMargin((v) => !v)}
                className="w-full flex items-center justify-between px-5 py-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <span className="flex items-center gap-2"><TrendingUp size={15} /> Margin Analysis</span>
                {showMargin ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              <AnimatePresence>
                {showMargin && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-5 space-y-2 text-sm border-t border-gray-100 pt-3">
                      {margin ? (
                        <>
                          <Row label="Cost Total" value={formatCurrency(margin.cost_total)} cls="text-gray-500" />
                          <Row label="Selling (taxable)" value={formatCurrency(margin.taxable_amount)} />
                          <Row label="Gross Profit" value={formatCurrency(margin.gross_profit)} cls={margin.gross_profit >= 0 ? "text-green-600 font-semibold" : "text-red-500 font-semibold"} />
                          <div className="flex items-center justify-between bg-gray-50 rounded-xl px-3 py-2 mt-1">
                            <span className="text-gray-600">Margin %</span>
                            <span className={`font-bold text-lg ${margin.margin_percent >= 20 ? "text-green-600" : margin.margin_percent >= 10 ? "text-amber-600" : "text-red-500"}`}>
                              {margin.margin_percent.toFixed(1)}%
                            </span>
                          </div>
                        </>
                      ) : (
                        <p className="text-gray-400 text-xs">Loading…</p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Revision History (toggle) */}
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
              <button
                onClick={() => setShowRevisions((v) => !v)}
                className="w-full flex items-center justify-between px-5 py-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <span className="flex items-center gap-2"><History size={15} /> Revision History</span>
                {showRevisions ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              <AnimatePresence>
                {showRevisions && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-5 pt-3 border-t border-gray-100 space-y-2">
                      {revisions ? (
                        revisions.map((r) => (
                          <Link
                            key={r.id}
                            href={`/admin/quotations/${r.id}`}
                            className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors ${
                              r.id === qid ? "bg-primary-50 text-primary-700 font-semibold" : "hover:bg-gray-50 text-gray-700"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <FileText size={13} />
                              {r.reference}
                              {r.is_latest && <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full">Latest</span>}
                            </span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full capitalize ${STATUS_COLORS[r.status]}`}>
                              {r.status.replace("_", " ")}
                            </span>
                          </Link>
                        ))
                      ) : (
                        <p className="text-gray-400 text-xs">Loading…</p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Attachments */}
            <AttachmentPanel quotationId={qid} />

            {/* Follow-ups */}
            <FollowUpPanel quotationId={qid} />

            {/* Send History */}
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
              <button
                onClick={() => setShowSendHistory((v) => !v)}
                className="w-full flex items-center justify-between px-5 py-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <span className="flex items-center gap-2"><Send size={15} /> Send History</span>
                {showSendHistory ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
              <AnimatePresence>
                {showSendHistory && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <SendHistoryPanel quotationId={qid} show={showSendHistory} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          </div>
        </div>
      </div>

      {/* Approval modal */}
      <AnimatePresence>
        {showApprovalModal && (
          <ApprovalModal
            onClose={() => setShowApprovalModal(false)}
            onDecide={(approve, comment) => decide.mutate({ approve, comment })}
            isPending={decide.isPending}
          />
        )}
      </AnimatePresence>

      {/* Send modal */}
      <AnimatePresence>
        {showSendModal && (
          <SendModal quotationId={qid} onClose={() => setShowSendModal(false)} />
        )}
      </AnimatePresence>
    </AdminLayout>
  );
}

function Row({ label, value, cls = "text-gray-800" }: { label: string; value: string; cls?: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className={cls}>{value}</span>
    </div>
  );
}
