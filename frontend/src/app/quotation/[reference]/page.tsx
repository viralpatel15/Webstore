"use client";

import { useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle, XCircle, MessageSquare, Download, FileText,
  MapPin, Calendar, AlertTriangle, Package, ChevronDown, ChevronUp,
  Clock, Shield, Truck, Wrench, CreditCard,
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import axios from "axios";

import { formatCurrency, formatDate } from "@/lib/utils";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type PortalStatus = "loading" | "invalid" | "ready" | "acted";

const STATUS_COLORS: Record<string, string> = {
  draft:            "bg-gray-100 text-gray-600",
  pending_approval: "bg-amber-100 text-amber-700",
  approved:         "bg-blue-100 text-blue-700",
  sent:             "bg-indigo-100 text-indigo-700",
  viewed:           "bg-purple-100 text-purple-700",
  negotiation:      "bg-orange-100 text-orange-700",
  accepted:         "bg-green-100 text-green-700",
  rejected:         "bg-red-100 text-red-700",
  expired:          "bg-rose-100 text-rose-700",
  converted:        "bg-teal-100 text-teal-700",
};

const TERM_ICONS: Record<string, typeof Clock> = {
  delivery: Truck,
  payment: CreditCard,
  warranty: Shield,
  installation: Wrench,
};

export default function CustomerPortalPage() {
  const { reference } = useParams<{ reference: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [actionModal, setActionModal] = useState<"accept" | "reject" | "request_changes" | null>(null);
  const [message, setMessage] = useState("");
  const [finalStatus, setFinalStatus] = useState<string | null>(null);
  const [showTerms, setShowTerms] = useState(false);

  const { data: q, isLoading, error } = useQuery({
    queryKey: ["portal-quotation", token],
    queryFn: async () => {
      const r = await axios.get(`${API}/api/v1/portal/quotation`, { params: { token } });
      return r.data;
    },
    enabled: !!token,
    retry: false,
  });

  const act = useMutation({
    mutationFn: async ({ action, message }: { action: string; message: string }) => {
      const r = await axios.post(`${API}/api/v1/portal/quotation/action`, { action, message }, { params: { token } });
      return r.data;
    },
    onSuccess: (data) => {
      setFinalStatus(data.status);
      setActionModal(null);
      setMessage("");
      toast.success(
        data.status === "accepted" ? "Quotation accepted! We'll be in touch shortly." :
        data.status === "rejected" ? "Your response has been recorded." :
        "Change request sent. Our team will contact you.",
        { duration: 5000 }
      );
    },
    onError: (e: any) => toast.error(e?.response?.data?.detail || "Something went wrong"),
  });

  if (!token) {
    return <InvalidLink message="No access token found in this link. Please use the link from your email or WhatsApp message." />;
  }

  if (isLoading) return <PortalSkeleton />;

  if (error || !q) {
    return <InvalidLink message="This link has expired or is invalid. Please contact your sales representative for a new link." />;
  }

  const effectiveStatus = finalStatus || q.status;
  const canAct = !["accepted", "rejected", "converted", "expired"].includes(effectiveStatus);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Top bar */}
      <header className="bg-white shadow-sm border-b border-gray-100 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <p className="text-xl font-bold text-primary-800">LuxBath</p>
            <p className="text-xs text-amber-600">Jacuzzi & Sanitary Products</p>
          </div>
          <a
            href={`${API}/api/v1/portal/quotation/pdf?token=${token}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium px-4 py-2 rounded-xl transition-colors"
          >
            <Download size={14} /> Download PDF
          </a>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">

        {/* Quotation header card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl shadow-sm overflow-hidden"
        >
          <div className="bg-gradient-to-r from-primary-800 to-primary-600 px-6 py-6 text-white">
            <div className="flex items-start justify-between flex-wrap gap-4">
              <div>
                <p className="text-primary-200 text-xs uppercase tracking-wide mb-1">Quotation</p>
                <h1 className="text-2xl font-bold">{q.reference}</h1>
                <p className="text-primary-200 text-sm mt-1">Version V{q.version}</p>
              </div>
              <span className={`text-xs font-semibold px-3 py-1.5 rounded-full capitalize ${STATUS_COLORS[effectiveStatus] || "bg-gray-100 text-gray-600"}`}>
                {effectiveStatus.replace("_", " ")}
              </span>
            </div>
          </div>

          <div className="px-6 py-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <InfoCell icon={<FileText size={14} />} label="Reference" value={q.reference} />
            <InfoCell icon={<Calendar size={14} />} label="Date" value={q.quotation_date} />
            {q.valid_till && <InfoCell icon={<Clock size={14} />} label="Valid Till" value={q.valid_till} />}
            {q.project_name && <InfoCell icon={<MapPin size={14} />} label="Project" value={q.project_name} />}
            {q.project_location && <InfoCell icon={<MapPin size={14} />} label="Location" value={q.project_location} />}
          </div>
        </motion.div>

        {/* Final-status banners */}
        <AnimatePresence>
          {effectiveStatus === "accepted" && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 bg-green-50 border border-green-200 text-green-800 rounded-2xl p-4">
              <CheckCircle size={20} className="shrink-0" />
              <div>
                <p className="font-semibold">Quotation Accepted</p>
                <p className="text-sm mt-0.5">Thank you! Our team will contact you within 24 hours to proceed.</p>
              </div>
            </motion.div>
          )}
          {effectiveStatus === "rejected" && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 bg-red-50 border border-red-200 text-red-800 rounded-2xl p-4">
              <XCircle size={20} className="shrink-0" />
              <div>
                <p className="font-semibold">Quotation Declined</p>
                <p className="text-sm mt-0.5">We've noted your response. Feel free to reach out if you'd like to discuss further.</p>
              </div>
            </motion.div>
          )}
          {effectiveStatus === "negotiation" && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl p-4">
              <MessageSquare size={20} className="shrink-0" />
              <div>
                <p className="font-semibold">Change Request Received</p>
                <p className="text-sm mt-0.5">Your message has been sent to our sales team. We'll get back to you shortly.</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Line items */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
          className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
            <Package size={16} className="text-primary-600" />
            <h2 className="font-semibold text-gray-800">Products & Items ({q.items.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {["#", "Product", "Qty", "Rate", "Discount", "GST", "Total"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {q.items.map((it: any, i: number) => (
                  <tr key={i} className="hover:bg-gray-50/50">
                    <td className="px-4 py-3 text-gray-400 text-xs">{i + 1}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-800">{it.product_name}</p>
                      {it.description && <p className="text-xs text-gray-400 mt-0.5">{it.description}</p>}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{it.quantity} {it.unit}</td>
                    <td className="px-4 py-3 text-gray-600">{formatCurrency(it.rate)}</td>
                    <td className="px-4 py-3">
                      {it.discount_percent > 0
                        ? <span className="text-green-600 text-xs font-medium">{it.discount_percent}% off</span>
                        : <span className="text-gray-400">—</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">{it.tax_percent}%</td>
                    <td className="px-4 py-3 font-semibold text-primary-700">{formatCurrency(it.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* Price summary + actions — 2 col on large */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

          {/* Price summary */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="lg:col-span-3 bg-white rounded-2xl shadow-sm p-6 space-y-2.5 text-sm">
            <h2 className="font-semibold text-gray-800 mb-4">Price Summary</h2>
            <SummaryRow label="Subtotal" value={formatCurrency(q.subtotal)} />
            {q.discount_total > 0 && (
              <SummaryRow label="Total Discount" value={`− ${formatCurrency(q.discount_total)}`} cls="text-green-600" />
            )}
            <SummaryRow label="Taxable Amount" value={formatCurrency(q.taxable_amount)} />
            <div className="border-t border-gray-100 pt-2 space-y-1.5">
              {q.is_interstate
                ? <SummaryRow label="IGST" value={formatCurrency(q.igst)} cls="text-gray-500" />
                : <>
                    <SummaryRow label="CGST" value={formatCurrency(q.cgst)} cls="text-gray-500" />
                    <SummaryRow label="SGST" value={formatCurrency(q.sgst)} cls="text-gray-500" />
                  </>
              }
            </div>
            {q.additional_charges?.map((c: any, i: number) => (
              <SummaryRow key={i} label={c.label} value={formatCurrency(c.amount)} cls="text-gray-500" />
            ))}
            <div className="border-t-2 border-gray-200 pt-4 mt-2 flex justify-between items-center">
              <span className="font-bold text-gray-900 text-base">Grand Total</span>
              <span className="text-2xl font-bold text-primary-700">{formatCurrency(q.grand_total)}</span>
            </div>
          </motion.div>

          {/* Action card */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
            className="lg:col-span-2 bg-white rounded-2xl shadow-sm p-6 flex flex-col justify-between">
            <div>
              <h2 className="font-semibold text-gray-800 mb-2">Your Response</h2>
              {canAct ? (
                <p className="text-sm text-gray-500 mb-5">Review the quotation and let us know your decision.</p>
              ) : (
                <p className="text-sm text-gray-500 mb-5">You have already responded to this quotation.</p>
              )}
            </div>
            {canAct && (
              <div className="space-y-3">
                <button
                  onClick={() => setActionModal("accept")}
                  className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-xl transition-colors"
                >
                  <CheckCircle size={17} /> Accept Quotation
                </button>
                <button
                  onClick={() => setActionModal("request_changes")}
                  className="w-full flex items-center justify-center gap-2 border-2 border-amber-400 text-amber-700 hover:bg-amber-50 font-semibold py-3 rounded-xl transition-colors"
                >
                  <MessageSquare size={17} /> Request Changes
                </button>
                <button
                  onClick={() => setActionModal("reject")}
                  className="w-full flex items-center justify-center gap-2 border border-gray-200 text-gray-600 hover:bg-gray-50 font-medium py-3 rounded-xl transition-colors text-sm"
                >
                  <XCircle size={15} /> Decline
                </button>
              </div>
            )}
          </motion.div>
        </div>

        {/* Terms & Conditions */}
        {q.terms && Object.keys(q.terms).length > 0 && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <button
              onClick={() => setShowTerms((v) => !v)}
              className="w-full flex items-center justify-between px-6 py-4 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              <span className="flex items-center gap-2"><Shield size={15} /> Terms & Conditions</span>
              {showTerms ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            <AnimatePresence>
              {showTerms && (
                <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
                  <div className="px-6 pb-6 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-5 border-t border-gray-100">
                    {Object.entries(q.terms).map(([key, val]) => {
                      const Icon = TERM_ICONS[key] || Shield;
                      return (
                        <div key={key} className="flex gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary-50 flex items-center justify-center shrink-0 mt-0.5">
                            <Icon size={14} className="text-primary-600" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-gray-600 capitalize mb-0.5">{key} Terms</p>
                            <p className="text-sm text-gray-700">{String(val)}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-gray-400 pb-8">
          <p>LuxBath India Pvt. Ltd. · +91-79-26500000 · sales@luxbath.in</p>
          <p className="mt-1">This is a formal quotation document. Prices are valid as indicated above.</p>
        </div>
      </main>

      {/* Action Modal */}
      <AnimatePresence>
        {actionModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4"
            >
              {actionModal === "accept" && (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                      <CheckCircle size={20} className="text-green-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">Accept Quotation</h3>
                      <p className="text-sm text-gray-500">{q.reference} · {formatCurrency(q.grand_total)}</p>
                    </div>
                  </div>
                  <p className="text-sm text-gray-600">By accepting, you confirm your intent to proceed with this quotation. Our team will contact you within 24 hours.</p>
                  <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Optional message to our team…" rows={2}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-green-400" />
                  <div className="flex gap-3">
                    <button onClick={() => act.mutate({ action: "accept", message })} disabled={act.isPending}
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2.5 rounded-xl disabled:opacity-50 transition-colors">
                      {act.isPending ? "Confirming…" : "Confirm Accept"}
                    </button>
                    <button onClick={() => setActionModal(null)} className="px-4 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
                  </div>
                </>
              )}

              {actionModal === "reject" && (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                      <XCircle size={20} className="text-red-500" />
                    </div>
                    <h3 className="font-semibold text-gray-900">Decline Quotation</h3>
                  </div>
                  <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Reason for declining (optional)…" rows={3}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-red-400" />
                  <div className="flex gap-3">
                    <button onClick={() => act.mutate({ action: "reject", message })} disabled={act.isPending}
                      className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl disabled:opacity-50 transition-colors">
                      {act.isPending ? "Submitting…" : "Decline"}
                    </button>
                    <button onClick={() => setActionModal(null)} className="px-4 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
                  </div>
                </>
              )}

              {actionModal === "request_changes" && (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                      <MessageSquare size={20} className="text-amber-600" />
                    </div>
                    <h3 className="font-semibold text-gray-900">Request Changes</h3>
                  </div>
                  <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe the changes you'd like…" rows={4}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-amber-400" required />
                  <div className="flex gap-3">
                    <button onClick={() => { if (!message.trim()) { toast.error("Please describe the changes needed"); return; } act.mutate({ action: "request_changes", message }); }}
                      disabled={act.isPending}
                      className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-semibold py-2.5 rounded-xl disabled:opacity-50 transition-colors">
                      {act.isPending ? "Sending…" : "Send Request"}
                    </button>
                    <button onClick={() => setActionModal(null)} className="px-4 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50">Cancel</button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Sub-components ─────────────────────────────────────────── */
function InfoCell({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div>
      <div className="flex items-center gap-1 text-xs text-gray-400 mb-0.5">{icon} {label}</div>
      <p className="font-semibold text-gray-800 text-sm">{value}</p>
    </div>
  );
}

function SummaryRow({ label, value, cls = "text-gray-800" }: { label: string; value: string; cls?: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className={cls}>{value}</span>
    </div>
  );
}

function InvalidLink({ message }: { message: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="text-center max-w-sm">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertTriangle size={28} className="text-red-500" />
        </div>
        <h2 className="text-lg font-bold text-gray-800 mb-2">Invalid Link</h2>
        <p className="text-gray-500 text-sm mb-6">{message}</p>
        <p className="text-xs text-gray-400">Call us: +91-79-26500000 · sales@luxbath.in</p>
      </div>
    </div>
  );
}

function PortalSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 p-4 space-y-4 max-w-5xl mx-auto pt-20">
      {[200, 300, 150].map((h, i) => (
        <div key={i} className="bg-white rounded-2xl animate-pulse" style={{ height: h }} />
      ))}
    </div>
  );
}
