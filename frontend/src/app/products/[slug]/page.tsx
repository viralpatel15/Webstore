"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, Phone, Star, Shield, Truck, ChevronRight, Minus, Plus } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import api from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { useCartStore } from "@/store/cart";
import toast from "react-hot-toast";

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [selectedImage, setSelectedImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"description" | "specs" | "installation" | "warranty">("description");
  const addItem = useCartStore((s) => s.addItem);

  const { data: product, isLoading } = useQuery({
    queryKey: ["product", slug],
    queryFn: () => api.get(`/products/${slug}`).then((r) => r.data),
    enabled: !!slug,
  });

  if (isLoading) {
    return (
      <>
        <Navbar />
        <div className="pt-20 max-w-7xl mx-auto px-4 py-16 animate-pulse">
          <div className="grid lg:grid-cols-2 gap-12">
            <div className="h-96 bg-gray-200 rounded-2xl" />
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => <div key={i} className="h-6 bg-gray-200 rounded" />)}
            </div>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  if (!product) return null;

  const variants: { id: number; name: string; price: number; stock_quantity: number; attributes?: Record<string, unknown> }[] = product.variants || [];
  const activeVariant = variants.find((v) => v.id === selectedVariant) || null;
  const basePrice = product.sale_price ?? product.price;
  const price = activeVariant ? activeVariant.price : basePrice;

  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen">
        {/* Breadcrumb */}
        <div className="bg-gray-50 py-3">
          <div className="max-w-7xl mx-auto px-4 flex items-center gap-2 text-sm text-gray-500">
            <Link href="/" className="hover:text-primary-600">Home</Link>
            <ChevronRight size={14} />
            <Link href="/products" className="hover:text-primary-600">Products</Link>
            <ChevronRight size={14} />
            <span className="text-gray-800">{product.name}</span>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-10">
          <div className="grid lg:grid-cols-2 gap-12">
            {/* Image Gallery */}
            <div>
              <motion.div
                key={selectedImage}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="relative h-[480px] bg-gray-100 rounded-2xl overflow-hidden mb-4"
              >
                {product.images?.[selectedImage]?.url ? (
                  <Image src={product.images[selectedImage].url} alt={product.name} fill className="object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-8xl">🛁</div>
                )}
              </motion.div>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {product.images?.map((img: { url: string }, i: number) => (
                  <button
                    key={i}
                    onClick={() => setSelectedImage(i)}
                    className={`relative w-20 h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-colors ${selectedImage === i ? "border-primary-500" : "border-transparent"}`}
                  >
                    <Image src={img.url} alt="" fill className="object-cover" />
                  </button>
                ))}
              </div>
            </div>

            {/* Product Info */}
            <div>
              {product.category && (
                <Link href={`/products?category=${product.category.slug}`} className="text-sm text-primary-600 font-medium hover:underline">
                  {product.category.name}
                </Link>
              )}
              <h1 className="text-3xl font-heading font-bold text-gray-900 mt-2 mb-3">{product.name}</h1>

              <div className="flex items-center gap-2 mb-4">
                <div className="flex gap-1">
                  {[...Array(5)].map((_, i) => <Star key={i} size={16} className="fill-amber-400 text-amber-400" />)}
                </div>
                <span className="text-sm text-gray-500">(42 reviews)</span>
                {product.sku && <span className="text-xs text-gray-400 ml-2">SKU: {product.sku}</span>}
              </div>

              <div className="flex items-baseline gap-3 mb-6">
                <span className="text-4xl font-bold text-primary-700">{formatCurrency(price)}</span>
                {!activeVariant && product.sale_price && (
                  <span className="text-xl text-gray-400 line-through">{formatCurrency(product.price)}</span>
                )}
                {!activeVariant && product.sale_price && (
                  <span className="bg-red-100 text-red-600 text-sm font-semibold px-2 py-0.5 rounded">
                    {Math.round((1 - product.sale_price / product.price) * 100)}% OFF
                  </span>
                )}
              </div>

              {product.short_description && (
                <p className="text-gray-600 leading-relaxed mb-6">{product.short_description}</p>
              )}

              {/* Variants */}
              {variants.length > 0 && (
                <div className="mb-6">
                  <p className="text-sm font-medium text-gray-700 mb-2">
                    Options{activeVariant ? `: ${activeVariant.name}` : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {variants.map((v) => {
                      const out = v.stock_quantity <= 0;
                      const active = v.id === selectedVariant;
                      return (
                        <button
                          key={v.id}
                          disabled={out}
                          onClick={() => setSelectedVariant(active ? null : v.id)}
                          className={`px-4 py-2 rounded-xl border text-sm font-medium transition-colors disabled:opacity-40 disabled:line-through ${
                            active ? "border-primary-500 bg-primary-50 text-primary-700" : "border-gray-200 text-gray-700 hover:border-gray-300"
                          }`}
                        >
                          {v.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Trust badges */}
              <div className="flex gap-4 mb-8">
                {[
                  { icon: Shield, label: product.warranty || "10 Year Warranty" },
                  { icon: Truck, label: "Free Delivery" },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="flex items-center gap-2 text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded-xl">
                    <Icon size={16} className="text-primary-600" />
                    {label}
                  </div>
                ))}
              </div>

              {/* Qty + Cart */}
              <div className="flex items-center gap-4 mb-4">
                <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden">
                  <button onClick={() => setQty(Math.max(1, qty - 1))} className="px-3 py-3 hover:bg-gray-50 transition-colors"><Minus size={16} /></button>
                  <span className="px-4 font-semibold">{qty}</span>
                  <button onClick={() => setQty(qty + 1)} className="px-3 py-3 hover:bg-gray-50 transition-colors"><Plus size={16} /></button>
                </div>
                <button
                  onClick={() => { addItem({ product_id: product.id, name: activeVariant ? `${product.name} — ${activeVariant.name}` : product.name, price, quantity: qty, image: product.images?.[0]?.url, slug: product.slug }); toast.success("Added to cart!"); }}
                  className="btn-primary flex-1 flex items-center justify-center gap-2 py-3"
                >
                  <ShoppingCart size={18} /> Add to Cart
                </button>
              </div>

              <Link href="/contact" className="btn-outline w-full flex items-center justify-center gap-2 py-3">
                <Phone size={18} /> Request Quote
              </Link>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-16">
            <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit mb-6">
              {(["description", "specs", "installation", "warranty"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-5 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${activeTab === tab ? "bg-white text-primary-700 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}
                >
                  {tab === "specs" ? "Specifications" : tab === "installation" ? "Installation" : tab === "warranty" ? "Warranty" : "Description"}
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                {activeTab === "description" && (
                  product.description ? (
                    <div className="prose max-w-none text-gray-600" dangerouslySetInnerHTML={{ __html: product.description }} />
                  ) : (
                    <p className="text-gray-500">No description available.</p>
                  )
                )}
                {activeTab === "specs" && product.specifications && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {Object.entries(product.specifications).map(([k, v]) => (
                      <div key={k} className="flex justify-between py-3 border-b border-gray-100">
                        <span className="text-sm text-gray-500 capitalize">{k.replace(/_/g, " ")}</span>
                        <span className="text-sm font-medium text-gray-800">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                )}
                {activeTab === "installation" && (
                  <div className="prose max-w-none text-gray-600">
                    {product.installation_guide_url ? (
                      <a href={product.installation_guide_url} target="_blank" rel="noopener noreferrer" className="text-primary-600 underline">Download Installation Guide (PDF)</a>
                    ) : (
                      <p>Professional installation available. Contact us to schedule your installation appointment.</p>
                    )}
                  </div>
                )}
                {activeTab === "warranty" && (
                  <p className="text-gray-600">{product.warranty || "10-year manufacturing warranty on all Jacuzzi products. 1-year warranty on accessories and sanitary products."}</p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
