"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, X, ChevronDown, ChevronUp, Package, Plus } from "lucide-react";
import api from "@/lib/api";
import { CreateProductModal } from "./CreateProductModal";

export interface ProductOption {
  id: number;
  name: string;
  sku: string | null;
  price: number;
  sale_price: number | null;
  short_description: string | null;
  category: { id: number; name: string } | null;
}

interface Props {
  value: { id: number; name: string } | string | null;
  onChange: (product: ProductOption | null, customName?: string) => void;
  placeholder?: string;
}

export function ProductPicker({ value, onChange, placeholder = "Search or type product name…" }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const { data: products = [], error, refetch, isFetching } = useQuery<ProductOption[]>({
    queryKey: ["product-picker-list"],
    queryFn: () =>
      api.get("/products/all").then((r) => {
        const data = r.data;
        return Array.isArray(data) ? data : (data?.items ?? []);
      }),
    enabled: open,
    staleTime: 5 * 60 * 1000,
    gcTime: 0,
    retry: 2,
    retryDelay: 500,
  });

  const categories = Array.from(
    new Map(products.filter((p) => p.category).map((p) => [p.category!.id, p.category!.name])).entries()
  );

  const q = query.trim().toLowerCase();
  const filtered = products.filter((p) => {
    if (categoryFilter !== "all" && String(p.category?.id) !== categoryFilter) return false;
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      (p.sku ?? "").toLowerCase().includes(q) ||
      (p.category?.name ?? "").toLowerCase().includes(q)
    );
  });

  const openDropdown = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setDropdownStyle({
      position: "fixed",
      top: rect.bottom + 4,
      left: rect.left,
      width: Math.max(rect.width, 280),
      zIndex: 99999,
    });
    setOpen(true);
    setQuery("");
    setCategoryFilter("all");
    setTimeout(() => searchRef.current?.focus(), 30);
  };

  // Reposition on scroll/resize while open
  useEffect(() => {
    if (!open) return;
    const reposition = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      setDropdownStyle((prev) => ({ ...prev, top: rect.bottom + 4, left: rect.left, width: Math.max(rect.width, 280) }));
    };
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      const panel = document.getElementById("product-picker-panel");
      if (panel?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const select = (p: ProductOption) => {
    onChange(p);
    setOpen(false);
    setQuery("");
  };

  const clear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && filtered.length === 0 && query.trim()) {
      onChange(null, query.trim());
      setOpen(false);
      setQuery("");
    }
    if (e.key === "Escape") setOpen(false);
  };

  const displayName =
    typeof value === "string" ? value : value?.name ?? null;

  const dropdown = open ? (
    <div
      id="product-picker-panel"
      style={dropdownStyle}
      className="bg-white rounded-xl border border-gray-200 shadow-2xl flex flex-col"
    >
      {/* Search + category filter */}
      <div className="p-2 border-b border-gray-100 space-y-1.5 shrink-0">
        <div className="flex items-center gap-1.5 border border-gray-200 rounded-lg px-2.5 py-1.5 focus-within:border-primary-400 focus-within:ring-1 focus-within:ring-primary-300 bg-white">
          <Search size={12} className="text-gray-400 shrink-0" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Name, SKU or category…"
            className="flex-1 text-xs outline-none bg-transparent placeholder-gray-400 min-w-0"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="text-gray-400 hover:text-gray-600 shrink-0">
              <X size={11} />
            </button>
          )}
        </div>

        {categories.length > 0 && (
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-primary-300"
          >
            <option value="all">All categories</option>
            {categories.map(([id, name]) => (
              <option key={id} value={String(id)}>{name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Results */}
      <div className="overflow-y-auto" style={{ maxHeight: 220 }}>
        {error ? (
          <div className="flex flex-col items-center justify-center py-6 text-red-400 gap-1.5">
            <Package size={18} />
            <p className="text-xs">Failed to load products</p>
            <p className="text-[10px] text-gray-400">{(error as any)?.response?.data?.detail ?? String(error)}</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 text-gray-400 gap-1.5">
            <Package size={18} />
            <p className="text-xs">{isFetching ? "Loading products…" : "No products found"}</p>
            {query.trim() && !isFetching && (
              <p className="text-[10px] text-center px-3">
                Press <kbd className="bg-gray-100 px-1 rounded font-sans">Enter</kbd> to use &ldquo;{query.trim()}&rdquo;
              </p>
            )}
          </div>
        ) : (
          <ul>
            {filtered.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => select(p)}
                  className="w-full text-left px-3 py-2.5 hover:bg-primary-50 transition-colors border-b border-gray-50 last:border-0 flex items-start justify-between gap-2"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-800 truncate">{p.name}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5 flex gap-2">
                      {p.category?.name && <span>{p.category.name}</span>}
                      {p.sku && <span className="font-mono">#{p.sku}</span>}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-primary-700 shrink-0 mt-0.5">
                    ₹{(p.sale_price ?? p.price).toLocaleString("en-IN")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Create Item button */}
      <div className="border-t border-gray-100 p-2">
        <button
          type="button"
          onClick={() => { setOpen(false); setShowCreate(true); }}
          className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-primary-600 hover:text-primary-800 hover:bg-primary-50 rounded-lg px-3 py-2 transition-colors"
        >
          <Plus size={13} /> Create Item
        </button>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={open ? () => setOpen(false) : openDropdown}
        className={`w-full flex items-center justify-between gap-1 text-xs border rounded-lg px-2.5 py-2 bg-white text-left transition-colors ${
          open
            ? "border-primary-400 ring-1 ring-primary-300"
            : "border-gray-200 hover:border-primary-300"
        }`}
      >
        {displayName ? (
          <span className="flex-1 truncate text-gray-800 font-medium">{displayName}</span>
        ) : (
          <span className="flex-1 text-gray-400 truncate">{placeholder}</span>
        )}
        <span className="flex items-center gap-1 shrink-0 text-gray-400">
          {displayName && (
            <span role="button" onClick={clear} className="hover:text-red-500 transition-colors">
              <X size={11} />
            </span>
          )}
          {open ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
        </span>
      </button>

      {typeof window !== "undefined" && dropdown
        ? createPortal(dropdown, document.body)
        : null}

      {showCreate && (
        <CreateProductModal
          initialName={query.trim()}
          onClose={() => setShowCreate(false)}
          onCreated={(product) => {
            setShowCreate(false);
            onChange(product);
          }}
        />
      )}
    </>
  );
}
