"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { BellOff, CheckCircle, AlertTriangle, Mail, MessageSquare, Phone } from "lucide-react";
import toast from "react-hot-toast";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import api from "@/lib/api";

interface FailedNotification {
  id: number;
  task_name: string;
  channel: string;
  recipient: string | null;
  subject: string | null;
  error: string | null;
  retry_count: number;
  resolved: boolean;
  created_at: string;
}

interface PagedResponse {
  items: FailedNotification[];
  total: number;
  page: number;
  pages: number;
}

const CHANNEL_ICON: Record<string, React.ReactNode> = {
  email: <Mail size={14} />,
  sms: <Phone size={14} />,
  whatsapp: <MessageSquare size={14} />,
};

function timeAgo(dt: string) {
  const diff = Date.now() - new Date(dt).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function FailedNotificationsPage() {
  const qc = useQueryClient();
  const [showResolved, setShowResolved] = useState(false);

  const { data, isLoading } = useQuery<PagedResponse>({
    queryKey: ["failed-notifications", showResolved],
    queryFn: () =>
      api.get(`/admin/notifications/failed?resolved=${showResolved}&size=50`).then((r) => r.data),
    refetchInterval: 60000,
  });

  const resolveMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/admin/notifications/failed/${id}/resolve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["failed-notifications"] });
      toast.success("Marked as resolved");
    },
  });

  const items = data?.items ?? [];

  return (
    <AdminLayout>
      <PermissionGuard module="Settings">
        <div className="p-6 max-w-6xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Failed Notifications</h1>
              <p className="text-gray-500 text-sm mt-1">
                Email, SMS, and WhatsApp delivery failures from background tasks
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showResolved}
                onChange={(e) => setShowResolved(e.target.checked)}
                className="w-4 h-4 accent-primary-600"
              />
              Show resolved
            </label>
          </div>

          {/* Summary */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs text-gray-500 mb-1">Total Failures</p>
              <p className="text-2xl font-bold text-red-500">{data?.total ?? 0}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs text-gray-500 mb-1">Unresolved</p>
              <p className="text-2xl font-bold text-amber-500">{items.filter((n) => !n.resolved).length}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs text-gray-500 mb-1">Avg Retries</p>
              <p className="text-2xl font-bold text-gray-700">
                {items.length ? (items.reduce((s, n) => s + n.retry_count, 0) / items.length).toFixed(1) : "—"}
              </p>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-5 border-b flex items-center gap-2">
              <BellOff size={16} className="text-red-500" />
              <h2 className="font-semibold text-gray-900">
                {showResolved ? "All Notifications" : "Unresolved Failures"}
              </h2>
            </div>
            {isLoading ? (
              <div className="p-10 flex justify-center">
                <div className="w-6 h-6 border-2 border-gray-200 border-t-primary-600 rounded-full animate-spin" />
              </div>
            ) : items.length === 0 ? (
              <div className="p-12 text-center text-gray-400">
                <CheckCircle size={32} className="mx-auto mb-2 text-green-400" />
                <p className="text-sm">No failed notifications</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                      <th className="text-left px-5 py-3">Task</th>
                      <th className="text-left px-4 py-3">Channel</th>
                      <th className="text-left px-4 py-3">Recipient</th>
                      <th className="text-left px-4 py-3">Error</th>
                      <th className="text-center px-4 py-3">Retries</th>
                      <th className="text-left px-4 py-3">When</th>
                      <th className="text-center px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((n, i) => (
                      <motion.tr
                        key={n.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.02 }}
                        className={`border-t border-gray-50 hover:bg-gray-50/50 ${n.resolved ? "opacity-50" : ""}`}
                      >
                        <td className="px-5 py-3 font-mono text-xs text-gray-700 max-w-[160px] truncate">
                          {n.task_name}
                        </td>
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-1 text-gray-600">
                            {CHANNEL_ICON[n.channel] ?? <AlertTriangle size={14} />}
                            {n.channel}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-600 max-w-[160px] truncate text-xs">
                          {n.recipient ?? "—"}
                        </td>
                        <td className="px-4 py-3 max-w-[200px]">
                          <p className="truncate text-red-600 text-xs">{n.error ?? "—"}</p>
                        </td>
                        <td className="px-4 py-3 text-center text-gray-500">{n.retry_count}</td>
                        <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                          {timeAgo(n.created_at)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {!n.resolved && (
                            <button
                              onClick={() => resolveMutation.mutate(n.id)}
                              disabled={resolveMutation.isPending}
                              className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                              title="Mark resolved"
                            >
                              <CheckCircle size={16} />
                            </button>
                          )}
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </PermissionGuard>
    </AdminLayout>
  );
}
