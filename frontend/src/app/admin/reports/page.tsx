"use client";

import { useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Download, Mail, FileSpreadsheet, Loader2 } from "lucide-react";
import api from "@/lib/api";
import toast from "react-hot-toast";

export default function ReportsPage() {
  const today = new Date().toISOString().split("T")[0];
  const firstOfMonth = today.slice(0, 7) + "-01";

  const [startDate, setStartDate] = useState(firstOfMonth);
  const [endDate, setEndDate] = useState(today);
  const [emailTo, setEmailTo] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [emailing, setEmailing] = useState(false);

  async function downloadReport() {
    if (!startDate || !endDate) return toast.error("Select a date range");
    setDownloading(true);
    try {
      const resp = await api.get("/reports/sales/download", {
        params: { start_date: startDate, end_date: endDate },
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([resp.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = `sales_report_${startDate}_${endDate}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success("Report downloaded");
    } catch {
      toast.error("Failed to generate report");
    } finally {
      setDownloading(false);
    }
  }

  async function emailReport() {
    if (!startDate || !endDate) return toast.error("Select a date range");
    if (!emailTo) return toast.error("Enter recipient email");
    setEmailing(true);
    try {
      await api.post("/reports/sales/email", {
        start_date: startDate,
        end_date: endDate,
        email: emailTo,
      });
      toast.success(`Report queued — will be emailed to ${emailTo}`);
    } catch {
      toast.error("Failed to queue report");
    } finally {
      setEmailing(false);
    }
  }

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 max-w-2xl">
        <div className="flex items-center gap-3 mb-6">
          <FileSpreadsheet className="text-blue-600 w-6 h-6" />
          <h1 className="text-2xl font-bold text-gray-800">Reports</h1>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="font-semibold text-gray-700 mb-4">Sales Report (Excel)</h2>
          <p className="text-sm text-gray-500 mb-6">
            Generates an Excel workbook with Orders, Quotations, and Summary tabs for the selected date range.
          </p>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Download immediately */}
          <button
            onClick={downloadReport}
            disabled={downloading}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-lg transition mb-4 disabled:opacity-50"
          >
            {downloading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {downloading ? "Generating…" : "Download Now"}
          </button>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-xs text-gray-400">
              <span className="bg-white px-3">or email it</span>
            </div>
          </div>

          {/* Email to recipient */}
          <div className="mb-4">
            <label className="block text-xs font-medium text-gray-500 mb-1">Recipient Email</label>
            <input
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder="manager@company.com"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={emailReport}
            disabled={emailing}
            className="w-full flex items-center justify-center gap-2 border border-blue-600 text-blue-600 hover:bg-blue-50 font-medium py-2.5 rounded-lg transition disabled:opacity-50"
          >
            {emailing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Mail className="w-4 h-4" />
            )}
            {emailing ? "Queuing…" : "Email Report"}
          </button>
        </div>
      </div>
    </AdminLayout>
  );
}
