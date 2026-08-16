"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Building2, Phone, Mail, Globe, Save, Users, Tag, Shield,
  ChevronDown, ChevronUp, Percent, UserPlus, Pencil, Check, X,
  CreditCard, Receipt,
} from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import PermissionGuard from "@/components/admin/PermissionGuard";
import toast from "react-hot-toast";
import { api } from "@/lib/api";

// ── Types ─────────────────────────────────────────────────────────────────────
type CompanySettings = {
  name?: string; tagline?: string; address?: string; city?: string;
  state?: string; pincode?: string; phone?: string; email?: string;
  website?: string; gst_number?: string; pan_number?: string;
  bank_name?: string; bank_account?: string; bank_ifsc?: string; bank_branch?: string;
  brand_primary?: string; brand_accent?: string;
  quotation_validity_days?: number;
  quotation_prefix?: string; order_prefix?: string;
  inquiry_prefix?: string; invoice_prefix?: string;
  default_terms?: Record<string, string>;
  frontend_url?: string;
  facebook_url?: string;
  instagram_url?: string;
  youtube_url?: string;
};
type PricingRule = { id: number; customer_category: string; discount_percent: number };
type StaffUser = { id: number; full_name: string; email: string; role: string; is_active: boolean };

const CATEGORIES = ["retail", "dealer", "architect", "builder", "contractor"];
const ROLES = ["admin", "sales", "engineer"];

// ── Section wrapper ───────────────────────────────────────────────────────────
function Section({ title, icon: Icon, children, delay = 0 }: {
  title: string; icon: React.ElementType; children: React.ReactNode; delay?: number;
}) {
  const [open, setOpen] = useState(true);
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="bg-white rounded-2xl shadow-sm overflow-hidden"
    >
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
      >
        <span className="flex items-center gap-2 font-semibold text-gray-800">
          <Icon size={18} className="text-primary-600" /> {title}
        </span>
        {open ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
      </button>
      {open && <div className="px-6 pb-6 pt-0">{children}</div>}
    </motion.div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function AdminSettingsPage() {
  const [co, setCo] = useState<CompanySettings>({});
  const [pricing, setPricing] = useState<PricingRule[]>([]);
  const [thresholds, setThresholds] = useState({ auto_approve_max: 10, manager_max: 20 });
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [loadingCo, setLoadingCo] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editDiscount, setEditDiscount] = useState(0);
  const [inviteForm, setInviteForm] = useState({ full_name: "", email: "", phone: "", role: "sales" });
  const [inviting, setInviting] = useState(false);
  const [editRole, setEditRole] = useState<{ id: number; role: string } | null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    try {
      const [coRes, pricingRes, staffRes] = await Promise.all([
        api.get("/settings/company"),
        api.get("/settings/pricing"),
        api.get("/settings/users"),
      ]);
      setCo(coRes.data);
      setPricing(pricingRes.data.category_discounts || []);
      setThresholds(pricingRes.data.approval_thresholds || { auto_approve_max: 10, manager_max: 20 });
      setStaff(staffRes.data);
    } catch {
      toast.error("Failed to load settings");
    }
  }

  async function saveCompany() {
    setLoadingCo(true);
    try {
      await api.put("/settings/company", co);
      toast.success("Company settings saved");
    } catch {
      toast.error("Failed to save");
    } finally {
      setLoadingCo(false);
    }
  }

  async function saveDiscount(category: string, discount: number) {
    try {
      await api.put("/settings/pricing/category", { customer_category: category, discount_percent: discount });
      setPricing(prev => prev.map(r => r.customer_category === category ? { ...r, discount_percent: discount } : r));
      toast.success(`${category} discount updated`);
      setEditingCategory(null);
    } catch {
      toast.error("Failed to update discount");
    }
  }

  async function saveThresholds() {
    try {
      await api.put("/settings/pricing/approval-thresholds", thresholds);
      toast.success("Approval thresholds saved");
    } catch {
      toast.error("Failed to save thresholds");
    }
  }

  async function inviteUser() {
    if (!inviteForm.full_name || !inviteForm.email) return toast.error("Name and email required");
    setInviting(true);
    try {
      const res = await api.post("/settings/users/invite", inviteForm);
      toast.success(`User invited! Temp password: ${res.data.temp_password}`, { duration: 10000 });
      setInviteForm({ full_name: "", email: "", phone: "", role: "sales" });
      load();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Failed to invite";
      toast.error(msg);
    } finally {
      setInviting(false);
    }
  }

  async function updateRole(userId: number, role: string) {
    try {
      await api.patch(`/settings/users/${userId}/role`, { role });
      setStaff(prev => prev.map(u => u.id === userId ? { ...u, role } : u));
      toast.success("Role updated");
      setEditRole(null);
    } catch {
      toast.error("Failed to update role");
    }
  }

  async function deactivateUser(userId: number) {
    if (!confirm("Deactivate this user?")) return;
    try {
      await api.delete(`/settings/users/${userId}`);
      setStaff(prev => prev.map(u => u.id === userId ? { ...u, is_active: false } : u));
      toast.success("User deactivated");
    } catch {
      toast.error("Failed");
    }
  }

  const field = (label: string, key: keyof CompanySettings, type = "text", span = false) => (
    <div key={key} className={span ? "sm:col-span-2" : ""}>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      {type === "textarea" ? (
        <textarea
          rows={2}
          value={(co[key] as string) || ""}
          onChange={e => setCo({ ...co, [key]: e.target.value })}
          className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none"
        />
      ) : (
        <input
          type={type}
          value={(co[key] as string | number) || ""}
          onChange={e => setCo({ ...co, [key]: type === "number" ? Number(e.target.value) : e.target.value })}
          className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
        />
      )}
    </div>
  );

  return (
    <AdminLayout><PermissionGuard module="Settings">
      <div className="p-4 sm:p-6 max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-heading font-bold text-gray-900">Settings</h1>
          <p className="text-gray-500 text-sm">Configure your application — all changes reflect immediately in PDFs, emails, and business logic.</p>
        </div>

        {/* Company Information */}
        <Section title="Company Information" icon={Building2} delay={0}>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            {field("Company Name", "name")}
            {field("Tagline", "tagline")}
            {field("Phone", "phone", "tel")}
            {field("Email", "email", "email")}
            {field("Website", "website")}
            {field("GST Number (GSTIN)", "gst_number")}
            {field("PAN Number", "pan_number")}
            {field("Address", "address", "textarea", true)}
            {field("City", "city")}
            {field("State", "state")}
            {field("Pincode", "pincode")}
            {field("Frontend URL (for customer portal links)", "frontend_url", "text", true)}
            {field("Facebook URL", "facebook_url")}
            {field("Instagram URL", "instagram_url")}
            {field("YouTube URL", "youtube_url")}
          </div>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Brand Primary Color</label>
              <div className="flex items-center gap-3">
                <input type="color" value={co.brand_primary || "#1e3a5f"} onChange={e => setCo({ ...co, brand_primary: e.target.value })} className="w-10 h-10 rounded cursor-pointer border border-gray-200" />
                <input value={co.brand_primary || "#1e3a5f"} onChange={e => setCo({ ...co, brand_primary: e.target.value })} className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Brand Accent Color</label>
              <div className="flex items-center gap-3">
                <input type="color" value={co.brand_accent || "#c8960c"} onChange={e => setCo({ ...co, brand_accent: e.target.value })} className="w-10 h-10 rounded cursor-pointer border border-gray-200" />
                <input value={co.brand_accent || "#c8960c"} onChange={e => setCo({ ...co, brand_accent: e.target.value })} className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
              </div>
            </div>
          </div>
          <button onClick={saveCompany} disabled={loadingCo} className="mt-5 btn-primary flex items-center gap-2 py-2.5 px-6">
            <Save size={16} /> {loadingCo ? "Saving…" : "Save Company Info"}
          </button>
        </Section>

        {/* Banking */}
        <Section title="Banking Details" icon={CreditCard} delay={0.05}>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            {field("Bank Name", "bank_name")}
            {field("Account Number", "bank_account")}
            {field("IFSC Code", "bank_ifsc")}
            {field("Branch", "bank_branch")}
          </div>
          <button onClick={saveCompany} className="mt-5 btn-primary flex items-center gap-2 py-2.5 px-6">
            <Save size={16} /> Save Banking Details
          </button>
        </Section>

        {/* Number Series */}
        <Section title="Number Series & Quotation Settings" icon={Receipt} delay={0.1}>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            {field("Quotation Prefix (e.g. QTN)", "quotation_prefix")}
            {field("Order Prefix (e.g. ORD)", "order_prefix")}
            {field("Inquiry Prefix (e.g. INQ)", "inquiry_prefix")}
            {field("Invoice Prefix (e.g. INV)", "invoice_prefix")}
            {field("Default Quotation Validity (days)", "quotation_validity_days", "number")}
          </div>
          <button onClick={saveCompany} className="mt-5 btn-primary flex items-center gap-2 py-2.5 px-6">
            <Save size={16} /> Save Series Settings
          </button>
        </Section>

        {/* Pricing Rules */}
        <Section title="Category Discount Rules" icon={Percent} delay={0.15}>
          <p className="text-sm text-gray-500 mt-2 mb-4">Set the default discount percentage off MRP for each customer category. These drive automatic rate calculation when creating quotations.</p>
          <div className="space-y-2">
            {CATEGORIES.map(cat => {
              const rule = pricing.find(r => r.customer_category === cat);
              const discountVal = rule?.discount_percent ?? 0;
              const isEditing = editingCategory === cat;
              return (
                <div key={cat} className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                  <span className="capitalize font-medium text-gray-700">{cat}</span>
                  <div className="flex items-center gap-3">
                    {isEditing ? (
                      <>
                        <input
                          type="number" min={0} max={100} step={0.5}
                          value={editDiscount}
                          onChange={e => setEditDiscount(Number(e.target.value))}
                          className="w-20 border border-gray-300 rounded-lg px-2 py-1 text-sm text-right"
                        />
                        <span className="text-gray-500 text-sm">%</span>
                        <button onClick={() => saveDiscount(cat, editDiscount)} className="text-green-600 hover:text-green-700"><Check size={16} /></button>
                        <button onClick={() => setEditingCategory(null)} className="text-red-500 hover:text-red-600"><X size={16} /></button>
                      </>
                    ) : (
                      <>
                        <span className="text-gray-800 font-semibold">{discountVal}%</span>
                        <button onClick={() => { setEditingCategory(cat); setEditDiscount(discountVal); }} className="text-gray-400 hover:text-primary-600"><Pencil size={15} /></button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Section>

        {/* Approval Thresholds */}
        <Section title="Approval Thresholds" icon={Shield} delay={0.2}>
          <p className="text-sm text-gray-500 mt-2 mb-4">Set the discount % thresholds that trigger manager or director approval on quotations.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Auto-Approve Max (%)</label>
              <input type="number" min={0} max={100} value={thresholds.auto_approve_max} onChange={e => setThresholds({ ...thresholds, auto_approve_max: Number(e.target.value) })} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
              <p className="text-xs text-gray-400 mt-1">Discounts up to this % are auto-approved</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Manager Approval Max (%)</label>
              <input type="number" min={0} max={100} value={thresholds.manager_max} onChange={e => setThresholds({ ...thresholds, manager_max: Number(e.target.value) })} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
              <p className="text-xs text-gray-400 mt-1">Above this % requires director approval</p>
            </div>
          </div>
          <button onClick={saveThresholds} className="mt-5 btn-primary flex items-center gap-2 py-2.5 px-6">
            <Save size={16} /> Save Thresholds
          </button>
        </Section>

        {/* Invite User */}
        <Section title="Invite Staff Member" icon={UserPlus} delay={0.25}>
          <div className="grid sm:grid-cols-2 gap-4 mt-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input value={inviteForm.full_name} onChange={e => setInviteForm({ ...inviteForm, full_name: e.target.value })} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" value={inviteForm.email} onChange={e => setInviteForm({ ...inviteForm, email: e.target.value })} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone (optional)</label>
              <input type="tel" value={inviteForm.phone} onChange={e => setInviteForm({ ...inviteForm, phone: e.target.value })} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
              <select value={inviteForm.role} onChange={e => setInviteForm({ ...inviteForm, role: e.target.value })} className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white">
                {ROLES.map(r => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
              </select>
            </div>
          </div>
          <button onClick={inviteUser} disabled={inviting} className="mt-5 btn-primary flex items-center gap-2 py-2.5 px-6">
            <UserPlus size={16} /> {inviting ? "Creating…" : "Create Staff Account"}
          </button>
          <p className="text-xs text-gray-400 mt-2">A temporary password will be shown — share it with the new user so they can log in and change it.</p>
        </Section>

        {/* Staff Management */}
        <Section title="Staff Management" icon={Users} delay={0.3}>
          <div className="mt-4 space-y-2">
            {staff.length === 0 && <p className="text-sm text-gray-400">No staff users yet.</p>}
            {staff.map(u => (
              <div key={u.id} className={`flex items-center justify-between rounded-xl px-4 py-3 ${u.is_active ? "bg-gray-50" : "bg-red-50 opacity-60"}`}>
                <div>
                  <p className="font-medium text-gray-800 text-sm">{u.full_name}</p>
                  <p className="text-xs text-gray-400">{u.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {editRole?.id === u.id ? (
                    <>
                      <select
                        value={editRole.role}
                        onChange={e => setEditRole({ ...editRole, role: e.target.value })}
                        className="border border-gray-300 rounded-lg px-2 py-1 text-sm bg-white"
                      >
                        {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                      <button onClick={() => updateRole(editRole.id, editRole.role)} className="text-green-600"><Check size={15} /></button>
                      <button onClick={() => setEditRole(null)} className="text-red-500"><X size={15} /></button>
                    </>
                  ) : (
                    <>
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full ${u.role === "admin" ? "bg-purple-100 text-purple-700" : u.role === "sales" ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"}`}>{u.role}</span>
                      {u.is_active && (
                        <>
                          <button onClick={() => setEditRole({ id: u.id, role: u.role })} className="text-gray-400 hover:text-primary-600 ml-1"><Pencil size={14} /></button>
                          <button onClick={() => deactivateUser(u.id)} className="text-gray-300 hover:text-red-500"><X size={14} /></button>
                        </>
                      )}
                      {!u.is_active && <span className="text-xs text-red-500 font-medium">Inactive</span>}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Section>

      </div>
    </PermissionGuard></AdminLayout>
  );
}
