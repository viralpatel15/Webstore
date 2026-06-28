"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Search, Plus, ChevronDown, FileText, Clock, Eye, Filter,
} from "lucide-react";
import Link from "next/link";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import { quotationApi } from "@/lib/quotation-api";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Quotation, QuotationStatus } from "@/types/quotation";
import toast from "react-hot-toast";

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

const CATEGORY_LABELS: Record<string, string> = {
  retail: "Retail", dealer: "Dealer", architect: "Architect",
  builder: "Builder", contractor: "Contractor",
};

const STATUS_OPTIONS: QuotationStatus[] = [
  "draft", "pending_approval", "approved", "sent", "viewed",
  "negotiation", "revised", "accepted", "rejected", "expired", "converted",
];

export default function QuotationsListPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<QuotationStatus | "">("");
  const [page, setPage] = useState(1);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["quotations", statusFilter, page],
    queryFn: () =>
      quotationApi.list({
        page,
        size: 20,
        status: statusFilter || undefined,
        latest_only: true,
      }),
  });

  const revise = useMutation({
    mutationFn: (id: number) => quotationApi.revise(id),
    onSuccess: (q) => {
      qc.invalidateQueries({ queryKey: ["quotations"] });
      toast.success(`Revision ${q.reference} created`);
    },
    onError: () => toast.error("Failed to create revision"),
  });

  const filtered = search.trim()
    ? data?.items.filter(
        (q) =>
          q.reference.toLowerCase().includes(search.toLowerCase()) ||
          q.project_name?.toLowerCase().includes(search.toLowerCase()),
      )
    : data?.items;

  return (
    <AdminLayout><PermissionGuard module="Quotations">
      <div className="p-4 sm:p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-heading font-bold text-gray-900">Quotations</h1>
            <p className="text-gray-500 text-sm">{data?.total ?? 0} total quotations</p>
          </div>
          <Link
            href="/admin/quotations/new"
            className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
          >
            <Plus size={16} /> New Quotation
          </Link>
        </div>

        {/* Filters */}
        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-52">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by reference or project…"
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as QuotationStatus | ""); setPage(1); }}
              className="appearance-none bg-white border border-gray-200 rounded-xl pl-9 pr-8 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 capitalize"
            >
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s} className="capitalize">{s.replace("_", " ")}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={14} />
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {["Reference", "Project", "Category", "Items", "Grand Total", "Status", "Date", "Actions"].map((h) => (
                    <th key={h} className="px-5 py-3 text-left font-semibold text-gray-600 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {isLoading
                  ? [...Array(6)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        {[...Array(8)].map((_, j) => (
                          <td key={j} className="px-5 py-4">
                            <div className="h-4 bg-gray-200 rounded" />
                          </td>
                        ))}
                      </tr>
                    ))
                  : filtered?.map((q: Quotation) => (
                      <motion.tr
                        key={q.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="hover:bg-gray-50/60 transition-colors"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <FileText size={14} className="text-primary-400 shrink-0" />
                            <div>
                              <p className="font-semibold text-gray-800">{q.reference}</p>
                              <p className="text-xs text-gray-400">V{q.version}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-medium text-gray-700">{q.project_name || "—"}</p>
                          {q.project_location && (
                            <p className="text-xs text-gray-400">{q.project_location}</p>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full">
                            {CATEGORY_LABELS[q.customer_category]}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-gray-600">{q.items.length}</td>
                        <td className="px-5 py-4 font-bold text-primary-700 whitespace-nowrap">
                          {formatCurrency(q.grand_total)}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`text-xs font-medium px-2.5 py-1 rounded-full capitalize whitespace-nowrap ${STATUS_COLORS[q.status]}`}
                          >
                            {q.status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-gray-500 whitespace-nowrap">
                          <span className="flex items-center gap-1">
                            <Clock size={12} /> {formatDate(q.created_at)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/admin/quotations/${q.id}`}
                              className="inline-flex items-center gap-1 text-xs text-primary-600 hover:text-primary-800 font-medium"
                            >
                              <Eye size={13} /> View
                            </Link>
                            {["approved", "accepted", "rejected", "sent", "viewed", "negotiation"].includes(q.status) && q.is_latest && (
                              <button
                                onClick={() => revise.mutate(q.id)}
                                disabled={revise.isPending}
                                className="text-xs text-amber-600 hover:text-amber-800 font-medium disabled:opacity-50"
                              >
                                Revise
                              </button>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    ))}
              </tbody>
            </table>
          </div>

          {!isLoading && (!filtered || filtered.length === 0) && (
            <div className="py-16 text-center text-gray-400">
              <FileText size={36} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">No quotations found</p>
              <Link href="/admin/quotations/new" className="mt-3 inline-block text-sm text-primary-600 hover:underline">
                Create your first quotation →
              </Link>
            </div>
          )}

          {data && data.pages > 1 && (
            <div className="p-5 border-t border-gray-50 flex justify-center gap-2">
              {Array.from({ length: data.pages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                    p === page ? "bg-primary-600 text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </PermissionGuard></AdminLayout>
  );
}
