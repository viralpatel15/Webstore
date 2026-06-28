"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { X, Package, Globe, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import type { ProductOption } from "./ProductPicker";

interface Category {
  id: number;
  name: string;
}

interface Props {
  initialName?: string;
  onClose: () => void;
  onCreated: (product: ProductOption) => void;
}

export function CreateProductModal({ initialName = "", onClose, onCreated }: Props) {
  const qc = useQueryClient();

  const [form, setForm] = useState({
    name: initialName,
    sku: "",
    price: "",
    sale_price: "",
    short_description: "",
    category_id: "",
    is_published: false,
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: () => api.get("/products/categories").then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });

  const set = (field: keyof typeof form, value: string | boolean) =>
    setForm((f) => ({ ...f, [field]: value }));

  const create = useMutation({
    mutationFn: () => {
      if (!form.name.trim()) throw new Error("Name is required");
      const price = parseFloat(form.price);
      if (!price || price <= 0) throw new Error("Price must be greater than 0");

      return api.post("/products/quick-create", {
        name: form.name.trim(),
        slug: "",                        // backend auto-generates
        sku: form.sku.trim() || null,
        price,
        sale_price: form.sale_price ? parseFloat(form.sale_price) : null,
        short_description: form.short_description.trim() || null,
        category_id: form.category_id ? parseInt(form.category_id) : null,
        is_published: form.is_published,
      }).then((r) => r.data);
    },
    onSuccess: (product: any) => {
      // Invalidate picker cache so the new item shows up immediately
      qc.invalidateQueries({ queryKey: ["product-picker-list"] });
      toast.success(`"${product.name}" created`);
      onCreated({
        id: product.id,
        name: product.name,
        sku: product.sku,
        price: product.price,
        sale_price: product.sale_price,
        short_description: product.short_description ?? null,
        category: product.category ?? null,
      });
    },
    onError: (err: any) => {
      const msg = err?.message || err?.response?.data?.detail || "Failed to create product";
      toast.error(typeof msg === "string" ? msg : "Failed to create product");
    },
  });

  return (
    <div className="fixed inset-0 z-[99998] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center">
              <Package size={15} className="text-primary-700" />
            </div>
            <h2 className="font-semibold text-gray-800">Create New Product</h2>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <div className="px-6 py-5 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Product Name <span className="text-red-500">*</span>
            </label>
            <input
              autoFocus
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Jacuzzi J-235 Whirlpool Bath"
              className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-400"
            />
          </div>

          {/* SKU + Category row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">SKU / Code</label>
              <input
                value={form.sku}
                onChange={(e) => set("sku", e.target.value)}
                placeholder="e.g. JCZ-235"
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
              <select
                value={form.category_id}
                onChange={(e) => set("category_id", e.target.value)}
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white"
              >
                <option value="">— None —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Price + Sale Price row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                MRP / Price (₹) <span className="text-red-500">*</span>
              </label>
              <input
                type="number" min={0} step={0.01}
                value={form.price}
                onChange={(e) => set("price", e.target.value)}
                placeholder="0.00"
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Sale Price (₹)</label>
              <input
                type="number" min={0} step={0.01}
                value={form.sale_price}
                onChange={(e) => set("sale_price", e.target.value)}
                placeholder="Optional"
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-400"
              />
            </div>
          </div>

          {/* Short description */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Short Description</label>
            <textarea
              value={form.short_description}
              onChange={(e) => set("short_description", e.target.value)}
              rows={2}
              placeholder="Brief product description"
              className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none"
            />
          </div>

          {/* Publish toggle */}
          <label className="flex items-start gap-3 p-3 rounded-xl border border-gray-200 hover:border-primary-300 cursor-pointer transition-colors">
            <div className="mt-0.5">
              <input
                type="checkbox"
                checked={form.is_published}
                onChange={(e) => set("is_published", e.target.checked)}
                className="w-4 h-4 rounded accent-primary-600"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                {form.is_published
                  ? <Globe size={13} className="text-green-600" />
                  : <EyeOff size={13} className="text-gray-400" />}
                <span className="text-sm font-medium text-gray-700">
                  {form.is_published ? "Published — visible on website" : "Unpublished — internal / billing only"}
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                Unpublished items are available for quotations but won&apos;t appear in the online store.
              </p>
            </div>
          </label>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={create.isPending}
            onClick={() => create.mutate()}
            className="px-5 py-2 text-sm bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-xl disabled:opacity-50 transition-colors"
          >
            {create.isPending ? "Saving…" : "Create & Select"}
          </button>
        </div>
      </div>
    </div>
  );
}
