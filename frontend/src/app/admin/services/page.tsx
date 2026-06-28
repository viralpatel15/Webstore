"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Search, Clock, ChevronDown } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import api from "@/lib/api";
import { formatDate } from "@/lib/utils";
import toast from "react-hot-toast";

interface ServiceBooking {
  id: number;
  booking_number: string;
  status: string;
  complaint: string;
  preferred_date?: string;
  preferred_time?: string;
  is_warranty: boolean;
  created_at: string;
  customer?: { full_name: string; phone?: string };
}

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  assigned: "bg-blue-100 text-blue-700",
  in_progress: "bg-indigo-100 text-indigo-700",
  completed: "bg-green-100 text-green-700",
  closed: "bg-gray-100 text-gray-600",
};

const STATUS_OPTIONS = ["pending", "assigned", "in_progress", "completed", "closed"];

export default function AdminServicesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-services", search, statusFilter, page],
    queryFn: () => api.get("/services", { params: { search: search || undefined, status: statusFilter || undefined, page, size: 20 } }).then((r) => r.data),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => api.patch(`/services/${id}`, { status }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-services"] }); toast.success("Status updated"); },
    onError: () => toast.error("Failed to update"),
  });

  return (
    <AdminLayout><PermissionGuard module="Services">
      <div className="p-4 sm:p-6">
        <div className="mb-6">
          <h1 className="text-2xl font-heading font-bold text-gray-900">Service Bookings</h1>
          <p className="text-gray-500 text-sm">{data?.total ?? 0} total bookings</p>
        </div>

        <div className="flex gap-4 mb-6 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search bookings..." className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
          </div>
          <div className="relative">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="appearance-none bg-white border border-gray-200 rounded-xl px-4 py-2.5 pr-8 text-sm focus:outline-none">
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
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Booking</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Customer</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Complaint</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Preferred Date</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Warranty</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {isLoading
                  ? [...Array(5)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        {[...Array(6)].map((_, j) => <td key={j} className="px-5 py-4"><div className="h-4 bg-gray-200 rounded" /></td>)}
                      </tr>
                    ))
                  : data?.items?.map((booking: ServiceBooking) => (
                      <motion.tr key={booking.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-gray-800">{booking.booking_number}</p>
                          <p className="text-xs text-gray-400 flex items-center gap-1"><Clock size={10} /> {formatDate(booking.created_at)}</p>
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-medium text-gray-700">{booking.customer?.full_name || "Guest"}</p>
                          <p className="text-xs text-gray-400">{booking.customer?.phone}</p>
                        </td>
                        <td className="px-5 py-4 max-w-xs">
                          <p className="text-gray-600 text-xs line-clamp-2">{booking.complaint}</p>
                        </td>
                        <td className="px-5 py-4 text-xs text-gray-500">
                          {booking.preferred_date ? `${formatDate(booking.preferred_date)}${booking.preferred_time ? ` · ${booking.preferred_time}` : ""}` : "—"}
                        </td>
                        <td className="px-5 py-4">
                          {booking.is_warranty ? <span className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full">Yes</span> : <span className="text-xs text-gray-400">No</span>}
                        </td>
                        <td className="px-5 py-4">
                          <select
                            value={booking.status}
                            onChange={(e) => updateStatus.mutate({ id: booking.id, status: e.target.value })}
                            className={`text-xs border rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-400 ${STATUS_COLORS[booking.status] || "border-gray-200"}`}
                          >
                            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                          </select>
                        </td>
                      </motion.tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PermissionGuard></AdminLayout>
  );
}
