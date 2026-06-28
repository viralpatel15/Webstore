"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { Search, SlidersHorizontal, ShoppingCart, ChevronDown, X } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import api from "@/lib/api";
import { formatCurrency, cn } from "@/lib/utils";
import { useCartStore } from "@/store/cart";
import toast from "react-hot-toast";

const SORT_OPTIONS = [
  { label: "Latest", value: "created_at_desc" },
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
  { label: "Most Popular", value: "views_desc" },
];

export default function ProductsPage() {
  const searchParams = useSearchParams();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [brandId, setBrandId] = useState<number | null>(null);
  const [sort, setSort] = useState("created_at_desc");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // true while we're still resolving a ?category= slug from the URL
  const [resolving, setResolving] = useState(() => !!searchParams.get("category"));
  const addItem = useCartStore((s) => s.addItem);

  const [sortBy, sortOrder] = sort.includes("_") ? [sort.split("_").slice(0, -1).join("_"), sort.split("_").pop()] : ["created_at", "desc"];

  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: () => api.get("/products/categories").then((r) => r.data) });
  const { data: brands } = useQuery({ queryKey: ["brands"], queryFn: () => api.get("/products/brands").then((r) => r.data) });

  // Resolve ?category=<slug> from the URL into a categoryId once categories load
  useEffect(() => {
    const slug = searchParams.get("category");
    if (!categories) return;
    if (slug) {
      const match = categories.find((c: { id: number; slug: string }) => c.slug === slug);
      if (match) setCategoryId(match.id);
    }
    setResolving(false);
  }, [searchParams, categories]);

  const { data, isFetching } = useQuery({
    queryKey: ["products", { search, categoryId, brandId, sort, page }],
    queryFn: () =>
      api.get("/products", {
        params: { search: search || undefined, category_id: categoryId, brand_id: brandId, sort_by: sortBy, sort_order: sortOrder, page, size: 16 },
      }).then((r) => r.data),
    placeholderData: (prev) => prev,
    enabled: !resolving,
  });

  const FilterContent = () => (
    <>
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-600 mb-3">Categories</h4>
        <ul className="space-y-2">
          <li>
            <button onClick={() => { setCategoryId(null); setPage(1); }} className={cn("text-sm w-full text-left px-2 py-1 rounded hover:text-primary-600", !categoryId && "text-primary-600 font-medium")}>All Categories</button>
          </li>
          {categories?.map((cat: { id: number; name: string }) => (
            <li key={cat.id}>
              <button onClick={() => { setCategoryId(cat.id); setPage(1); }} className={cn("text-sm w-full text-left px-2 py-1 rounded hover:text-primary-600", categoryId === cat.id && "text-primary-600 font-medium")}>{cat.name}</button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h4 className="text-sm font-medium text-gray-600 mb-3">Brands</h4>
        <ul className="space-y-2">
          <li>
            <button onClick={() => { setBrandId(null); setPage(1); }} className={cn("text-sm w-full text-left px-2 py-1 rounded hover:text-primary-600", !brandId && "text-primary-600 font-medium")}>All Brands</button>
          </li>
          {brands?.map((brand: { id: number; name: string }) => (
            <li key={brand.id}>
              <button onClick={() => { setBrandId(brand.id); setPage(1); }} className={cn("text-sm w-full text-left px-2 py-1 rounded hover:text-primary-600", brandId === brand.id && "text-primary-600 font-medium")}>{brand.name}</button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );

  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-white border-b py-8 sm:py-10">
          <div className="max-w-7xl mx-auto px-4">
            <h1 className="text-2xl sm:text-3xl font-heading font-bold text-gray-900 mb-2">All Products</h1>
            <p className="text-gray-500 text-sm sm:text-base">{data?.total ?? 0} products found</p>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8 flex gap-8">
          {/* Sidebar Filters (desktop) */}
          <aside className="hidden lg:block w-64 shrink-0">
            <div className="bg-white rounded-2xl p-6 shadow-sm sticky top-24">
              <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2"><SlidersHorizontal size={16} />Filters</h3>
              <FilterContent />
            </div>
          </aside>

          {/* Main Content */}
          <div className="flex-1 min-w-0">
            {/* Search + Sort Bar */}
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                  placeholder="Search products..."
                  className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-400"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setFiltersOpen(true)}
                  className="lg:hidden flex items-center justify-center gap-2 bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm font-medium text-gray-700 shrink-0"
                >
                  <SlidersHorizontal size={16} /> Filters
                </button>
                <div className="relative flex-1 sm:flex-none">
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    className="appearance-none w-full bg-white border border-gray-200 rounded-xl px-4 py-3 pr-10 focus:outline-none focus:ring-2 focus:ring-primary-400 text-sm"
                  >
                    {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={16} />
                </div>
              </div>
            </div>

            {/* Product Grid */}
            <div className={cn("grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4", isFetching && "opacity-70")}>
              {data?.items?.map((product: { id: number; name: string; slug: string; price: number; sale_price?: number; primary_image?: string; brand?: { name: string }; category?: { name: string } }, i: number) => (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="card group overflow-hidden"
                >
                  <div className="relative h-48 bg-gray-100 overflow-hidden">
                    {product.primary_image ? (
                      <Image src={product.primary_image} alt={product.name} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-5xl">🛁</div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="text-xs text-gray-400 mb-1">{product.brand?.name || product.category?.name}</p>
                    <Link href={`/products/${product.slug}`}>
                      <h3 className="font-semibold text-sm text-gray-800 hover:text-primary-600 line-clamp-2 mb-2">{product.name}</h3>
                    </Link>
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-primary-700">{formatCurrency(product.sale_price ?? product.price)}</span>
                        {product.sale_price && <span className="text-xs text-gray-400 line-through ml-1">{formatCurrency(product.price)}</span>}
                      </div>
                      <button
                        onClick={() => { addItem({ product_id: product.id, name: product.name, price: product.sale_price ?? product.price, quantity: 1, image: product.primary_image, slug: product.slug }); toast.success("Added to cart"); }}
                        className="w-8 h-8 bg-primary-600 hover:bg-primary-700 text-white rounded-lg flex items-center justify-center"
                      >
                        <ShoppingCart size={14} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Pagination */}
            {data && data.pages > 1 && (
              <div className="flex justify-center gap-2 mt-10">
                {Array.from({ length: data.pages }, (_, i) => i + 1).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={cn("w-9 h-9 rounded-lg text-sm font-medium", p === page ? "bg-primary-600 text-white" : "bg-white border text-gray-600 hover:bg-gray-50")}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Filter Drawer */}
        <AnimatePresence>
          {filtersOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setFiltersOpen(false)}
                className="lg:hidden fixed inset-0 bg-black/50 z-50"
              />
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "tween", duration: 0.3 }}
                className="lg:hidden fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl p-6 max-h-[80vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between mb-5">
                  <h3 className="font-semibold text-gray-800 flex items-center gap-2"><SlidersHorizontal size={16} /> Filters</h3>
                  <button onClick={() => setFiltersOpen(false)} aria-label="Close filters" className="p-1"><X size={22} /></button>
                </div>
                <FilterContent />
                <button onClick={() => setFiltersOpen(false)} className="btn-primary w-full mt-6 py-3">
                  Show {data?.total ?? 0} Results
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </main>
      <Footer />
    </>
  );
}
