"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import Link from "next/link";
import { Package, Wrench, MessageSquare, User, LogOut, ChevronRight, Clock } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useAuthStore } from "@/store/auth";
import api from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";

const MENU_ITEMS = [
  { label: "My Orders", href: "/dashboard/orders", icon: Package, color: "bg-blue-100 text-blue-600" },
  { label: "Service Bookings", href: "/dashboard/services", icon: Wrench, color: "bg-green-100 text-green-600" },
  { label: "My Inquiries", href: "/dashboard/inquiries", icon: MessageSquare, color: "bg-amber-100 text-amber-600" },
  { label: "Profile Settings", href: "/dashboard/profile", icon: User, color: "bg-purple-100 text-purple-600" },
];

export default function DashboardPage() {
  const { user, logout, isAuthenticated } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated()) router.push("/login");
  }, [isAuthenticated, router]);

  const { data: orders } = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => api.get("/orders?size=5").then((r) => r.data.items),
    enabled: !!user,
  });

  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 py-10">
          {/* Header */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-gradient-to-r from-primary-700 to-primary-900 rounded-2xl p-8 text-white mb-8">
            <h1 className="text-2xl font-heading font-bold">Welcome back, {user?.full_name?.split(" ")[0]}! 👋</h1>
            <p className="text-primary-200 mt-1">{user?.email}</p>
          </motion.div>

          {/* Quick Menu */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
            {MENU_ITEMS.map(({ label, href, icon: Icon, color }, i) => (
              <motion.div key={label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
                <Link href={href} className="card p-5 flex flex-col items-center text-center gap-3 hover:-translate-y-1 transition-transform duration-200">
                  <div className={`w-12 h-12 rounded-xl ${color} flex items-center justify-center`}>
                    <Icon size={22} />
                  </div>
                  <span className="text-sm font-semibold text-gray-700">{label}</span>
                </Link>
              </motion.div>
            ))}
          </div>

          {/* Recent Orders */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-heading font-semibold text-gray-800">Recent Orders</h2>
              <Link href="/dashboard/orders" className="text-sm text-primary-600 hover:underline flex items-center gap-1">
                View All <ChevronRight size={14} />
              </Link>
            </div>

            {orders?.length ? (
              <div className="space-y-3">
                {orders.map((order: { order_number: string; status: string; total: number; created_at: string }) => (
                  <div key={order.order_number} className="flex items-center justify-between py-3 border-b border-gray-50 last:border-0">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-gray-100 rounded-xl flex items-center justify-center">
                        <Package size={16} className="text-gray-500" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm text-gray-800">{order.order_number}</p>
                        <p className="text-xs text-gray-400 flex items-center gap-1"><Clock size={10} /> {formatDate(order.created_at)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary-700">{formatCurrency(order.total)}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
                        order.status === "delivered" ? "bg-green-100 text-green-700" :
                        order.status === "pending" ? "bg-amber-100 text-amber-700" :
                        "bg-blue-100 text-blue-700"
                      }`}>
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-gray-400">
                <Package size={40} className="mx-auto mb-3" />
                <p>No orders yet</p>
                <Link href="/products" className="btn-primary mt-4 inline-block">Shop Now</Link>
              </div>
            )}
          </div>

          <button
            onClick={() => { logout(); router.push("/"); }}
            className="mt-6 flex items-center gap-2 text-sm text-red-500 hover:text-red-700 transition-colors"
          >
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </main>
      <Footer />
    </>
  );
}
