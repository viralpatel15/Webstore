"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import Link from "next/link";
import { Wrench, Clock, ArrowLeft, Plus } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useAuthStore } from "@/store/auth";
import api from "@/lib/api";
import { formatDate } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  assigned: "bg-blue-100 text-blue-700",
  in_progress: "bg-indigo-100 text-indigo-700",
  completed: "bg-green-100 text-green-700",
  closed: "bg-gray-100 text-gray-600",
};

export default function MyServicesPage() {
  const { user, isAuthenticated } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated()) router.push("/login");
  }, [isAuthenticated, router]);

  const { data: bookings, isLoading } = useQuery({
    queryKey: ["my-services"],
    queryFn: () => api.get("/services?size=50").then((r) => r.data.items),
    enabled: !!user,
  });

  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 py-10">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <Link href="/dashboard" className="text-gray-400 hover:text-gray-600"><ArrowLeft size={20} /></Link>
              <h1 className="text-2xl font-heading font-bold text-gray-900">Service Bookings</h1>
            </div>
            <Link href="/services" className="btn-primary flex items-center gap-2 py-2 px-4 text-sm">
              <Plus size={16} /> Book Service
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl p-6 shadow-sm animate-pulse">
                  <div className="h-5 bg-gray-200 rounded w-1/3 mb-3" />
                  <div className="h-4 bg-gray-200 rounded w-2/3" />
                </div>
              ))}
            </div>
          ) : bookings?.length ? (
            <div className="space-y-4">
              {bookings.map((booking: { booking_number: string; status: string; complaint: string; preferred_date?: string; preferred_time?: string; created_at: string; is_warranty: boolean }, i: number) => (
                <motion.div
                  key={booking.booking_number}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.07 }}
                  className="bg-white rounded-2xl p-6 shadow-sm"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-bold text-gray-900">{booking.booking_number}</p>
                      <p className="text-xs text-gray-400 flex items-center gap-1 mt-1">
                        <Clock size={10} /> {formatDate(booking.created_at)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`text-xs font-semibold px-3 py-1 rounded-full capitalize ${STATUS_COLORS[booking.status] || "bg-gray-100 text-gray-600"}`}>
                        {booking.status.replace("_", " ")}
                      </span>
                      {booking.is_warranty && <span className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full">Warranty</span>}
                    </div>
                  </div>

                  <p className="text-sm text-gray-700 bg-gray-50 rounded-xl p-3 mb-3">{booking.complaint}</p>

                  {booking.preferred_date && (
                    <p className="text-xs text-gray-500">
                      Preferred: {formatDate(booking.preferred_date)}{booking.preferred_time && ` · ${booking.preferred_time}`}
                    </p>
                  )}
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-white rounded-2xl shadow-sm">
              <Wrench size={48} className="mx-auto text-gray-200 mb-4" />
              <h2 className="text-lg font-semibold text-gray-600 mb-2">No service bookings</h2>
              <p className="text-gray-400 mb-6">Book a service or installation for your products</p>
              <Link href="/services" className="btn-primary">Book Service</Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
