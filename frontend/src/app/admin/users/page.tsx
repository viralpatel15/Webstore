"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Users, CheckCircle, XCircle, Lock, Unlock,
  AlertTriangle, Clock, ChevronDown, X,
} from "lucide-react";
import toast from "react-hot-toast";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import api from "@/lib/api";

interface UserRow {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  role: string;
  is_active: boolean;
  is_verified: boolean;
  department: string | null;
  designation: string | null;
  last_login: string | null;
  failed_login_count: number;
  locked_until: string | null;
  created_at: string;
  data_scope: string;
}

interface PagedResponse {
  items: UserRow[];
  total: number;
  page: number;
  pages: number;
}

const ROLE_COLORS: Record<string, string> = {
  admin:    "bg-purple-100 text-purple-700",
  sales:    "bg-blue-100 text-blue-700",
  engineer: "bg-green-100 text-green-700",
  customer: "bg-gray-100 text-gray-600",
};

const ROLES = ["admin", "sales", "engineer", "customer"];

function timeAgo(dt: string | null) {
  if (!dt) return "Never";
  const diff = Date.now() - new Date(dt).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function isLocked(user: UserRow) {
  return user.locked_until && new Date(user.locked_until) > new Date();
}

export default function UsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [page, setPage] = useState(1);
  const [confirmUser, setConfirmUser] = useState<{ user: UserRow; action: "disable" | "enable" } | null>(null);

  const params = new URLSearchParams({ page: String(page), size: "30" });
  if (search) params.set("search", search);
  if (roleFilter) params.set("role", roleFilter);
  if (activeFilter) params.set("is_active", activeFilter);

  const { data, isLoading } = useQuery<PagedResponse>({
    queryKey: ["all-users", search, roleFilter, activeFilter, page],
    queryFn: () => api.get(`/admin/users/all?${params}`).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      api.patch(`/admin/users/${id}/set-active`, { is_active }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["all-users"] });
      toast.success(vars.is_active ? "User enabled" : "User disabled");
      setConfirmUser(null);
    },
    onError: (e: { response?: { data?: { detail?: string } } }) =>
      toast.error(e.response?.data?.detail ?? "Failed"),
  });

  const unlockMutation = useMutation({
    mutationFn: (id: number) => api.patch(`/admin/users/${id}/unlock`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-users"] });
      toast.success("Account unlocked");
    },
  });

  const items = data?.items ?? [];

  return (
    <AdminLayout>
      <PermissionGuard module="Users">
        <div className="p-6 max-w-7xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
              <p className="text-gray-500 text-sm mt-1">
                View, enable, and disable user accounts across all roles
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Users size={16} />
              <span>{data?.total ?? 0} users total</span>
            </div>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total", value: data?.total ?? 0, color: "text-gray-900" },
              { label: "Active", value: items.filter((u) => u.is_active).length, color: "text-green-600" },
              { label: "Disabled", value: items.filter((u) => !u.is_active).length, color: "text-red-500" },
              { label: "Locked", value: items.filter(isLocked).length, color: "text-amber-500" },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                <p className="text-xs text-gray-500 mb-1">{label}</p>
                <p className={`text-2xl font-bold ${color}`}>{value}</p>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
            <div className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-[200px] relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search name, email, phone…"
                  className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                />
              </div>

              {/* Role filter */}
              <div className="relative">
                <select
                  value={roleFilter}
                  onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
                  className="appearance-none pl-4 pr-8 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white"
                >
                  <option value="">All roles</option>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
                  ))}
                </select>
                <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>

              {/* Status filter */}
              <div className="relative">
                <select
                  value={activeFilter}
                  onChange={(e) => { setActiveFilter(e.target.value as "" | "true" | "false"); setPage(1); }}
                  className="appearance-none pl-4 pr-8 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white"
                >
                  <option value="">All status</option>
                  <option value="true">Active only</option>
                  <option value="false">Disabled only</option>
                </select>
                <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            {isLoading ? (
              <div className="p-12 flex justify-center">
                <div className="w-7 h-7 border-2 border-gray-200 border-t-primary-600 rounded-full animate-spin" />
              </div>
            ) : items.length === 0 ? (
              <div className="p-12 text-center text-gray-400 text-sm">No users found</div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                        <th className="text-left px-5 py-3">User</th>
                        <th className="text-left px-4 py-3">Role</th>
                        <th className="text-left px-4 py-3">Department</th>
                        <th className="text-left px-4 py-3">Last Login</th>
                        <th className="text-center px-4 py-3">Failed</th>
                        <th className="text-center px-4 py-3">Status</th>
                        <th className="text-center px-4 py-3">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((user, i) => {
                        const locked = isLocked(user);
                        return (
                          <motion.tr
                            key={user.id}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: i * 0.02 }}
                            className="border-t border-gray-50 hover:bg-gray-50/50"
                          >
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold flex-shrink-0 ${
                                  user.is_active ? "bg-primary-100 text-primary-700" : "bg-gray-100 text-gray-400"
                                }`}>
                                  {user.full_name[0]?.toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-medium text-gray-900 truncate">{user.full_name}</p>
                                  <p className="text-xs text-gray-400 truncate">{user.email}</p>
                                  {user.phone && (
                                    <p className="text-xs text-gray-400">{user.phone}</p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${ROLE_COLORS[user.role] ?? "bg-gray-100 text-gray-600"}`}>
                                {user.role}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-500 text-xs">
                              {user.designation && <p className="font-medium text-gray-700">{user.designation}</p>}
                              {user.department && <p>{user.department}</p>}
                              {!user.designation && !user.department && <span className="text-gray-300">—</span>}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1 text-xs text-gray-500">
                                <Clock size={12} />
                                {timeAgo(user.last_login)}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-center">
                              {user.failed_login_count > 0 ? (
                                <span className="flex items-center justify-center gap-1 text-red-500 text-xs">
                                  <AlertTriangle size={12} />
                                  {user.failed_login_count}
                                </span>
                              ) : (
                                <span className="text-gray-300 text-xs">0</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-center">
                              {locked ? (
                                <span className="inline-flex items-center gap-1 text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                                  <Lock size={10} /> Locked
                                </span>
                              ) : user.is_active ? (
                                <span className="inline-flex items-center gap-1 text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                                  <CheckCircle size={10} /> Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs text-red-500 bg-red-50 px-2 py-0.5 rounded-full">
                                  <XCircle size={10} /> Disabled
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-center gap-1">
                                {/* Enable / Disable */}
                                {user.is_active ? (
                                  <button
                                    onClick={() => setConfirmUser({ user, action: "disable" })}
                                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Disable login"
                                  >
                                    <XCircle size={16} />
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => setConfirmUser({ user, action: "enable" })}
                                    className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                    title="Enable login"
                                  >
                                    <CheckCircle size={16} />
                                  </button>
                                )}
                                {/* Unlock */}
                                {locked && (
                                  <button
                                    onClick={() => unlockMutation.mutate(user.id)}
                                    disabled={unlockMutation.isPending}
                                    className="p-1.5 text-amber-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                                    title="Remove lockout"
                                  >
                                    <Unlock size={16} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </motion.tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {(data?.pages ?? 1) > 1 && (
                  <div className="px-5 py-4 border-t border-gray-50 flex items-center justify-between text-sm text-gray-500">
                    <span>Page {page} of {data?.pages}</span>
                    <div className="flex gap-2">
                      <button
                        disabled={page <= 1}
                        onClick={() => setPage((p) => p - 1)}
                        className="px-3 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
                      >
                        Prev
                      </button>
                      <button
                        disabled={page >= (data?.pages ?? 1)}
                        onClick={() => setPage((p) => p + 1)}
                        className="px-3 py-1.5 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Confirm Dialog */}
        <AnimatePresence>
          {confirmUser && (
            <>
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/40 z-50"
                onClick={() => setConfirmUser(null)}
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    confirmUser.action === "disable" ? "bg-red-100" : "bg-green-100"
                  }`}>
                    {confirmUser.action === "disable"
                      ? <XCircle size={20} className="text-red-500" />
                      : <CheckCircle size={20} className="text-green-600" />
                    }
                  </div>
                  <button onClick={() => setConfirmUser(null)} className="p-1 hover:bg-gray-100 rounded-lg">
                    <X size={16} />
                  </button>
                </div>
                <h3 className="font-semibold text-gray-900 mb-1">
                  {confirmUser.action === "disable" ? "Disable account?" : "Enable account?"}
                </h3>
                <p className="text-sm text-gray-500 mb-5">
                  {confirmUser.action === "disable"
                    ? `${confirmUser.user.full_name} will not be able to log in until re-enabled.`
                    : `${confirmUser.user.full_name} will be able to log in again.`
                  }
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setConfirmUser(null)}
                    className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() =>
                      toggleMutation.mutate({
                        id: confirmUser.user.id,
                        is_active: confirmUser.action === "enable",
                      })
                    }
                    disabled={toggleMutation.isPending}
                    className={`flex-1 py-2.5 rounded-xl text-sm text-white font-medium ${
                      confirmUser.action === "disable"
                        ? "bg-red-500 hover:bg-red-600"
                        : "bg-green-600 hover:bg-green-700"
                    }`}
                  >
                    {toggleMutation.isPending ? "Saving…" : confirmUser.action === "disable" ? "Disable" : "Enable"}
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </PermissionGuard>
    </AdminLayout>
  );
}
