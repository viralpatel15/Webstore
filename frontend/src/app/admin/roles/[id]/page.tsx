"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, Save, Shield } from "lucide-react";
import toast from "react-hot-toast";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import api from "@/lib/api";

const MODULES = [
  "Dashboard", "Products", "Categories", "Customers", "Inquiries",
  "Quotations", "Orders", "Services", "Payments", "Reports",
  "Settings", "Users", "Roles", "Integrations",
];

const ACTIONS = ["view", "create", "edit", "delete", "approve", "export", "print", "share"] as const;
type Action = typeof ACTIONS[number];

interface PermissionMatrix {
  module: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_approve: boolean;
  can_export: boolean;
  can_print: boolean;
  can_share: boolean;
}

interface Role {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  is_system: boolean;
  permissions: PermissionMatrix[];
}

type PermMap = Record<string, Record<Action, boolean>>;

function buildPermMap(permissions: PermissionMatrix[]): PermMap {
  const map: PermMap = {};
  for (const m of MODULES) {
    const found = permissions.find((p) => p.module === m);
    map[m] = {
      view: found?.can_view ?? false,
      create: found?.can_create ?? false,
      edit: found?.can_edit ?? false,
      delete: found?.can_delete ?? false,
      approve: found?.can_approve ?? false,
      export: found?.can_export ?? false,
      print: found?.can_print ?? false,
      share: found?.can_share ?? false,
    };
  }
  return map;
}

export default function RoleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [permMap, setPermMap] = useState<PermMap>({});
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const { data: role, isLoading } = useQuery<Role>({
    queryKey: ["role", id],
    queryFn: () => api.get(`/roles/${id}`).then((r) => r.data),
  });

  useEffect(() => {
    if (role) {
      setName(role.name);
      setDescription(role.description ?? "");
      setPermMap(buildPermMap(role.permissions));
    }
  }, [role]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      await api.put(`/roles/${id}`, { name, description });
      const perms = MODULES.map((m) => ({
        module: m,
        can_view: permMap[m]?.view ?? false,
        can_create: permMap[m]?.create ?? false,
        can_edit: permMap[m]?.edit ?? false,
        can_delete: permMap[m]?.delete ?? false,
        can_approve: permMap[m]?.approve ?? false,
        can_export: permMap[m]?.export ?? false,
        can_print: permMap[m]?.print ?? false,
        can_share: permMap[m]?.share ?? false,
      }));
      await api.put(`/roles/${id}/permissions`, perms);
    },
    onSuccess: () => toast.success("Role saved"),
    onError: (e: { response?: { data?: { detail?: string } } }) =>
      toast.error(e.response?.data?.detail ?? "Failed to save"),
  });

  const toggle = (module: string, action: Action) => {
    setPermMap((prev) => ({
      ...prev,
      [module]: { ...prev[module], [action]: !prev[module]?.[action] },
    }));
  };

  const toggleRow = (module: string, val: boolean) => {
    setPermMap((prev) => ({
      ...prev,
      [module]: Object.fromEntries(ACTIONS.map((a) => [a, val])) as Record<Action, boolean>,
    }));
  };

  const toggleCol = (action: Action, val: boolean) => {
    setPermMap((prev) => {
      const next = { ...prev };
      for (const m of MODULES) next[m] = { ...next[m], [action]: val };
      return next;
    });
  };

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex justify-center items-center min-h-[60vh]">
          <div className="w-8 h-8 border-2 border-gray-200 border-t-primary-600 rounded-full animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <PermissionGuard module="Roles" action="edit">
        <div className="p-6 max-w-6xl mx-auto">
          <div className="flex items-center gap-4 mb-6">
            <button onClick={() => router.back()} className="p-2 hover:bg-gray-100 rounded-lg text-gray-500">
              <ArrowLeft size={18} />
            </button>
            <div className="flex items-center gap-3 flex-1">
              <Shield size={22} className="text-primary-600" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">{role?.name}</h1>
                {role?.is_system && <span className="text-xs text-gray-400">System role</span>}
              </div>
            </div>
            <button
              onClick={() => updateMutation.mutate()}
              disabled={updateMutation.isPending}
              className="btn-primary flex items-center gap-2"
            >
              <Save size={16} />
              {updateMutation.isPending ? "Saving…" : "Save Changes"}
            </button>
          </div>

          {/* Role info */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={role?.is_system}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-400 disabled:bg-gray-50 disabled:text-gray-400"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-400"
              />
            </div>
          </div>

          {/* Permission matrix */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="p-5 border-b">
              <h2 className="font-semibold text-gray-900">Module Permissions</h2>
              <p className="text-sm text-gray-500 mt-0.5">Click column headers to toggle all, row checkboxes to toggle a module</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left px-5 py-3 font-medium text-gray-600 min-w-[140px]">Module</th>
                    {ACTIONS.map((action) => (
                      <th key={action} className="px-3 py-3 font-medium text-gray-600 text-center capitalize">
                        <button
                          className="hover:text-primary-600 transition-colors"
                          onClick={() => {
                            const allOn = MODULES.every((m) => permMap[m]?.[action]);
                            toggleCol(action, !allOn);
                          }}
                          title={`Toggle all ${action}`}
                        >
                          {action}
                        </button>
                      </th>
                    ))}
                    <th className="px-3 py-3 font-medium text-gray-600 text-center">All</th>
                  </tr>
                </thead>
                <tbody>
                  {MODULES.map((module, i) => {
                    const row = permMap[module] ?? {} as Record<Action, boolean>;
                    const allChecked = ACTIONS.every((a) => row[a]);
                    return (
                      <motion.tr
                        key={module}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.02 }}
                        className="border-t border-gray-50 hover:bg-gray-50/50"
                      >
                        <td className="px-5 py-3 font-medium text-gray-700">{module}</td>
                        {ACTIONS.map((action) => (
                          <td key={action} className="px-3 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={row[action] ?? false}
                              onChange={() => toggle(module, action)}
                              className="w-4 h-4 accent-primary-600 cursor-pointer"
                            />
                          </td>
                        ))}
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={allChecked}
                            onChange={() => toggleRow(module, !allChecked)}
                            className="w-4 h-4 accent-amber-500 cursor-pointer"
                          />
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </PermissionGuard>
    </AdminLayout>
  );
}
