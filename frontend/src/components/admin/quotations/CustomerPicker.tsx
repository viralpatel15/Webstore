"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, X, ChevronDown, ChevronUp, User, Plus, Pencil, Check, MapPin } from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import { CreateCustomerModal } from "./CreateCustomerModal";

export interface CustomerOption {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  address: string | null;
  address_line2: string | null;
  gst_number: string | null;
}

interface Props {
  value: CustomerOption | null;
  onChange: (customer: CustomerOption) => void;
  placeholder?: string;
  error?: string;
}

const INDIA_STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat",
  "Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh",
  "Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan",
  "Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal",
  "Andaman & Nicobar","Chandigarh","Dadra & Nagar Haveli","Daman & Diu","Delhi","Lakshadweep","Puducherry",
];

/* ── Inline address edit panel ──────────────────────────────────────────── */
function AddressEditPanel({
  customer,
  onSaved,
  onCancel,
}: {
  customer: CustomerOption;
  onSaved: (updated: CustomerOption) => void;
  onCancel: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    phone:        customer.phone        ?? "",
    address:      customer.address      ?? "",
    address_line2:customer.address_line2 ?? "",
    city:         customer.city         ?? "",
    state:        customer.state        ?? "",
    pincode:      customer.pincode      ?? "",
    gst_number:   customer.gst_number   ?? "",
  });
  const set = (k: keyof typeof form, v: string) => setForm(f => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () =>
      api.patch(`/admin/users/${customer.id}`, {
        phone:         form.phone        || null,
        address:       form.address      || null,
        address_line2: form.address_line2 || null,
        city:          form.city         || null,
        state:         form.state        || null,
        pincode:       form.pincode      || null,
        gst_number:    form.gst_number   || null,
      }).then(r => r.data),
    onSuccess: (updated: any) => {
      qc.invalidateQueries({ queryKey: ["customer-picker-list"] });
      toast.success("Address saved");
      onSaved({ ...customer, ...updated });
    },
    onError: () => toast.error("Failed to save address"),
  });

  const field = (label: string, key: keyof typeof form, opts?: { placeholder?: string; type?: string }) => (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1">{label}</label>
      <input
        type={opts?.type ?? "text"}
        value={form[key]}
        onChange={e => set(key, e.target.value)}
        placeholder={opts?.placeholder}
        className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-primary-400"
      />
    </div>
  );

  return (
    <div className="mt-3 border border-primary-100 rounded-xl p-4 bg-primary-50/40 space-y-3">
      <p className="text-xs font-semibold text-gray-600 flex items-center gap-1.5">
        <MapPin size={12} className="text-primary-600" /> Billing Address
      </p>

      <div className="grid grid-cols-1 gap-2.5">
        {field("Phone", "phone", { placeholder: "+91 98765 43210", type: "tel" })}
        {field("Address Line 1", "address", { placeholder: "Flat / Building / Street" })}
        {field("Address Line 2", "address_line2", { placeholder: "Area / Landmark (optional)" })}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {field("City", "city", { placeholder: "Ahmedabad" })}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">State</label>
          <select
            value={form.state}
            onChange={e => set("state", e.target.value)}
            className="w-full text-xs border border-gray-200 rounded-lg px-2 py-2 focus:outline-none focus:ring-1 focus:ring-primary-400 bg-white"
          >
            <option value="">— Select —</option>
            {INDIA_STATES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        {field("Pincode", "pincode", { placeholder: "380001" })}
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">GST Number</label>
        <input
          value={form.gst_number}
          onChange={e => set("gst_number", e.target.value.toUpperCase())}
          placeholder="22AAAAA0000A1Z5"
          maxLength={15}
          className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-1 focus:ring-primary-400 font-mono tracking-wider uppercase"
        />
      </div>

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="flex items-center gap-1.5 text-xs bg-primary-600 hover:bg-primary-700 text-white font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50 transition-colors"
        >
          <Check size={11} /> {save.isPending ? "Saving…" : "Save Address"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ── Main CustomerPicker ────────────────────────────────────────────────── */
export function CustomerPicker({ value, onChange, placeholder = "Search by name, email or phone…", error }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editingAddress, setEditingAddress] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const { data: customers = [], isFetching, error: fetchError } = useQuery<CustomerOption[]>({
    queryKey: ["customer-picker-list"],
    queryFn: () =>
      api.get("/admin/users", { params: { role: "customer", size: 500 } })
        .then(r => r.data?.items ?? r.data ?? []),
    enabled: open,
    staleTime: 2 * 60 * 1000,
    gcTime: 0,
    retry: 2,
  });

  const q = query.trim().toLowerCase();
  const filtered = customers.filter(c =>
    !q ||
    c.full_name.toLowerCase().includes(q) ||
    c.email.toLowerCase().includes(q) ||
    (c.phone ?? "").includes(q) ||
    (c.city ?? "").toLowerCase().includes(q)
  );

  const openDropdown = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setDropdownStyle({ position: "fixed", top: rect.bottom + 4, left: rect.left, width: Math.max(rect.width, 300), zIndex: 99999 });
    setOpen(true);
    setQuery("");
    setTimeout(() => searchRef.current?.focus(), 30);
  };

  useEffect(() => {
    if (!open) return;
    const reposition = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      setDropdownStyle(prev => ({ ...prev, top: rect.bottom + 4, left: rect.left, width: Math.max(rect.width, 300) }));
    };
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => { window.removeEventListener("scroll", reposition, true); window.removeEventListener("resize", reposition); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t)) return;
      if (document.getElementById("customer-picker-panel")?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const select = (c: CustomerOption) => { onChange(c); setOpen(false); setQuery(""); setEditingAddress(false); };
  const clear = (e: React.MouseEvent) => { e.stopPropagation(); onChange({ id: 0, full_name: "", email: "", phone: null, city: null, state: null, pincode: null, address: null, address_line2: null, gst_number: null }); setOpen(false); setEditingAddress(false); };

  // Build address summary line
  const addressSummary = value?.id ? [
    value.address,
    value.address_line2,
    value.city,
    value.state,
    value.pincode,
  ].filter(Boolean).join(", ") : null;

  const dropdown = open ? (
    <div id="customer-picker-panel" style={dropdownStyle} className="bg-white rounded-xl border border-gray-200 shadow-2xl flex flex-col">
      <div className="p-2 border-b border-gray-100 shrink-0">
        <div className="flex items-center gap-1.5 border border-gray-200 rounded-lg px-2.5 py-1.5 focus-within:border-primary-400 focus-within:ring-1 focus-within:ring-primary-300 bg-white">
          <Search size={12} className="text-gray-400 shrink-0" />
          <input ref={searchRef} value={query} onChange={e => setQuery(e.target.value)}
            onKeyDown={e => e.key === "Escape" && setOpen(false)}
            placeholder="Name, email or phone…"
            className="flex-1 text-xs outline-none bg-transparent placeholder-gray-400 min-w-0" />
          {query && <button type="button" onClick={() => setQuery("")} className="text-gray-400 hover:text-gray-600"><X size={11} /></button>}
        </div>
      </div>

      <div className="overflow-y-auto" style={{ maxHeight: 240 }}>
        {fetchError ? (
          <div className="flex flex-col items-center py-6 text-red-400 gap-1 text-xs"><User size={18} /><p>Failed to load customers</p></div>
        ) : isFetching ? (
          <div className="flex items-center justify-center py-6 text-gray-400 text-xs gap-2">
            <div className="w-3 h-3 border-2 border-gray-300 border-t-primary-500 rounded-full animate-spin" />Loading…
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-6 text-gray-400 gap-1 text-xs"><User size={18} /><p>No customers found</p></div>
        ) : (
          <ul>
            {filtered.map(c => (
              <li key={c.id}>
                <button type="button" onClick={() => select(c)}
                  className="w-full text-left px-3 py-2.5 hover:bg-primary-50 transition-colors border-b border-gray-50 last:border-0 flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center shrink-0 mt-0.5">
                    <span className="text-[10px] font-bold text-primary-700">{c.full_name.charAt(0).toUpperCase()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-800 truncate">{c.full_name}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5 flex gap-2 truncate">
                      <span>{c.email}</span>
                      {c.phone && <span>{c.phone}</span>}
                      {c.city && <span>{c.city}</span>}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-gray-100 p-2 shrink-0">
        <button type="button" onClick={() => { setOpen(false); setShowCreate(true); }}
          className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-primary-600 hover:text-primary-800 hover:bg-primary-50 rounded-lg px-3 py-2 transition-colors">
          <Plus size={13} /> Create Customer
        </button>
      </div>
    </div>
  ) : null;

  return (
    <div>
      {/* Trigger */}
      <button ref={triggerRef} type="button"
        onClick={open ? () => setOpen(false) : openDropdown}
        className={`w-full flex items-center justify-between gap-1 text-sm border rounded-xl px-3 py-2.5 bg-white text-left transition-colors ${
          error ? "border-red-400 ring-1 ring-red-300" : open ? "border-primary-400 ring-2 ring-primary-300" : "border-gray-200 hover:border-primary-300"
        }`}>
        {value?.id ? (
          <span className="flex-1 min-w-0">
            <span className="font-medium text-gray-800 truncate block">{value.full_name}</span>
            <span className="text-xs text-gray-400 truncate block">{value.email}{value.phone ? ` · ${value.phone}` : ""}</span>
          </span>
        ) : (
          <span className="flex-1 text-gray-400 text-sm">{placeholder}</span>
        )}
        <span className="flex items-center gap-1 shrink-0 text-gray-400 ml-1">
          {value?.id && <span role="button" onClick={clear} className="hover:text-red-500 transition-colors p-0.5"><X size={12} /></span>}
          {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </span>
      </button>
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}

      {/* Address summary + edit when a customer is selected */}
      {value?.id && !editingAddress && (
        <div className="mt-2 flex items-start justify-between gap-2 px-1">
          <div className="flex-1 min-w-0">
            {addressSummary ? (
              <p className="text-xs text-gray-500 flex items-start gap-1">
                <MapPin size={11} className="text-gray-400 mt-0.5 shrink-0" />
                <span className="truncate">{addressSummary}</span>
                {value.gst_number && <span className="ml-1 font-mono text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">GST: {value.gst_number}</span>}
              </p>
            ) : (
              <p className="text-xs text-gray-400 italic">No billing address — add one</p>
            )}
          </div>
          <button type="button" onClick={() => setEditingAddress(true)}
            className="flex items-center gap-1 text-xs text-primary-600 hover:text-primary-800 font-medium shrink-0 transition-colors">
            <Pencil size={11} /> {addressSummary ? "Edit" : "Add Address"}
          </button>
        </div>
      )}

      {/* Inline address edit */}
      {value?.id && editingAddress && (
        <AddressEditPanel
          customer={value}
          onSaved={updated => { onChange(updated); setEditingAddress(false); }}
          onCancel={() => setEditingAddress(false)}
        />
      )}

      {typeof window !== "undefined" && dropdown ? createPortal(dropdown, document.body) : null}

      {showCreate && (
        <CreateCustomerModal
          onClose={() => setShowCreate(false)}
          onCreated={c => { setShowCreate(false); onChange(c); setEditingAddress(true); }}
        />
      )}
    </div>
  );
}
