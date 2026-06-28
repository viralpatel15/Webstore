"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useCartStore } from "@/store/cart";
import { formatCurrency } from "@/lib/utils";

export default function CartPage() {
  const { items, removeItem, updateQuantity, total } = useCartStore();

  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 py-10">
          <h1 className="text-3xl font-heading font-bold text-gray-900 mb-8">Shopping Cart</h1>

          {items.length === 0 ? (
            <div className="text-center py-20">
              <ShoppingBag size={64} className="mx-auto text-gray-200 mb-4" />
              <h2 className="text-xl font-semibold text-gray-600 mb-2">Your cart is empty</h2>
              <p className="text-gray-400 mb-6">Browse our products and add items to your cart</p>
              <Link href="/products" className="btn-primary">Shop Now</Link>
            </div>
          ) : (
            <div className="grid lg:grid-cols-3 gap-8">
              {/* Cart Items */}
              <div className="lg:col-span-2 space-y-4">
                {items.map((item, i) => (
                  <motion.div
                    key={`${item.product_id}-${item.variant_id}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="bg-white rounded-2xl p-5 shadow-sm flex gap-5"
                  >
                    <div className="relative w-24 h-24 bg-gray-100 rounded-xl overflow-hidden shrink-0">
                      {item.image ? (
                        <Image src={item.image} alt={item.name} fill className="object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl">🛁</div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link href={`/products/${item.slug}`} className="font-semibold text-gray-800 hover:text-primary-600 line-clamp-2">
                        {item.name}
                      </Link>
                      <p className="text-primary-700 font-bold mt-1">{formatCurrency(item.price)}</p>
                      <div className="flex items-center gap-3 mt-3">
                        <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden">
                          <button onClick={() => updateQuantity(item.product_id, Math.max(1, item.quantity - 1))} className="px-3 py-2 hover:bg-gray-50">
                            <Minus size={14} />
                          </button>
                          <span className="px-3 text-sm font-semibold">{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.product_id, item.quantity + 1)} className="px-3 py-2 hover:bg-gray-50">
                            <Plus size={14} />
                          </button>
                        </div>
                        <button onClick={() => removeItem(item.product_id, item.variant_id)} className="text-red-400 hover:text-red-600 transition-colors">
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-lg text-gray-900">{formatCurrency(item.price * item.quantity)}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Order Summary */}
              <div>
                <div className="bg-white rounded-2xl p-6 shadow-sm sticky top-24">
                  <h2 className="font-heading font-semibold text-lg text-gray-800 mb-5">Order Summary</h2>
                  <div className="space-y-3 mb-5">
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Subtotal ({items.reduce((s, i) => s + i.quantity, 0)} items)</span>
                      <span>{formatCurrency(total())}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Delivery</span>
                      <span className="text-green-600">Free</span>
                    </div>
                    <div className="border-t pt-3 flex justify-between font-bold text-gray-900">
                      <span>Total</span>
                      <span className="text-primary-700 text-lg">{formatCurrency(total())}</span>
                    </div>
                  </div>
                  <Link href="/orders/checkout" className="btn-primary w-full block text-center py-4">
                    Proceed to Checkout
                  </Link>
                  <Link href="/products" className="btn-outline w-full block text-center py-3 mt-3">
                    Continue Shopping
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
