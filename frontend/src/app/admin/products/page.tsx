"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { Plus, Search, Edit2, Trash2, Star, Eye } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import { ProductFormModal } from "@/components/admin/ProductFormModal";
import api from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import toast from "react-hot-toast";

interface Product {
  id: number;
  name: string;
  slug: string;
  price: number;
  sale_price?: number;
  stock_status: string;
  stock_quantity?: number;
  is_featured: boolean;
  is_active: boolean;
  is_published?: boolean;
  views: number;
  primary_image?: string;
  category?: { name: string };
  brand?: { name: string };
}

const STOCK_COLORS: Record<string, string> = {
  in_stock: "bg-green-100 text-green-700",
  pre_order: "bg-amber-100 text-amber-700",
  out_of_stock: "bg-red-100 text-red-700",
};

export default function AdminProductsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["admin-products", search, page],
    queryFn: () => api.get("/products/admin-list", { params: { search: search || undefined, page, size: 20 } }).then((r) => r.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/products/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-products"] }); toast.success("Product deleted"); },
    onError: () => toast.error("Failed to delete"),
  });

  const openCreate = () => { setEditingId(null); setModalOpen(true); };
  const openEdit = (p: Product) => { setEditingId(p.id); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditingId(null); };

  return (
    <AdminLayout><PermissionGuard module="Products">
      <div className="p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-heading font-bold text-gray-900">Products</h1>
            <p className="text-gray-500 text-sm">{data?.total ?? 0} products total</p>
          </div>
          <button
            onClick={openCreate}
            className="btn-primary flex items-center justify-center gap-2 py-2.5 px-5 w-full sm:w-auto"
          >
            <Plus size={18} /> Add Product
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-6 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search products..."
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
          />
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Product</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Category</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Price</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Stock</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Views</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Status</th>
                  <th className="px-5 py-3 text-left font-semibold text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {isLoading
                  ? [...Array(8)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-48" /></td>
                        <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-24" /></td>
                        <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-20" /></td>
                        <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-16" /></td>
                        <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-12" /></td>
                        <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-16" /></td>
                        <td className="px-5 py-4"><div className="h-4 bg-gray-200 rounded w-20" /></td>
                      </tr>
                    ))
                  : data?.items?.map((p: Product) => (
                      <motion.tr key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="relative w-10 h-10 bg-gray-100 rounded-xl overflow-hidden shrink-0">
                              {p.primary_image ? (
                                <Image src={p.primary_image} alt={p.name} fill sizes="40px" className="object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-lg">🛁</div>
                              )}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-800 line-clamp-1">{p.name}</p>
                              {p.is_featured && <span className="text-xs text-amber-500 flex items-center gap-0.5"><Star size={10} fill="currentColor" /> Featured</span>}
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-gray-500">{p.category?.name || "—"}</td>
                        <td className="px-5 py-4">
                          <div>
                            <span className="font-semibold text-gray-900">{formatCurrency(p.sale_price ?? p.price)}</span>
                            {p.sale_price && <span className="text-xs text-gray-400 line-through ml-1">{formatCurrency(p.price)}</span>}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className={`text-xs font-medium px-2 py-1 rounded-full ${STOCK_COLORS[p.stock_status] || "bg-gray-100 text-gray-600"}`}>
                            {p.stock_status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-gray-500 flex items-center gap-1"><Eye size={12} /> {p.views}</td>
                        <td className="px-5 py-4">
                          <div className="flex flex-col gap-1">
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full w-fit ${p.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                              {p.is_active ? "Active" : "Inactive"}
                            </span>
                            <span className={`text-xs font-medium px-2 py-0.5 rounded-full w-fit ${p.is_published ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-600"}`}>
                              {p.is_published ? "Published" : "Draft"}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => openEdit(p)}
                              className="w-8 h-8 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center transition-colors"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              onClick={() => { if (confirm("Delete this product?")) deleteMutation.mutate(p.id); }}
                              className="w-8 h-8 bg-red-50 hover:bg-red-100 text-red-500 rounded-lg flex items-center justify-center transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
              </tbody>
            </table>
          </div>

          {data && data.pages > 1 && (
            <div className="p-5 border-t border-gray-50 flex justify-center gap-2">
              {Array.from({ length: data.pages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`w-9 h-9 rounded-lg text-sm font-medium ${p === page ? "bg-primary-600 text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"}`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {modalOpen && (
          <ProductFormModal
            key={editingId ?? "new"}
            productId={editingId}
            onClose={closeModal}
          />
        )}
      </AnimatePresence>
    </PermissionGuard></AdminLayout>
  );
}
