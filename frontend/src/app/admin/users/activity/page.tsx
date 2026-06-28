"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Activity, Clock, AlertTriangle, CheckCircle, XCircle } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import api from "@/lib/api";

interface ActivityUser {
  id: number;
  full_name: string;
  email: string;
  role: string;
  last_login: string | null;
  failed_login_count: number;
  is_active: boolean;
}

interface ActiveSession {
  id: number;
  full_name: string;
  email: string;
  role: string;
  last_login: string;
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return "Never";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const ROLE_COLORS: Record<string, string> = {
  admin: "bg-purple-100 text-purple-700",
  sales: "bg-blue-100 text-blue-700",
  engineer: "bg-green-100 text-green-700",
  customer: "bg-gray-100 text-gray-600",
};

export default function UserActivityPage() {
  const { data: summary = [], isLoading: loadingSummary } = useQuery<ActivityUser[]>({
    queryKey: ["users-activity-summary"],
    queryFn: () => api.get("/admin/users/activity-summary").then((r) => r.data),
    refetchInterval: 60000,
  });

  const { data: activeSessions = [], isLoading: loadingSessions } = useQuery<ActiveSession[]>({
    queryKey: ["active-sessions"],
    queryFn: () => api.get("/admin/users/active-sessions").then((r) => r.data),
    refetchInterval: 30000,
  });

  return (
    <AdminLayout>
      <PermissionGuard module="Users">
        <div className="p-6 max-w-6xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">User Activity</h1>
            <p className="text-gray-500 text-sm mt-1">Login history, active sessions, and security overview</p>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs text-gray-500 mb-1">Total Staff</p>
              <p className="text-2xl font-bold text-gray-900">{summary.length}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs text-gray-500 mb-1">Active</p>
              <p className="text-2xl font-bold text-green-600">{summary.filter((u) => u.is_active).length}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs text-gray-500 mb-1">Online Now</p>
              <p className="text-2xl font-bold text-blue-600">{activeSessions.length}</p>
            </div>
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs text-gray-500 mb-1">With Failed Attempts</p>
              <p className="text-2xl font-bold text-red-500">{summary.filter((u) => u.failed_login_count > 0).length}</p>
            </div>
          </div>

          {/* Active sessions */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
            <div className="p-5 border-b flex items-center gap-2">
              <Activity size={18} className="text-green-500" />
              <h2 className="font-semibold text-gray-900">Active Sessions (last 30 min)</h2>
            </div>
            {loadingSessions ? (
              <div className="p-8 flex justify-center">
                <div className="w-6 h-6 border-2 border-gray-200 border-t-primary-600 rounded-full animate-spin" />
              </div>
            ) : activeSessions.length === 0 ? (
              <p className="p-8 text-center text-gray-400 text-sm">No active sessions</p>
            ) : (
              <div className="divide-y divide-gray-50">
                {activeSessions.map((s) => (
                  <div key={s.id} className="px-5 py-3 flex items-center gap-3">
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                      <span className="text-green-700 font-semibold text-xs">{s.full_name[0]}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 text-sm">{s.full_name}</p>
                      <p className="text-xs text-gray-400 truncate">{s.email}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[s.role] ?? "bg-gray-100 text-gray-600"}`}>
                      {s.role}
                    </span>
                    <div className="flex items-center gap-1 text-xs text-gray-400">
                      <Clock size={12} />
                      {timeAgo(s.last_login)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Activity table */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
            <div className="p-5 border-b">
              <h2 className="font-semibold text-gray-900">Staff Activity Summary</h2>
            </div>
            {loadingSummary ? (
              <div className="p-8 flex justify-center">
                <div className="w-6 h-6 border-2 border-gray-200 border-t-primary-600 rounded-full animate-spin" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                      <th className="text-left px-5 py-3">User</th>
                      <th className="text-left px-4 py-3">Role</th>
                      <th className="text-left px-4 py-3">Last Login</th>
                      <th className="text-center px-4 py-3">Failed Attempts</th>
                      <th className="text-center px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.map((user, i) => (
                      <motion.tr
                        key={user.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.03 }}
                        className="border-t border-gray-50 hover:bg-gray-50/50"
                      >
                        <td className="px-5 py-3">
                          <p className="font-medium text-gray-900">{user.full_name}</p>
                          <p className="text-xs text-gray-400">{user.email}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ROLE_COLORS[user.role] ?? "bg-gray-100 text-gray-600"}`}>
                            {user.role}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          <div className="flex items-center gap-1">
                            <Clock size={12} className="text-gray-400" />
                            {timeAgo(user.last_login)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {user.failed_login_count > 0 ? (
                            <span className="flex items-center justify-center gap-1 text-red-500">
                              <AlertTriangle size={14} />
                              {user.failed_login_count}
                            </span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {user.is_active ? (
                            <CheckCircle size={16} className="text-green-500 mx-auto" />
                          ) : (
                            <XCircle size={16} className="text-red-400 mx-auto" />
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
