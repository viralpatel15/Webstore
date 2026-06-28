"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import {
  FileText, CheckCircle, ShoppingCart, XCircle, Clock,
  TrendingUp, Users, Package, ArrowUpRight, Calendar,
} from "lucide-react";

import { AdminLayout } from "@/components/admin/AdminLayout";
import api from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────────

interface PipelineCard {
  created: number; pending_approval: number; approved: number;
  sent: number; accepted: number; converted: number; rejected: number; expired: number;
}
interface ConversionStats {
  total_sent: number; total_accepted: number; total_converted: number;
  acceptance_rate: number; conversion_rate: number;
}
interface MonthlyPoint {
  month: string; created: number; accepted: number; converted: number; value: number;
}
interface TopProduct {
  product_name: string; qty: number; revenue: number;
}
interface TopSalesperson {
  user_id: number; name: string; quotations: number; converted: number; value: number;
}
interface DashboardData {
  pipeline: PipelineCard;
  conversion: ConversionStats;
  monthly: MonthlyPoint[];
  top_products: TopProduct[];
  top_salespersons: TopSalesperson[];
  pending_followups: number;
}

// ── Small UI helpers ───────────────────────────────────────────────────────

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [0, CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2];

function StatCard({
  icon: Icon, label, value, sub, color,
}: {
  icon: React.ElementType; label: string; value: string | number;
  sub?: string; color: string;
}) {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-5 flex items-start gap-4">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon size={20} />
      </div>
      <div>
        <p className="text-xs text-gray-500 font-medium">{label}</p>
        <p className="text-2xl font-bold text-gray-900 mt-0.5">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function RateBar({ label, rate, color }: { label: string; rate: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-gray-500 mb-1">
        <span>{label}</span>
        <span className="font-semibold text-gray-700">{rate}%</span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.min(rate, 100)}%` }} />
      </div>
    </div>
  );
}

// ── Custom tooltip for recharts ────────────────────────────────────────────

function MoneyTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-4 py-3 text-xs">
      <p className="font-semibold text-gray-700 mb-2">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.name}: {p.dataKey === "value" ? formatCurrency(p.value) : p.value}
        </p>
      ))}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export default function QuotationDashboard() {
  const [year, setYear] = useState(CURRENT_YEAR);

  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["quotation-dashboard", year],
    queryFn: () =>
      api.get("/analytics", { params: year ? { year } : {} }).then((r) => r.data),
  });

  const p = data?.pipeline;
  const c = data?.conversion;

  return (
    <AdminLayout>
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Quotation Dashboard</h1>
            <p className="text-sm text-gray-500 mt-0.5">Pipeline overview &amp; performance analytics</p>
          </div>
          <div className="flex items-center gap-2">
            <Calendar size={15} className="text-gray-400" />
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary-400 bg-white"
            >
              <option value={0}>All time</option>
              {YEAR_OPTIONS.slice(1).map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl h-28 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* Pipeline stat cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              <StatCard icon={FileText}    label="Total Created"   value={p?.created ?? 0}          color="bg-blue-50 text-blue-600" />
              <StatCard icon={Clock}       label="Pending Approval" value={p?.pending_approval ?? 0} color="bg-amber-50 text-amber-600" />
              <StatCard icon={ArrowUpRight} label="Sent / In Progress" value={p?.sent ?? 0}          color="bg-indigo-50 text-indigo-600" />
              <StatCard icon={CheckCircle} label="Accepted"        value={p?.accepted ?? 0}          color="bg-green-50 text-green-600" />
              <StatCard icon={ShoppingCart} label="Converted"      value={p?.converted ?? 0}         color="bg-teal-50 text-teal-600" />
              <StatCard icon={XCircle}     label="Rejected"        value={p?.rejected ?? 0}          color="bg-red-50 text-red-600" />
              <StatCard icon={TrendingUp}  label="Acceptance Rate" value={`${c?.acceptance_rate ?? 0}%`} color="bg-purple-50 text-purple-600" />
              <StatCard icon={Users}       label="Pending Follow-ups" value={data?.pending_followups ?? 0} color="bg-orange-50 text-orange-600" />
            </div>

            {/* Conversion funnel + rate bars */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

              {/* Monthly trend chart */}
              <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-sm font-semibold text-gray-700 mb-4">Monthly Trend</h2>
                {data?.monthly.length === 0 ? (
                  <p className="text-xs text-gray-400 py-8 text-center">No data for this period</p>
                ) : (
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={data?.monthly} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="gCreated" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gConverted" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip content={<MoneyTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area type="monotone" dataKey="created"   name="Created"   stroke="#6366f1" fill="url(#gCreated)"   strokeWidth={2} />
                      <Area type="monotone" dataKey="accepted"  name="Accepted"  stroke="#22c55e" fill="none"             strokeWidth={2} strokeDasharray="4 2" />
                      <Area type="monotone" dataKey="converted" name="Converted" stroke="#14b8a6" fill="url(#gConverted)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* Conversion rates */}
              <div className="bg-white rounded-2xl shadow-sm p-6 flex flex-col gap-6">
                <h2 className="text-sm font-semibold text-gray-700">Conversion Funnel</h2>
                <div className="space-y-5">
                  <RateBar label="Acceptance Rate"  rate={c?.acceptance_rate ?? 0}  color="bg-green-500" />
                  <RateBar label="Conversion Rate"  rate={c?.conversion_rate ?? 0}  color="bg-teal-500" />
                </div>
                <div className="mt-auto space-y-2 border-t border-gray-100 pt-4">
                  {[
                    ["Total Sent/Shared", c?.total_sent ?? 0],
                    ["Accepted", c?.total_accepted ?? 0],
                    ["Converted to Order", c?.total_converted ?? 0],
                  ].map(([k, v]) => (
                    <div key={k as string} className="flex justify-between text-xs">
                      <span className="text-gray-500">{k}</span>
                      <span className="font-semibold text-gray-700">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Revenue chart */}
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h2 className="text-sm font-semibold text-gray-700 mb-4">Monthly Quotation Value</h2>
              {data?.monthly.length === 0 ? (
                <p className="text-xs text-gray-400 py-8 text-center">No data for this period</p>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={data?.monthly} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                    <Tooltip content={<MoneyTooltip />} />
                    <Bar dataKey="value" name="Value" fill="#1e3a5f" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Tables row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Top Products */}
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
                  <Package size={14} /> Top Products by Revenue
                </h2>
                {data?.top_products.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">No data</p>
                ) : (
                  <div className="space-y-2">
                    {data?.top_products.map((prod, i) => (
                      <div key={prod.product_name} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                        <span className="w-5 h-5 rounded-full bg-gray-100 text-[10px] font-bold text-gray-500 flex items-center justify-center shrink-0">
                          {i + 1}
                        </span>
                        <span className="flex-1 text-xs text-gray-800 truncate">{prod.product_name}</span>
                        <span className="text-[10px] text-gray-400 mr-2">qty {prod.qty.toFixed(0)}</span>
                        <span className="text-xs font-semibold text-gray-700">{formatCurrency(prod.revenue)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Salespersons */}
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
                  <Users size={14} /> Top Salespersons
                </h2>
                {data?.top_salespersons.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">No data</p>
                ) : (
                  <div className="space-y-2">
                    {data?.top_salespersons.map((sp, i) => (
                      <div key={sp.user_id} className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
                        <span className="w-5 h-5 rounded-full bg-primary-100 text-[10px] font-bold text-primary-700 flex items-center justify-center shrink-0">
                          {i + 1}
                        </span>
                        <span className="flex-1 text-xs text-gray-800 truncate">{sp.name}</span>
                        <span className="text-[10px] text-gray-400 mr-2">
                          {sp.quotations} qtns · {sp.converted} conv
                        </span>
                        <span className="text-xs font-semibold text-gray-700">{formatCurrency(sp.value)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
