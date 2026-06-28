"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { CheckCircle, Package, Phone, Home } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

function SuccessContent() {
  const params = useSearchParams();
  const orderNumber = params.get("order");

  return (
    <div className="text-center max-w-lg mx-auto px-4 py-20">
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 200 }}>
        <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle size={48} className="text-green-500" />
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <h1 className="text-3xl font-heading font-bold text-gray-900 mb-3">Order Placed!</h1>
        {orderNumber && (
          <div className="bg-primary-50 border border-primary-200 rounded-2xl p-4 mb-6">
            <p className="text-sm text-gray-500">Your Order Number</p>
            <p className="text-2xl font-bold text-primary-700 font-heading">{orderNumber}</p>
          </div>
        )}
        <p className="text-gray-600 mb-8">
          Thank you for your order! Our team will contact you within 24 hours to confirm delivery details and schedule installation if required.
        </p>

        <div className="grid grid-cols-3 gap-4 mb-10">
          {[
            { icon: Package, label: "Order Confirmed", desc: "Just now" },
            { icon: Phone, label: "Team Calls You", desc: "Within 24 hrs" },
            { icon: CheckCircle, label: "Delivery", desc: "7–10 working days" },
          ].map(({ icon: Icon, label, desc }) => (
            <div key={label} className="bg-gray-50 rounded-2xl p-4 text-center">
              <Icon size={24} className="mx-auto mb-2 text-primary-600" />
              <p className="text-xs font-semibold text-gray-700">{label}</p>
              <p className="text-xs text-gray-400 mt-1">{desc}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/dashboard/orders" className="btn-primary flex items-center justify-center gap-2">
            <Package size={16} /> Track Order
          </Link>
          <Link href="/" className="btn-outline flex items-center justify-center gap-2">
            <Home size={16} /> Back to Home
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen bg-gray-50">
        <Suspense fallback={<div className="py-20 text-center">Loading...</div>}>
          <SuccessContent />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
