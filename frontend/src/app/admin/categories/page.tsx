"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Edit2, Trash2, X, Tag, Layers } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import api from "@/lib/api";
import toast from "react-hot-toast";

interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string;
  is_active: boolean;
}

interface Brand {
  id: number;
  name: string;
  slug: string;
  description?: string;
  is_active: boolean;
}

interface FormState {
  name: string;
  description: string;
}

const EMPTY_FORM: FormState = { name: "", description: "" };

// ── Reusable drawer ────────────────────────────────────────────────────────────
function ItemDrawer({
  title,
  value,
  onChange,
  onSave,
  onClose,
  saving,
}: {
  title: string;
  value: FormState;
  onChange: (v: FormState) => void;
  onSave: () => void;
  onClose: () => void;
  saving: boolean;
}) {
  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/40 z-40"
        onClick={onClose}
      />
      <motion.div
        initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
        transition={{ type: "tween", duration: 0.25 }}
        className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl z-50 flex flex-col"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-gray-100"><X size={20} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name <span className="text-red-500">*</span></label>
            <input
              value={value.name}
              onChange={(e) => onChange({ ...value, name: e.target.value })}
              placeholder="e.g. Shower Systems"
              className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={value.description}
              onChange={(e) => onChange({ ...value, description: e.target.value })}
              rows={3}
              placeholder="Optional short description"
              className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50">
            Cancel
          </button>
          <button
            onClick={onSave}
            disabled={saving || !value.name.trim()}
            className="flex-1 btn-primary py-2.5 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </motion.div>
    </>
  );
}

// ── Section component (shared for Categories and Brands) ──────────────────────
function Section<T extends Category | Brand>({
  title,
  icon: Icon,
  items,
  isLoading,
  onAdd,
  onEdit,
  onDelete,
}: {
  title: string;
  icon: React.ElementType;
  items: T[] | undefined;
  isLoading: boolean;
  onAdd: () => void;
  onEdit: (item: T) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <h2 className="font-semibold text-gray-800 flex items-center gap-2">
          <Icon size={18} className="text-primary-600" /> {title}
          <span className="text-sm text-gray-400 font-normal">({items?.length ?? 0})</span>
        </h2>
        <button onClick={onAdd} className="btn-primary flex items-center gap-1.5 py-2 px-4 text-sm">
          <Plus size={15} /> Add
        </button>
      </div>

      {isLoading ? (
        <div className="p-6 space-y-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-10 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : !items?.length ? (
        <div className="p-10 text-center text-gray-400 text-sm">No {title.toLowerCase()} yet. Add one above.</div>
      ) : (
        <ul className="divide-y divide-gray-50">
          {items.map((item) => (
            <motion.li
              key={item.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center justify-between px-6 py-3.5 hover:bg-gray-50/60 transition-colors"
            >
              <div>
                <p className="font-medium text-gray-800 text-sm">{item.name}</p>
                {item.description && <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{item.description}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-4">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${item.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                  {item.is_active ? "Active" : "Inactive"}
                </span>
                <button
                  onClick={() => onEdit(item)}
                  className="w-8 h-8 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center"
                >
                  <Edit2 size={13} />
                </button>
                <button
                  onClick={() => onDelete(item.id)}
                  className="w-8 h-8 bg-red-50 hover:bg-red-100 text-red-500 rounded-lg flex items-center justify-center"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function CategoriesPage() {
  const qc = useQueryClient();

  // drawer state
  const [drawer, setDrawer] = useState<{ type: "category" | "brand"; id: number | null } | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const { data: categories, isLoading: catLoading } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: () => api.get("/products/categories").then((r) => r.data),
  });

  const { data: brands, isLoading: brandLoading } = useQuery<Brand[]>({
    queryKey: ["brands"],
    queryFn: () => api.get("/products/brands").then((r) => r.data),
  });

  const openDrawer = (type: "category" | "brand", item?: Category | Brand) => {
    setForm(item ? { name: item.name, description: item.description ?? "" } : EMPTY_FORM);
    setDrawer({ type, id: item?.id ?? null });
  };
  const closeDrawer = () => setDrawer(null);

  // ── Category mutations ────────────────────────────────────────────────────
  const saveCategory = useMutation({
    mutationFn: (data: FormState) =>
      drawer?.id
        ? api.patch(`/products/categories/${drawer.id}`, data)
        : api.post("/products/categories", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      toast.success(drawer?.id ? "Category updated" : "Category created");
      closeDrawer();
    },
    onError: () => toast.error("Failed to save category"),
  });

  const deleteCategory = useMutation({
    mutationFn: (id: number) => api.delete(`/products/categories/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["categories"] }); toast.success("Category deleted"); },
    onError: () => toast.error("Cannot delete — category may have products assigned"),
  });

  // ── Brand mutations ───────────────────────────────────────────────────────
  const saveBrand = useMutation({
    mutationFn: (data: FormState) =>
      drawer?.id
        ? api.patch(`/products/brands/${drawer.id}`, data)
        : api.post("/products/brands", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brands"] });
      toast.success(drawer?.id ? "Brand updated" : "Brand created");
      closeDrawer();
    },
    onError: () => toast.error("Failed to save brand"),
  });

  const deleteBrand = useMutation({
    mutationFn: (id: number) => api.delete(`/products/brands/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["brands"] }); toast.success("Brand deleted"); },
    onError: () => toast.error("Cannot delete — brand may have products assigned"),
  });

  const handleSave = () => {
    if (!drawer) return;
    drawer.type === "category" ? saveCategory.mutate(form) : saveBrand.mutate(form);
  };

  const handleDelete = (type: "category" | "brand", id: number) => {
    if (!confirm(`Delete this ${type}? Products assigned to it will lose this ${type}.`)) return;
    type === "category" ? deleteCategory.mutate(id) : deleteBrand.mutate(id);
  };

  const saving = saveCategory.isPending || saveBrand.isPending;

  return (
    <AdminLayout>
      <PermissionGuard module="Products">
        <div className="p-4 sm:p-6">
          <div className="mb-6">
            <h1 className="text-2xl font-heading font-bold text-gray-900">Categories & Brands</h1>
            <p className="text-gray-500 text-sm">Manage product categories and brands shown on the storefront</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Section
              title="Categories"
              icon={Layers}
              items={categories}
              isLoading={catLoading}
              onAdd={() => openDrawer("category")}
              onEdit={(item) => openDrawer("category", item)}
              onDelete={(id) => handleDelete("category", id)}
            />
            <Section
              title="Brands"
              icon={Tag}
              items={brands}
              isLoading={brandLoading}
              onAdd={() => openDrawer("brand")}
              onEdit={(item) => openDrawer("brand", item)}
              onDelete={(id) => handleDelete("brand", id)}
            />
          </div>
        </div>

        <AnimatePresence>
          {drawer && (
            <ItemDrawer
              title={`${drawer.id ? "Edit" : "Add"} ${drawer.type === "category" ? "Category" : "Brand"}`}
              value={form}
              onChange={setForm}
              onSave={handleSave}
              onClose={closeDrawer}
              saving={saving}
            />
          )}
        </AnimatePresence>
      </PermissionGuard>
    </AdminLayout>
  );
}
