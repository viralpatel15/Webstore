"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import Link from "next/link";
import { MessageSquare, Clock, ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useAuthStore } from "@/store/auth";
import api from "@/lib/api";
import { formatDate } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  contacted: "bg-indigo-100 text-indigo-700",
  quotation_sent: "bg-amber-100 text-amber-700",
  negotiation: "bg-orange-100 text-orange-700",
  won: "bg-green-100 text-green-700",
  lost: "bg-red-100 text-red-700",
};

export default function MyInquiriesPage() {
  const { user, isAuthenticated } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated()) router.push("/login");
  }, [isAuthenticated, router]);

  const { data: inquiries, isLoading } = useQuery({
    queryKey: ["my-inquiries"],
    queryFn: () => api.get("/inquiries?size=50").then((r) => r.data.items),
    enabled: !!user,
  });

  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 py-10">
          <div className="flex items-center gap-3 mb-8">
            <Link href="/dashboard" className="text-gray-400 hover:text-gray-600"><ArrowLeft size={20} /></Link>
            <h1 className="text-2xl font-heading font-bold text-gray-900">My Inquiries</h1>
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
          ) : inquiries?.length ? (
            <div className="space-y-4">
              {inquiries.map((inq: { inquiry_number: string; status: string; message?: string; created_at: string; source: string }, i: number) => (
                <motion.div
                  key={inq.inquiry_number}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.07 }}
                  className="bg-white rounded-2xl p-6 shadow-sm"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-bold text-gray-900">{inq.inquiry_number}</p>
                      <p className="text-xs text-gray-400 flex items-center gap-1 mt-1">
                        <Clock size={10} /> {formatDate(inq.created_at)} · via {inq.source}
                      </p>
                    </div>
                    <span className={`text-xs font-semibold px-3 py-1 rounded-full capitalize ${STATUS_COLORS[inq.status] || "bg-gray-100 text-gray-600"}`}>
                      {inq.status.replace("_", " ")}
                    </span>
                  </div>
                  {inq.message && <p className="text-sm text-gray-700 bg-gray-50 rounded-xl p-3">{inq.message}</p>}
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-white rounded-2xl shadow-sm">
              <MessageSquare size={48} className="mx-auto text-gray-200 mb-4" />
              <h2 className="text-lg font-semibold text-gray-600 mb-2">No inquiries yet</h2>
              <p className="text-gray-400 mb-6">Have questions? Get in touch with our team.</p>
              <Link href="/contact" className="btn-primary">Contact Us</Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
