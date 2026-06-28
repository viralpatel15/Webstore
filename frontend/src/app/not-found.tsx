"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Home, Search, ShoppingBag } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-[120px] font-heading font-bold text-gray-100 leading-none select-none"
        >
          404
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <h1 className="text-2xl font-heading font-bold text-gray-900 mb-3">Page Not Found</h1>
          <p className="text-gray-500 mb-8">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/" className="btn-primary flex items-center justify-center gap-2">
              <Home size={16} /> Go Home
            </Link>
            <Link href="/products" className="btn-outline flex items-center justify-center gap-2">
              <ShoppingBag size={16} /> Browse Products
            </Link>
          </div>
          <p className="mt-8 text-sm text-gray-400">
            Looking for something?{" "}
            <Link href="/contact" className="text-primary-600 hover:underline inline-flex items-center gap-1">
              <Search size={12} /> Contact us
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
