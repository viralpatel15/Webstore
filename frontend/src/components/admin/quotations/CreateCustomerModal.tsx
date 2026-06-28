"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X, User } from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import type { CustomerOption } from "./CustomerPicker";

const INDIA_STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat",
  "Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh",
  "Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan",
  "Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal",
  "Andaman & Nicobar","Chandigarh","Dadra & Nagar Haveli","Daman & Diu","Delhi",
  "Lakshadweep","Puducherry",
];

interface Props {
  onClose: () => void;
  onCreated: (customer: CustomerOption) => void;
}

export function CreateCustomerModal({ onClose, onCreated }: Props) {
  const qc = useQueryClient();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    address: "",
    address_line2: "",
    city: "",
    state: "",
    pincode: "",
    gst_number: "",
  });

  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});

  const set = (field: keyof typeof form, value: string) =>
    setForm(f => ({ ...f, [field]: value }));

  const validate = () => {
    const e: Partial<Record<keyof typeof form, string>> = {};
    if (!form.full_name.trim()) e.full_name = "Name is required";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Invalid email";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const create = useMutation({
    mutationFn: () =>
      api.post("/admin/users", {
        full_name:     form.full_name.trim(),
        email:         form.email.trim(),
        phone:         form.phone.trim()        || null,
        address:       form.address.trim()      || null,
        address_line2: form.address_line2.trim()|| null,
        city:          form.city.trim()         || null,
        state:         form.state               || null,
        pincode:       form.pincode.trim()      || null,
        gst_number:    form.gst_number.trim()   || null,
      }).then(r => r.data),
    onSuccess: (c: any) => {
      qc.invalidateQueries({ queryKey: ["customer-picker-list"] });
      toast.success(`Customer "${c.full_name}" created`);
      onCreated({
        id:            c.id,
        full_name:     c.full_name,
        email:         c.email,
        phone:         c.phone         ?? null,
        address:       c.address       ?? null,
        address_line2: c.address_line2 ?? null,
        city:          c.city          ?? null,
        state:         c.state         ?? null,
        pincode:       c.pincode       ?? null,
        gst_number:    c.gst_number    ?? null,
      });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.detail ?? "Failed to create customer";
      toast.error(typeof msg === "string" ? msg : "Failed to create customer");
    },
  });

  const inp = (
    label: string,
    field: keyof typeof form,
    opts?: { placeholder?: string; type?: string; required?: boolean; mono?: boolean; maxLength?: number; uppercase?: boolean }
  ) => (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">
        {label}{opts?.required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <input
        type={opts?.type ?? "text"}
        value={form[field]}
        maxLength={opts?.maxLength}
        onChange={e => set(field, opts?.uppercase ? e.target.value.toUpperCase() : e.target.value)}
        placeholder={opts?.placeholder}
        className={`w-full text-sm border rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-400 ${
          opts?.mono ? "font-mono tracking-wider" : ""
        } ${errors[field] ? "border-red-400" : "border-gray-200"}`}
      />
      {errors[field] && <p className="text-xs text-red-500 mt-1">{errors[field]}</p>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center">
              <User size={15} className="text-primary-700" />
            </div>
            <h2 className="font-semibold text-gray-800">Create New Customer</h2>
          </div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Scrollable form body */}
        <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">

          {/* Basic info */}
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Basic Info</p>

          {inp("Full Name", "full_name", { placeholder: "e.g. Rajesh Mehta", required: true })}

          <div className="grid grid-cols-2 gap-3">
            {inp("Email", "email", { placeholder: "rajesh@example.com", type: "email", required: true })}
            {inp("Phone No", "phone", { placeholder: "+91 98765 43210", type: "tel" })}
          </div>

          {/* Billing address */}
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider pt-2">Billing Address</p>

          {inp("Address Line 1", "address", { placeholder: "Flat / Building / Street" })}
          {inp("Address Line 2", "address_line2", { placeholder: "Area / Landmark (optional)" })}

          <div className="grid grid-cols-3 gap-3">
            {inp("City", "city", { placeholder: "Ahmedabad" })}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">State</label>
              <select
                value={form.state}
                onChange={e => set("state", e.target.value)}
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white"
              >
                <option value="">— Select —</option>
                {INDIA_STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            {inp("Pincode", "pincode", { placeholder: "380001" })}
          </div>

          {/* GST */}
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider pt-2">GST Details</p>
          {inp("GST Number", "gst_number", {
            placeholder: "22AAAAA0000A1Z5",
            mono: true,
            maxLength: 15,
            uppercase: true,
          })}

          <p className="text-xs text-gray-400 pt-1">
            A temporary password will be auto-generated. The customer can reset it via forgot password.
          </p>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2 shrink-0">
          <button type="button" onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 font-medium transition-colors">
            Cancel
          </button>
          <button type="button" disabled={create.isPending} onClick={() => { if (validate()) create.mutate(); }}
            className="px-5 py-2 text-sm bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-xl disabled:opacity-50 transition-colors">
            {create.isPending ? "Creating…" : "Create & Select"}
          </button>
        </div>
      </div>
    </div>
  );
}
