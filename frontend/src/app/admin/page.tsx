"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Package, Users, MessageSquare, Wrench, TrendingUp, ShoppingBag,
  ChevronRight, FileText, Receipt, AlertCircle, CheckCircle2, Clock,
  BarChart3, ArrowUpRight, ArrowDownRight,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend,
} from "recharts";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useAuthStore } from "@/store/auth";
import api from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";

const PIE_COLORS = ["#f59e0b", "#3b82f6", "#10b981", "#6366f1", "#ef4444", "#6b7280"];

function StatCard({
  label, value, sub, icon: Icon, color, href, delta,
}: {
  label: string; value: string | number; sub?: string; icon: React.ElementType;
  color: string; href?: string; delta?: number;
}) {
  const inner = (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl p-5 shadow-sm flex flex-col gap-3 hover:shadow-md transition-shadow"
    >
      <div className="flex items-center justify-between">
        <div className={`w-10 h-10 ${color} rounded-xl flex items-center justify-center`}>
          <Icon size={18} className="text-white" />
        </div>
        {delta !== undefined && (
          <span className={`flex items-center text-xs font-medium ${delta >= 0 ? "text-green-600" : "text-red-500"}`}>
            {delta >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {Math.abs(delta)}%
          </span>
        )}
      </div>
      <div>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
        <div className="text-xs text-gray-400 mt-0.5">{label}</div>
        {sub && <div className="text-xs text-gray-500 mt-1">{sub}</div>}
      </div>
    </motion.div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

export default function AdminDashboardPage() {
  const { user } = useAuthStore();
  const [year] = useState<number>(new Date().getFullYear());

  const { data: base } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => api.get("/admin/dashboard").then((r) => r.data),
    enabled: !!user,
  });

  const { data: analytics } = useQuery({
    queryKey: ["analytics", year],
    queryFn: () => api.get("/analytics", { params: { year } }).then((r) => r.data),
    enabled: !!user,
  });

  const pipeline = analytics?.pipeline;
  const conversion = analytics?.conversion;
  const monthly: { month: string; created: number; accepted: number; converted: number; value: number }[] =
    analytics?.monthly ?? [];
  const topProducts: { product_name: string; qty: number; revenue: number }[] =
    analytics?.top_products ?? [];

  // Format monthly for chart (short month label)
  const chartData = monthly.map((m) => ({
    month: m.month.slice(5), // "01" → "01" (we'll format below)
    label: new Date(m.month + "-01").toLocaleString("default", { month: "short" }),
    value: m.value,
    created: m.created,
    converted: m.converted,
  }));

  // Pipeline pie data
  const pipelineSlices = pipeline
    ? [
        { name: "Pending Approval", value: pipeline.pending_approval },
        { name: "Approved/Sent", value: pipeline.sent },
        { name: "Accepted", value: pipeline.accepted },
        { name: "Converted", value: pipeline.converted },
        { name: "Rejected", value: pipeline.rejected },
        { name: "Expired", value: pipeline.expired },
      ].filter((s) => s.value > 0)
    : [];

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-500 text-sm">Welcome back, {user?.full_name} — {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>

        {/* KPI Cards — Row 1: Orders & Revenue */}
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Orders & Revenue</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Total Revenue" value={formatCurrency(base?.total_sales ?? 0)} icon={TrendingUp} color="bg-emerald-500" href="/admin/orders" />
            <StatCard label="This Month" value={formatCurrency(base?.monthly_revenue ?? 0)} icon={BarChart3} color="bg-blue-500" />
            <StatCard label="Total Orders" value={base?.total_orders ?? 0} icon={Package} color="bg-indigo-500" href="/admin/orders" />
            <StatCard label="Pending Orders" value={base?.pending_orders ?? 0} sub="Awaiting confirmation" icon={Clock} color="bg-amber-500" href="/admin/orders?status=pending" />
          </div>
        </div>

        {/* KPI Cards — Row 2: Quotation Pipeline */}
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Quotation Pipeline</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <StatCard label="Total Created" value={pipeline?.created ?? 0} icon={FileText} color="bg-gray-500" href="/admin/quotations" />
            <StatCard label="Pending Approval" value={pipeline?.pending_approval ?? 0} icon={AlertCircle} color="bg-orange-500" href="/admin/quotations?status=pending_approval" />
            <StatCard label="Sent to Customer" value={pipeline?.sent ?? 0} icon={ArrowUpRight} color="bg-sky-500" href="/admin/quotations?status=sent" />
            <StatCard label="Accepted" value={pipeline?.accepted ?? 0} icon={CheckCircle2} color="bg-teal-500" href="/admin/quotations?status=accepted" />
            <StatCard label="Converted" value={pipeline?.converted ?? 0} sub={conversion ? `${conversion.conversion_rate}% rate` : undefined} icon={ShoppingBag} color="bg-emerald-600" href="/admin/quotations?status=converted" />
            <StatCard label="Pending Follow-ups" value={analytics?.pending_followups ?? 0} icon={MessageSquare} color="bg-rose-500" href="/admin/inquiries" />
          </div>
        </div>

        {/* KPI Cards — Row 3: Operations */}
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Operations</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="New Customers" value={base?.new_customers ?? 0} sub="This month" icon={Users} color="bg-cyan-500" href="/admin/customers" />
            <StatCard label="New Inquiries" value={base?.new_inquiries ?? 0} icon={MessageSquare} color="bg-violet-500" href="/admin/inquiries" />
            <StatCard label="Pending Services" value={base?.pending_services ?? 0} icon={Wrench} color="bg-red-500" href="/admin/services" />
            <StatCard label="Acceptance Rate" value={conversion ? `${conversion.acceptance_rate}%` : "—"} sub="Accepted / Sent" icon={TrendingUp} color="bg-pink-500" />
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Monthly Quotation Value */}
          <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-1">Monthly Quotation Value ({year})</h3>
            <p className="text-xs text-gray-400 mb-5">Total value of quotations created each month</p>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} labelFormatter={(l) => `Month: ${l}`} />
                <Bar dataKey="value" name="Value" fill="#d4842e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Pipeline Pie */}
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-1">Pipeline Status</h3>
            <p className="text-xs text-gray-400 mb-4">Current quotation distribution</p>
            {pipelineSlices.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={pipelineSlices} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3} dataKey="value">
                    {pipelineSlices.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => v} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[240px] flex items-center justify-center text-gray-400 text-sm">No data yet</div>
            )}
          </div>
        </div>

        {/* Charts Row 2 */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Conversion trend */}
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-1">Quotation Trend</h3>
            <p className="text-xs text-gray-400 mb-5">Created vs Converted per month</p>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="created" name="Created" stroke="#6366f1" strokeWidth={2} dot={{ fill: "#6366f1", r: 3 }} />
                <Line type="monotone" dataKey="converted" name="Converted" stroke="#10b981" strokeWidth={2} dot={{ fill: "#10b981", r: 3 }} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Top Products */}
          <div className="bg-white rounded-2xl p-6 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-1">Top Products by Revenue</h3>
            <p className="text-xs text-gray-400 mb-4">From quotations this year</p>
            {topProducts.length > 0 ? (
              <div className="space-y-3">
                {topProducts.slice(0, 7).map((p, i) => {
                  const max = topProducts[0]?.revenue || 1;
                  return (
                    <div key={i}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-700 truncate max-w-[60%]">{p.product_name}</span>
                        <span className="font-medium text-gray-900">{formatCurrency(p.revenue)}</span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-400 rounded-full" style={{ width: `${(p.revenue / max) * 100}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-[180px] flex items-center justify-center text-gray-400 text-sm">No product data yet</div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Quick Actions</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "New Quotation", href: "/admin/quotations/new", icon: FileText },
              { label: "View Orders", href: "/admin/orders", icon: Package },
              { label: "Invoices", href: "/admin/invoices", icon: Receipt },
              { label: "Settings", href: "/admin/settings", icon: Wrench },
            ].map(({ label, href, icon: Icon }) => (
              <Link key={href} href={href} className="bg-white rounded-xl p-4 flex items-center justify-between shadow-sm hover:shadow-md transition-shadow group">
                <div className="flex items-center gap-3">
                  <Icon size={18} className="text-primary-600" />
                  <span className="text-sm font-medium text-gray-700">{label}</span>
                </div>
                <ChevronRight size={14} className="text-gray-400 group-hover:text-primary-600 transition-colors" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
