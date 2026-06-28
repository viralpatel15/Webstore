"use client";

import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import Image from "next/image";
import { X, Plus, Trash2, Star, Upload, Loader2, GripVertical } from "lucide-react";
import api from "@/lib/api";
import toast from "react-hot-toast";
import { RichTextEditor } from "./RichTextEditor";

// ── Types ───────────────────────────────────────────────────────────────────

interface ProductImage {
  id: number;
  url: string;
  is_primary: boolean;
}

interface VariantAttr {
  key: string;
  value: string;
}

interface VariantState {
  name: string;
  sku: string;
  price: string;
  stock_quantity: string;
  attrs: VariantAttr[];
}

interface SpecRow {
  key: string;
  value: string;
}

interface FullProduct {
  id: number;
  name: string;
  slug: string;
  sku?: string;
  description?: string;
  short_description?: string;
  price: number;
  sale_price?: number;
  category_id?: number;
  brand_id?: number;
  stock_status: string;
  stock_quantity: number;
  is_featured: boolean;
  is_active: boolean;
  is_published?: boolean;
  specifications?: Record<string, unknown>;
  tags?: string[];
  warranty?: string;
  video_url?: string;
  weight?: number;
  images?: ProductImage[];
  variants?: { name: string; sku?: string; price: number; stock_quantity: number; attributes?: Record<string, unknown> }[];
}

const STOCK_OPTIONS = [
  { value: "in_stock", label: "In stock" },
  { value: "out_of_stock", label: "Out of stock" },
  { value: "pre_order", label: "Pre-order" },
];

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const INPUT = "w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-400";
const LABEL = "block text-sm font-medium text-gray-700 mb-1";

// ── Component ─────────────────────────────────────────────────────────────────

export function ProductFormModal({
  productId,
  onClose,
}: {
  productId: number | null; // null = create mode
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const isEdit = productId !== null;
  // The id we have a server record for (set after first create so images can upload)
  const [savedId, setSavedId] = useState<number | null>(productId);

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [shortDesc, setShortDesc] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [brandId, setBrandId] = useState<string>("");
  const [stockStatus, setStockStatus] = useState("in_stock");
  const [stockQty, setStockQty] = useState("0");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [isPublished, setIsPublished] = useState(false);
  const [warranty, setWarranty] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [weight, setWeight] = useState("");
  const [tags, setTags] = useState("");
  const [specs, setSpecs] = useState<SpecRow[]>([]);
  const [variants, setVariants] = useState<VariantState[]>([]);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: () => api.get("/products/categories").then((r) => r.data) });
  const { data: brands } = useQuery({ queryKey: ["brands"], queryFn: () => api.get("/products/brands").then((r) => r.data) });

  // Load existing product for editing
  const { data: existing, isLoading: loadingProduct } = useQuery<FullProduct>({
    queryKey: ["admin-product", productId],
    queryFn: () => api.get(`/products/id/${productId}`).then((r) => r.data),
    enabled: isEdit,
    refetchOnMount: "always",
  });

  useEffect(() => {
    if (!existing) return;
    setName(existing.name || "");
    setSku(existing.sku || "");
    setShortDesc(existing.short_description || "");
    setDescription(existing.description || "");
    setPrice(String(existing.price ?? ""));
    setSalePrice(existing.sale_price != null ? String(existing.sale_price) : "");
    setCategoryId(existing.category_id != null ? String(existing.category_id) : "");
    setBrandId(existing.brand_id != null ? String(existing.brand_id) : "");
    setStockStatus(existing.stock_status || "in_stock");
    setStockQty(String(existing.stock_quantity ?? 0));
    setIsFeatured(existing.is_featured);
    setIsActive(existing.is_active);
    setIsPublished(existing.is_published ?? false);
    setWarranty(existing.warranty || "");
    setVideoUrl(existing.video_url || "");
    setWeight(existing.weight != null ? String(existing.weight) : "");
    setTags((existing.tags || []).join(", "));
    setSpecs(Object.entries(existing.specifications || {}).map(([key, value]) => ({ key, value: String(value) })));
    setImages(existing.images || []);
    setVariants(
      (existing.variants || []).map((v) => ({
        name: v.name,
        sku: v.sku || "",
        price: String(v.price),
        stock_quantity: String(v.stock_quantity),
        attrs: Object.entries(v.attributes || {}).map(([key, value]) => ({ key, value: String(value) })),
      }))
    );
  }, [existing]);

  // ── Build payload ──────────────────────────────────────────────────────────

  const buildPayload = () => {
    const specifications: Record<string, string> = {};
    specs.forEach((s) => { if (s.key.trim()) specifications[s.key.trim()] = s.value; });

    const variantPayload = variants
      .filter((v) => v.name.trim())
      .map((v) => {
        const attributes: Record<string, string> = {};
        v.attrs.forEach((a) => { if (a.key.trim()) attributes[a.key.trim()] = a.value; });
        return {
          name: v.name.trim(),
          sku: v.sku.trim() || null,
          price: parseFloat(v.price || "0") || 0,
          stock_quantity: parseInt(v.stock_quantity || "0", 10) || 0,
          attributes: Object.keys(attributes).length ? attributes : null,
        };
      });

    return {
      name: name.trim(),
      sku: sku.trim() || null,
      short_description: shortDesc.trim() || null,
      description: description || null,
      price: parseFloat(price || "0") || 0,
      sale_price: salePrice.trim() === "" ? null : parseFloat(salePrice),
      category_id: categoryId ? Number(categoryId) : null,
      brand_id: brandId ? Number(brandId) : null,
      stock_status: stockStatus,
      stock_quantity: parseInt(stockQty || "0", 10) || 0,
      is_featured: isFeatured,
      is_published: isPublished,
      is_active: isActive,
      warranty: warranty.trim() || null,
      video_url: videoUrl.trim() || null,
      weight: weight.trim() === "" ? null : parseFloat(weight),
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      specifications: Object.keys(specifications).length ? specifications : null,
      variants: variantPayload,
    };
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = buildPayload();
      if (savedId !== null) {
        return api.patch(`/products/${savedId}`, payload).then((r) => r.data);
      }
      return api.post("/products", { ...payload, slug: slugify(name) }).then((r) => r.data);
    },
    onSuccess: (data: FullProduct) => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      // Keep the editor's single-product cache fresh so reopening shows the latest data
      qc.setQueryData(["admin-product", data.id], data);
      qc.invalidateQueries({ queryKey: ["admin-product", data.id] });
      // Refresh the public product detail page (keyed by slug)
      if (data.slug) qc.invalidateQueries({ queryKey: ["product", data.slug] });
      if (savedId === null) {
        // Newly created — keep modal open so user can add images
        setSavedId(data.id);
        setImages(data.images || []);
        toast.success("Product created — you can now add images");
      } else {
        toast.success("Product saved");
        onClose();
      }
    },
    onError: (e: any) => {
      const detail = e?.response?.data?.detail;
      toast.error(detail ? `Save failed: ${detail}` : "Failed to save product");
      console.error("Product save error:", e?.response?.data ?? e);
    },
  });

  const handleSave = () => {
    if (!name.trim()) return toast.error("Name is required");
    if (price.trim() === "" || isNaN(parseFloat(price))) return toast.error("Valid price is required");
    saveMutation.mutate();
  };

  // ── Image handling ───────────────────────────────────────────────────────────

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (savedId === null) {
      toast.error("Save the product first, then add images");
      return;
    }
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const { data } = await api.post(`/products/${savedId}/images`, fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setImages((prev) => {
          const next = data.is_primary ? prev.map((i) => ({ ...i, is_primary: false })) : prev;
          return [...next, { id: data.id, url: data.url, is_primary: data.is_primary }];
        });
      }
      qc.invalidateQueries({ queryKey: ["admin-products"] });
    } catch {
      toast.error("Image upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const setPrimary = async (imageId: number) => {
    if (savedId === null) return;
    setImages((prev) => prev.map((i) => ({ ...i, is_primary: i.id === imageId })));
    try {
      await api.patch(`/products/${savedId}/images/${imageId}/primary`);
      qc.invalidateQueries({ queryKey: ["admin-products"] });
    } catch {
      toast.error("Failed to set primary image");
    }
  };

  const deleteImage = async (imageId: number) => {
    if (savedId === null) return;
    try {
      await api.delete(`/products/${savedId}/images/${imageId}`);
      setImages((prev) => prev.filter((i) => i.id !== imageId));
      qc.invalidateQueries({ queryKey: ["admin-products"] });
    } catch {
      toast.error("Failed to delete image");
    }
  };

  // ── Variant helpers ──────────────────────────────────────────────────────────

  const addVariant = () =>
    setVariants((v) => [...v, { name: "", sku: "", price: price || "0", stock_quantity: "0", attrs: [{ key: "Color", value: "" }] }]);
  const updateVariant = (i: number, patch: Partial<VariantState>) =>
    setVariants((v) => v.map((item, idx) => (idx === i ? { ...item, ...patch } : item)));
  const removeVariant = (i: number) => setVariants((v) => v.filter((_, idx) => idx !== i));
  const addVariantAttr = (vi: number) =>
    setVariants((v) => v.map((item, idx) => (idx === vi ? { ...item, attrs: [...item.attrs, { key: "", value: "" }] } : item)));
  const updateVariantAttr = (vi: number, ai: number, patch: Partial<VariantAttr>) =>
    setVariants((v) =>
      v.map((item, idx) =>
        idx === vi ? { ...item, attrs: item.attrs.map((a, j) => (j === ai ? { ...a, ...patch } : a)) } : item
      )
    );
  const removeVariantAttr = (vi: number, ai: number) =>
    setVariants((v) => v.map((item, idx) => (idx === vi ? { ...item, attrs: item.attrs.filter((_, j) => j !== ai) } : item)));

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 12 }}
        className="bg-white rounded-2xl shadow-xl w-full max-w-3xl my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white rounded-t-2xl">
          <h2 className="text-lg font-heading font-bold text-gray-900">
            {isEdit ? "Edit Product" : savedId ? "Add Product — Images & Variants" : "Add Product"}
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-500">
            <X size={18} />
          </button>
        </div>

        {loadingProduct ? (
          <div className="p-10 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
        ) : (
          <div className="p-6 space-y-8">
            {/* ── Basic info ── */}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Basic Info</h3>
              <div>
                <label className={LABEL}>Name *</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className={INPUT} placeholder="Product name" />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL}>SKU</label>
                  <input value={sku} onChange={(e) => setSku(e.target.value)} className={INPUT} placeholder="Optional" />
                </div>
                <div>
                  <label className={LABEL}>Tags (comma separated)</label>
                  <input value={tags} onChange={(e) => setTags(e.target.value)} className={INPUT} placeholder="luxury, modern" />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL}>Category</label>
                  <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={INPUT}>
                    <option value="">— None —</option>
                    {categories?.map((c: { id: number; name: string }) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className={LABEL}>Brand</label>
                  <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className={INPUT}>
                    <option value="">— None —</option>
                    {brands?.map((b: { id: number; name: string }) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className={LABEL}>Short description</label>
                <textarea value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} rows={2} className={INPUT} placeholder="One-line summary shown near the price" />
              </div>
              <div>
                <label className={LABEL}>Full description</label>
                <RichTextEditor value={description} onChange={setDescription} placeholder="Describe the product in detail…" />
              </div>
            </section>

            {/* ── Pricing & stock ── */}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Pricing & Stock</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL}>Price *</label>
                  <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className={INPUT} placeholder="0.00" />
                </div>
                <div>
                  <label className={LABEL}>Sale price</label>
                  <input type="number" step="0.01" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} className={INPUT} placeholder="Optional" />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className={LABEL}>Stock status</label>
                  <select value={stockStatus} onChange={(e) => setStockStatus(e.target.value)} className={INPUT}>
                    {STOCK_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={LABEL}>Stock quantity</label>
                  <input type="number" value={stockQty} onChange={(e) => setStockQty(e.target.value)} className={INPUT} placeholder="0" />
                </div>
                <div>
                  <label className={LABEL}>Weight (kg)</label>
                  <input type="number" step="0.01" value={weight} onChange={(e) => setWeight(e.target.value)} className={INPUT} placeholder="Optional" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="rounded border-gray-300 text-primary-600 focus:ring-primary-400" />
                  Featured
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="rounded border-gray-300 text-primary-600 focus:ring-primary-400" />
                  Active
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="rounded border-gray-300 text-green-600 focus:ring-green-400" />
                  <span className={isPublished ? "text-green-700 font-medium" : "text-gray-500"}>
                    {isPublished ? "Published (live on site)" : "Draft (hidden from customers)"}
                  </span>
                </label>
              </div>
            </section>

            {/* ── Images ── */}
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Images</h3>
              {savedId === null ? (
                <p className="text-sm text-gray-500 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
                  Save the product first to upload images. Click <strong>Create product</strong> below, then this section unlocks.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {images.map((img) => (
                      <div key={img.id} className="relative group aspect-square rounded-xl overflow-hidden border border-gray-200">
                        <Image src={img.url} alt="" fill sizes="120px" className="object-cover" />
                        {img.is_primary && (
                          <span className="absolute top-1 left-1 bg-primary-600 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                            <Star size={9} fill="currentColor" /> Primary
                          </span>
                        )}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          {!img.is_primary && (
                            <button onClick={() => setPrimary(img.id)} title="Set as primary" className="w-8 h-8 bg-white/90 rounded-lg flex items-center justify-center text-amber-500">
                              <Star size={15} />
                            </button>
                          )}
                          <button onClick={() => deleteImage(img.id)} title="Delete" className="w-8 h-8 bg-white/90 rounded-lg flex items-center justify-center text-red-500">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="aspect-square rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center text-gray-400 hover:border-primary-400 hover:text-primary-500 transition-colors gap-1"
                    >
                      {uploading ? <Loader2 size={20} className="animate-spin" /> : <Upload size={20} />}
                      <span className="text-xs">{uploading ? "Uploading" : "Upload"}</span>
                    </button>
                  </div>
                  <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(e) => handleFiles(e.target.files)} />
                  <p className="text-xs text-gray-400">First image becomes primary automatically. Hover an image to set primary or delete.</p>
                </>
              )}
            </section>

            {/* ── Specifications ── */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Specifications</h3>
                <button type="button" onClick={() => setSpecs((s) => [...s, { key: "", value: "" }])} className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
                  <Plus size={15} /> Add row
                </button>
              </div>
              {specs.length === 0 && <p className="text-sm text-gray-400">No specs yet. Add things like Material, Dimensions, Color.</p>}
              <div className="space-y-2">
                {specs.map((row, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <input value={row.key} onChange={(e) => setSpecs((s) => s.map((r, idx) => idx === i ? { ...r, key: e.target.value } : r))} placeholder="Name (e.g. Material)" className={INPUT} />
                    <input value={row.value} onChange={(e) => setSpecs((s) => s.map((r, idx) => idx === i ? { ...r, value: e.target.value } : r))} placeholder="Value (e.g. Ceramic)" className={INPUT} />
                    <button type="button" onClick={() => setSpecs((s) => s.filter((_, idx) => idx !== i))} className="shrink-0 w-9 h-9 text-red-400 hover:bg-red-50 rounded-lg flex items-center justify-center">
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* ── Variants ── */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Variants</h3>
                  <p className="text-xs text-gray-400">Colors, sizes, or any custom option — each with its own price & stock.</p>
                </div>
                <button type="button" onClick={addVariant} className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1">
                  <Plus size={15} /> Add variant
                </button>
              </div>
              <div className="space-y-4">
                {variants.map((v, vi) => (
                  <div key={vi} className="border border-gray-200 rounded-xl p-4 space-y-3 bg-gray-50/50">
                    <div className="flex items-center gap-2">
                      <GripVertical size={16} className="text-gray-300 shrink-0" />
                      <input value={v.name} onChange={(e) => updateVariant(vi, { name: e.target.value })} placeholder="Variant name (e.g. Matte Black / Large)" className={INPUT} />
                      <button type="button" onClick={() => removeVariant(vi)} className="shrink-0 w-9 h-9 text-red-400 hover:bg-red-50 rounded-lg flex items-center justify-center">
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pl-6">
                      <div>
                        <label className="text-xs text-gray-500">Price</label>
                        <input type="number" step="0.01" value={v.price} onChange={(e) => updateVariant(vi, { price: e.target.value })} className={INPUT} />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500">Stock</label>
                        <input type="number" value={v.stock_quantity} onChange={(e) => updateVariant(vi, { stock_quantity: e.target.value })} className={INPUT} />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500">SKU</label>
                        <input value={v.sku} onChange={(e) => updateVariant(vi, { sku: e.target.value })} className={INPUT} />
                      </div>
                    </div>
                    <div className="pl-6 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Attributes</span>
                        <button type="button" onClick={() => addVariantAttr(vi)} className="text-xs text-primary-600 hover:text-primary-700 flex items-center gap-1">
                          <Plus size={13} /> Add attribute
                        </button>
                      </div>
                      {v.attrs.map((a, ai) => (
                        <div key={ai} className="flex gap-2 items-center">
                          <input value={a.key} onChange={(e) => updateVariantAttr(vi, ai, { key: e.target.value })} placeholder="Attribute (e.g. Color)" className={INPUT} />
                          <input value={a.value} onChange={(e) => updateVariantAttr(vi, ai, { value: e.target.value })} placeholder="Value (e.g. Black)" className={INPUT} />
                          <button type="button" onClick={() => removeVariantAttr(vi, ai)} className="shrink-0 w-9 h-9 text-red-400 hover:bg-red-50 rounded-lg flex items-center justify-center">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* ── Extra ── */}
            <section className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-800 uppercase tracking-wide">Additional</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className={LABEL}>Warranty</label>
                  <input value={warranty} onChange={(e) => setWarranty(e.target.value)} className={INPUT} placeholder="e.g. 10 Year Warranty" />
                </div>
                <div>
                  <label className={LABEL}>Video URL</label>
                  <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} className={INPUT} placeholder="https://youtube.com/…" />
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Footer */}
        <div className="sticky bottom-0 flex justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-white rounded-b-2xl">
          <button onClick={onClose} className="py-2.5 px-5 rounded-xl text-sm font-medium text-gray-600 bg-gray-100 hover:bg-gray-200">
            {savedId && !isEdit ? "Done" : "Cancel"}
          </button>
          <button onClick={handleSave} disabled={saveMutation.isPending || loadingProduct} className="btn-primary py-2.5 px-5 disabled:opacity-60">
            {saveMutation.isPending ? "Saving…" : loadingProduct ? "Loading…" : savedId === null ? "Create product" : "Save changes"}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
