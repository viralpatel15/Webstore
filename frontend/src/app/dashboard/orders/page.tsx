"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import Link from "next/link";
import { Package, Clock, ArrowLeft, ChevronRight } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useAuthStore } from "@/store/auth";
import api from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  confirmed: "bg-blue-100 text-blue-700",
  processing: "bg-indigo-100 text-indigo-700",
  shipped: "bg-cyan-100 text-cyan-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-red-100 text-red-700",
  refunded: "bg-gray-100 text-gray-600",
};

export default function MyOrdersPage() {
  const { user, isAuthenticated } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated()) router.push("/login");
  }, [isAuthenticated, router]);

  const { data: orders, isLoading } = useQuery({
    queryKey: ["my-orders-full"],
    queryFn: () => api.get("/orders?size=50").then((r) => r.data.items),
    enabled: !!user,
  });

  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 py-10">
          <div className="flex items-center gap-3 mb-8">
            <Link href="/dashboard" className="text-gray-400 hover:text-gray-600"><ArrowLeft size={20} /></Link>
            <h1 className="text-2xl font-heading font-bold text-gray-900">My Orders</h1>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl p-6 shadow-sm animate-pulse">
                  <div className="h-5 bg-gray-200 rounded w-1/3 mb-3" />
                  <div className="h-4 bg-gray-200 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : orders?.length ? (
            <div className="space-y-4">
              {orders.map((order: { order_number: string; status: string; total: number; created_at: string; items?: { product_snapshot?: { name?: string }; quantity: number }[] }, i: number) => (
                <motion.div
                  key={order.order_number}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.07 }}
                  className="bg-white rounded-2xl p-6 shadow-sm"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <p className="font-bold text-gray-900 text-lg">{order.order_number}</p>
                      <p className="text-sm text-gray-400 flex items-center gap-1 mt-1">
                        <Clock size={12} /> {formatDate(order.created_at)}
                      </p>
                    </div>
                    <span className={`text-xs font-semibold px-3 py-1 rounded-full capitalize ${STATUS_COLORS[order.status] || "bg-gray-100 text-gray-600"}`}>
                      {order.status}
                    </span>
                  </div>

                  {order.items?.length ? (
                    <div className="mb-4 text-sm text-gray-600">
                      {order.items.map((item, j) => (
                        <span key={j}>{item.product_snapshot?.name || "Product"} × {item.quantity}{j < order.items!.length - 1 ? ", " : ""}</span>
                      ))}
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between pt-4 border-t border-gray-50">
                    <span className="font-bold text-primary-700 text-lg">{formatCurrency(order.total)}</span>
                    <Link href={`/orders/${order.order_number}`} className="flex items-center gap-1 text-sm text-primary-600 hover:underline">
                      View Details <ChevronRight size={14} />
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-white rounded-2xl shadow-sm">
              <Package size={48} className="mx-auto text-gray-200 mb-4" />
              <h2 className="text-lg font-semibold text-gray-600 mb-2">No orders yet</h2>
              <p className="text-gray-400 mb-6">Start shopping to see your orders here</p>
              <Link href="/products" className="btn-primary">Shop Now</Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
