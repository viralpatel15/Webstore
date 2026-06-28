"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Shield, Trash2, Edit2, Users, X } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import api from "@/lib/api";

interface Role {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  is_system: boolean;
  user_count: number;
}

export default function RolesPage() {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");

  const { data: roles = [], isLoading } = useQuery<Role[]>({
    queryKey: ["roles"],
    queryFn: () => api.get("/roles").then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (body: { name: string; description: string }) => api.post("/roles", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["roles"] });
      setShowCreate(false);
      setNewName("");
      setNewDesc("");
      toast.success("Role created");
    },
    onError: (e: { response?: { data?: { detail?: string } } }) =>
      toast.error(e.response?.data?.detail ?? "Failed to create role"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/roles/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["roles"] }); toast.success("Role deleted"); },
    onError: (e: { response?: { data?: { detail?: string } } }) =>
      toast.error(e.response?.data?.detail ?? "Failed to delete role"),
  });

  return (
    <AdminLayout>
      <PermissionGuard module="Roles">
        <div className="p-6 max-w-5xl mx-auto">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Roles & Permissions</h1>
              <p className="text-gray-500 text-sm mt-1">Manage roles and their module-level access</p>
            </div>
            <button
              onClick={() => setShowCreate(true)}
              className="btn-primary flex items-center gap-2"
            >
              <Plus size={16} /> Create Role
            </button>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-20">
              <div className="w-8 h-8 border-2 border-gray-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : (
            <div className="grid gap-4">
              {roles.map((role) => (
                <motion.div
                  key={role.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex items-center gap-4"
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${role.is_system ? "bg-primary-100" : "bg-amber-100"}`}>
                    <Shield size={20} className={role.is_system ? "text-primary-600" : "text-amber-600"} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900">{role.name}</h3>
                      {role.is_system && (
                        <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">System</span>
                      )}
                    </div>
                    {role.description && <p className="text-sm text-gray-500 truncate">{role.description}</p>}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-500 mr-4">
                    <Users size={14} />
                    <span>{role.user_count} users</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/admin/roles/${role.id}`}
                      className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                      title="Edit permissions"
                    >
                      <Edit2 size={16} />
                    </Link>
                    {!role.is_system && (
                      <button
                        onClick={() => {
                          if (confirm(`Delete role "${role.name}"?`)) deleteMutation.mutate(role.id);
                        }}
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete role"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Create Role Drawer */}
        <AnimatePresence>
          {showCreate && (
            <>
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => setShowCreate(false)}
                className="fixed inset-0 bg-black/40 z-40"
              />
              <motion.div
                initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
                transition={{ type: "tween", duration: 0.3 }}
                className="fixed right-0 top-0 bottom-0 w-full max-w-md bg-white z-50 shadow-2xl flex flex-col"
              >
                <div className="flex items-center justify-between p-6 border-b">
                  <h2 className="text-lg font-semibold">Create New Role</h2>
                  <button onClick={() => setShowCreate(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                    <X size={18} />
                  </button>
                </div>
                <div className="p-6 flex-1 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Role Name *</label>
                    <input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. Sales Manager"
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                    <textarea
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      placeholder="What does this role do?"
                      rows={3}
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none"
                    />
                  </div>
                  <p className="text-xs text-gray-400">After creating, click Edit to configure module permissions.</p>
                </div>
                <div className="p-6 border-t">
                  <button
                    onClick={() => createMutation.mutate({ name: newName.trim(), description: newDesc.trim() })}
                    disabled={!newName.trim() || createMutation.isPending}
                    className="btn-primary w-full py-3 flex items-center justify-center gap-2"
                  >
                    {createMutation.isPending ? "Creating…" : "Create Role"}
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
