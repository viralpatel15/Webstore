"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Search, Download, Plus, IndianRupee } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import { api } from "@/lib/api";
import { formatDate, formatCurrency } from "@/lib/utils";
import Link from "next/link";

const STATUS_COLORS: Record<string, string> = {
  draft:     "bg-gray-100 text-gray-600",
  issued:    "bg-blue-100 text-blue-700",
  paid:      "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-600",
};

interface Invoice {
  id: number; invoice_number: string; status: string; grand_total: number;
  invoice_date: string; due_date?: string; billing_name?: string; customer_id: number;
}

export default function AdminInvoicesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-invoices", search, statusFilter, page],
    queryFn: () =>
      api.get("/invoices", {
        params: { page, size: 20, status: statusFilter || undefined },
      }).then(r => r.data),
  });

  const downloadPdf = (id: number, number: string) => {
    api.get(`/invoices/${id}/pdf`, { responseType: "blob" }).then(res => {
      const url = URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const a = document.createElement("a"); a.href = url; a.download = `${number}.pdf`; a.click();
    });
  };

  return (
    <AdminLayout><PermissionGuard module="Payments">
      <div className="p-4 sm:p-6">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-heading font-bold text-gray-900">Invoices</h1>
            <p className="text-gray-500 text-sm">{data?.total ?? 0} invoices</p>
          </div>
        </div>

        <div className="flex gap-4 mb-6 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search invoices…"
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
          >
            <option value="">All Statuses</option>
            {["draft", "issued", "paid", "cancelled"].map(s => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>

        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {["Invoice #", "Customer", "Date", "Due", "Amount", "Status", ""].map(h => (
                    <th key={h} className="px-5 py-3 text-left font-semibold text-gray-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {isLoading
                  ? [...Array(5)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        {[...Array(7)].map((_, j) => <td key={j} className="px-5 py-4"><div className="h-4 bg-gray-200 rounded" /></td>)}
                      </tr>
                    ))
                  : (data?.items ?? []).map((inv: Invoice) => (
                      <motion.tr key={inv.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-5 py-4 font-semibold text-gray-800">{inv.invoice_number}</td>
                        <td className="px-5 py-4 text-gray-600">{inv.billing_name || `Customer #${inv.customer_id}`}</td>
                        <td className="px-5 py-4 text-gray-500 text-xs">{formatDate(inv.invoice_date)}</td>
                        <td className="px-5 py-4 text-gray-500 text-xs">{inv.due_date ? formatDate(inv.due_date) : "—"}</td>
                        <td className="px-5 py-4 font-semibold text-gray-800">
                          <span className="flex items-center gap-0.5"><IndianRupee size={13} />{inv.grand_total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS_COLORS[inv.status] || "bg-gray-100 text-gray-600"}`}>
                            {inv.status.charAt(0).toUpperCase() + inv.status.slice(1)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <button
                            onClick={() => downloadPdf(inv.id, inv.invoice_number)}
                            className="inline-flex items-center gap-1.5 text-xs text-primary-600 hover:text-primary-700 border border-primary-200 rounded-lg px-3 py-1.5 hover:bg-primary-50 transition-colors"
                          >
                            <Download size={13} /> PDF
                          </button>
                        </td>
                      </motion.tr>
                    ))}
                {!isLoading && !data?.items?.length && (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-gray-400">
                      No invoices yet. Generate one from an order.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {data?.pages > 1 && (
            <div className="flex justify-center gap-2 px-5 py-4 border-t border-gray-100">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-4 py-2 text-sm border border-gray-200 rounded-xl disabled:opacity-40">Prev</button>
              <span className="px-4 py-2 text-sm text-gray-500">Page {page} of {data.pages}</span>
              <button onClick={() => setPage(p => Math.min(data.pages, p + 1))} disabled={page === data.pages} className="px-4 py-2 text-sm border border-gray-200 rounded-xl disabled:opacity-40">Next</button>
            </div>
          )}
        </div>
      </div>
    </PermissionGuard></AdminLayout>
  );
}
