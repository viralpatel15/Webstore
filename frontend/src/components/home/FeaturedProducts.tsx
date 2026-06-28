"use client";

import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import Image from "next/image";
import { ShoppingCart, Heart, Star } from "lucide-react";
import api from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { useCartStore } from "@/store/cart";
import toast from "react-hot-toast";

interface Product {
  id: number;
  name: string;
  slug: string;
  price: number;
  sale_price?: number;
  primary_image?: string;
  category?: { name: string };
  brand?: { name: string };
}

export function FeaturedProducts() {
  const addItem = useCartStore((s) => s.addItem);

  const { data } = useQuery({
    queryKey: ["featured-products"],
    queryFn: () => api.get("/products?is_featured=true&size=8").then((r) => r.data.items as Product[]),
  });

  const handleAddToCart = (product: Product) => {
    addItem({
      product_id: product.id,
      name: product.name,
      price: product.sale_price ?? product.price,
      quantity: 1,
      image: product.primary_image,
      slug: product.slug,
    });
    toast.success(`${product.name} added to cart`);
  };

  return (
    <section className="py-12 sm:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-end justify-between mb-12">
          <div>
            <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="section-heading">
              Featured Products
            </motion.h2>
            <p className="section-subheading">Our best-selling luxury bathroom products</p>
          </div>
          <Link href="/products" className="btn-outline hidden md:block">View All</Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {(data ?? Array(8).fill(null)).map((product: Product | null, i) => (
            <motion.div
              key={product?.id ?? i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="card group overflow-hidden"
            >
              {/* Image */}
              <div className="relative h-56 bg-gray-100 overflow-hidden">
                {product?.primary_image ? (
                  <Image src={product.primary_image} alt={product.name} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-6xl animate-pulse">🛁</div>
                )}
                {product?.sale_price && (
                  <span className="absolute top-3 left-3 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                    SALE
                  </span>
                )}
                <button className="absolute top-3 right-3 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity">
                  <Heart size={14} className="text-gray-600" />
                </button>
              </div>

              {/* Info */}
              <div className="p-4">
                {product ? (
                  <>
                    <p className="text-xs text-gray-400 mb-1">{product.brand?.name || product.category?.name}</p>
                    <Link href={`/products/${product.slug}`}>
                      <h3 className="font-semibold text-gray-800 hover:text-primary-600 transition-colors line-clamp-2 mb-2">
                        {product.name}
                      </h3>
                    </Link>
                    <div className="flex items-center gap-1 mb-3">
                      {[...Array(5)].map((_, j) => <Star key={j} size={12} className="fill-amber-400 text-amber-400" />)}
                      <span className="text-xs text-gray-400 ml-1">(24)</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-lg font-bold text-primary-700">{formatCurrency(product.sale_price ?? product.price)}</span>
                        {product.sale_price && (
                          <span className="text-sm text-gray-400 line-through ml-2">{formatCurrency(product.price)}</span>
                        )}
                      </div>
                      <button
                        onClick={() => handleAddToCart(product)}
                        className="w-9 h-9 bg-primary-600 hover:bg-primary-700 text-white rounded-xl flex items-center justify-center transition-colors"
                      >
                        <ShoppingCart size={16} />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2 animate-pulse">
                    <div className="h-3 bg-gray-200 rounded w-1/3" />
                    <div className="h-4 bg-gray-200 rounded" />
                    <div className="h-4 bg-gray-200 rounded w-2/3" />
                    <div className="h-6 bg-gray-200 rounded w-1/2 mt-3" />
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>

        <div className="text-center mt-10 md:hidden">
          <Link href="/products" className="btn-outline">View All Products</Link>
        </div>
      </div>
    </section>
  );
}
