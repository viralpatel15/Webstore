"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Image from "next/image";
import Link from "next/link";
import { MapPin, CreditCard, CheckCircle, ArrowLeft, Wrench } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useCartStore } from "@/store/cart";
import { useAuthStore } from "@/store/auth";
import api from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import toast from "react-hot-toast";

const schema = z.object({
  full_name: z.string().min(2, "Name required"),
  phone: z.string().min(10, "Phone required"),
  address: z.string().min(10, "Address required"),
  city: z.string().min(2, "City required"),
  state: z.string().min(2, "State required"),
  pincode: z.string().length(6, "Enter valid 6-digit pincode"),
  requires_installation: z.boolean().default(false),
  notes: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export default function CheckoutPage() {
  const router = useRouter();
  const { items, total, clearCart } = useCartStore();
  const { user, isAuthenticated } = useAuthStore();
  const [placing, setPlacing] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: user?.full_name ?? "", requires_installation: false },
  });

  if (items.length === 0) {
    return (
      <>
        <Navbar />
        <main className="pt-20 min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-gray-700 mb-4">Your cart is empty</h2>
            <Link href="/products" className="btn-primary">Shop Now</Link>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  const onSubmit = async (data: FormData) => {
    if (!isAuthenticated()) {
      toast.error("Please login to place an order");
      router.push("/login");
      return;
    }
    setPlacing(true);
    try {
      const shippingAddress = `${data.full_name}, ${data.address}, ${data.city}, ${data.state} - ${data.pincode}, Ph: ${data.phone}`;
      const res = await api.post("/orders", {
        items: items.map((i) => ({
          product_id: i.product_id,
          variant_id: i.variant_id,
          quantity: i.quantity,
          unit_price: i.price,
          total_price: i.price * i.quantity,
        })),
        shipping_address: shippingAddress,
        billing_address: shippingAddress,
        requires_installation: data.requires_installation,
        notes: data.notes,
      });
      clearCart();
      router.push(`/orders/success?order=${res.data.order_number}`);
    } catch {
      toast.error("Failed to place order. Please try again.");
      setPlacing(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 py-10">
          <div className="flex items-center gap-3 mb-8">
            <Link href="/cart" className="text-gray-400 hover:text-gray-600"><ArrowLeft size={20} /></Link>
            <h1 className="text-2xl font-heading font-bold text-gray-900">Checkout</h1>
          </div>

          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="grid lg:grid-cols-3 gap-8">
              {/* Delivery Details */}
              <div className="lg:col-span-2 space-y-6">
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl p-6 shadow-sm">
                  <h2 className="font-semibold text-lg text-gray-800 mb-5 flex items-center gap-2">
                    <MapPin size={18} className="text-primary-600" /> Delivery Address
                  </h2>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                      <input {...register("full_name")} className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400" />
                      {errors.full_name && <p className="text-red-500 text-xs mt-1">{errors.full_name.message}</p>}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
                      <input {...register("phone")} placeholder="+91 98765 43210" className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400" />
                      {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone.message}</p>}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Address *</label>
                      <textarea {...register("address")} rows={2} placeholder="House/Flat No., Street, Area" className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none" />
                      {errors.address && <p className="text-red-500 text-xs mt-1">{errors.address.message}</p>}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">City *</label>
                      <input {...register("city")} placeholder="Ahmedabad" className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400" />
                      {errors.city && <p className="text-red-500 text-xs mt-1">{errors.city.message}</p>}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">State *</label>
                      <input {...register("state")} placeholder="Gujarat" className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400" />
                      {errors.state && <p className="text-red-500 text-xs mt-1">{errors.state.message}</p>}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Pincode *</label>
                      <input {...register("pincode")} placeholder="380015" maxLength={6} className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400" />
                      {errors.pincode && <p className="text-red-500 text-xs mt-1">{errors.pincode.message}</p>}
                    </div>
                  </div>
                </motion.div>

                {/* Installation + Notes */}
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white rounded-2xl p-6 shadow-sm">
                  <h2 className="font-semibold text-lg text-gray-800 mb-4 flex items-center gap-2">
                    <Wrench size={18} className="text-primary-600" /> Additional Options
                  </h2>
                  <label className="flex items-start gap-3 cursor-pointer mb-4 p-4 border border-gray-100 rounded-xl hover:border-primary-200 transition-colors">
                    <input {...register("requires_installation")} type="checkbox" className="mt-1 w-4 h-4 accent-primary-600" />
                    <div>
                      <span className="font-medium text-gray-800">Professional Installation Required</span>
                      <p className="text-sm text-gray-500 mt-0.5">Our certified engineer will contact you to schedule installation.</p>
                    </div>
                  </label>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Order Notes (optional)</label>
                    <textarea {...register("notes")} rows={3} placeholder="Any special instructions..." className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none" />
                  </div>
                </motion.div>

                {/* Payment */}
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="bg-white rounded-2xl p-6 shadow-sm">
                  <h2 className="font-semibold text-lg text-gray-800 mb-4 flex items-center gap-2">
                    <CreditCard size={18} className="text-primary-600" /> Payment Method
                  </h2>
                  <div className="flex items-center gap-3 p-4 border-2 border-primary-500 rounded-xl bg-primary-50">
                    <div className="w-4 h-4 rounded-full border-4 border-primary-600 bg-white" />
                    <div>
                      <span className="font-medium text-gray-800">Cash on Delivery / Bank Transfer</span>
                      <p className="text-xs text-gray-500 mt-0.5">Our team will contact you with payment details.</p>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Order Summary */}
              <div>
                <div className="bg-white rounded-2xl shadow-sm p-6 sticky top-24">
                  <h2 className="font-heading font-semibold text-lg text-gray-800 mb-5">Order Summary</h2>

                  <div className="space-y-3 mb-5 max-h-64 overflow-y-auto">
                    {items.map((item) => (
                      <div key={item.product_id} className="flex gap-3">
                        <div className="relative w-14 h-14 bg-gray-100 rounded-xl overflow-hidden shrink-0">
                          {item.image ? <Image src={item.image} alt={item.name} fill className="object-cover" /> : <div className="w-full h-full flex items-center justify-center text-xl">🛁</div>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-800 line-clamp-1">{item.name}</p>
                          <p className="text-xs text-gray-400">Qty: {item.quantity}</p>
                        </div>
                        <p className="text-sm font-semibold text-gray-900 shrink-0">{formatCurrency(item.price * item.quantity)}</p>
                      </div>
                    ))}
                  </div>

                  <div className="border-t pt-4 space-y-2 mb-5">
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Subtotal</span><span>{formatCurrency(total())}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Delivery</span><span className="text-green-600">Free</span>
                    </div>
                    <div className="flex justify-between font-bold text-gray-900 pt-2 border-t">
                      <span>Total</span><span className="text-primary-700 text-lg">{formatCurrency(total())}</span>
                    </div>
                  </div>

                  <button type="submit" disabled={placing} className="btn-primary w-full py-4 flex items-center justify-center gap-2">
                    <CheckCircle size={18} />
                    {placing ? "Placing Order…" : "Place Order"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      </main>
      <Footer />
    </>
  );
}
