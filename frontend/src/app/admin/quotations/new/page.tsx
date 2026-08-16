"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { ArrowLeft, Plus, Trash2, Save } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

import { AdminLayout } from "@/components/admin/AdminLayout";
import {
  LineItemsTable,
  emptyItem,
  computeItem,
  type LineItem,
} from "@/components/admin/quotations/LineItemsTable";
import { CustomerPicker, type CustomerOption } from "@/components/admin/quotations/CustomerPicker";
import { quotationApi } from "@/lib/quotation-api";
import { formatCurrency } from "@/lib/utils";
import type { CustomerCategory } from "@/types/quotation";

const schema = z.object({
  customer_id: z.number({ required_error: "Customer is required" }).min(1),
  customer_category: z.enum(["retail", "dealer", "architect", "builder", "contractor"]),
  project_name: z.string().optional(),
  project_location: z.string().optional(),
  place_of_supply: z.string().optional(),
  is_interstate: z.boolean(),
  valid_till: z.string().optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const CATEGORY_OPTIONS: { value: CustomerCategory; label: string }[] = [
  { value: "retail", label: "Retail" },
  { value: "dealer", label: "Dealer" },
  { value: "architect", label: "Architect" },
  { value: "builder", label: "Builder" },
  { value: "contractor", label: "Contractor" },
];

const TERMS_DEFAULTS = {
  delivery: "4–6 weeks from order confirmation",
  payment: "50% advance, 50% before dispatch",
  warranty: "2 years manufacturer warranty",
  installation: "Installation by certified technicians only",
};

export default function NewQuotationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<LineItem[]>([emptyItem()]);
  const [additionalCharges, setAdditionalCharges] = useState<{ label: string; amount: number }[]>([]);
  const [terms, setTerms] = useState(TERMS_DEFAULTS);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption | null>(null);

  // Banner shown when converted from an inquiry
  const fromInquiry = searchParams.get("inquiry_number");

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      customer_category: "retail",
      is_interstate: false,
    },
  });

  // Pre-fill from inquiry conversion
  useEffect(() => {
    const cid = searchParams.get("customer_id");
    const cname = searchParams.get("customer_name");
    const phone = searchParams.get("phone");
    const email = searchParams.get("email");
    const message = searchParams.get("message");
    const productIdsRaw = searchParams.get("product_ids");

    if (cid) {
      setValue("customer_id", Number(cid));
      if (cname) {
        setSelectedCustomer({
          id: Number(cid),
          full_name: cname,
          email: email || "",
          phone: phone || null,
          gst_number: null,
          city: null,
          state: null,
          pincode: null,
          address: null,
          address_line2: null,
        });
      }
    }

    if (message) {
      setValue("notes", message);
    }

    if (productIdsRaw) {
      try {
        const ids: number[] = JSON.parse(productIdsRaw);
        if (ids.length > 0) {
          // Fetch product details for each id and build line items
          Promise.all(
            ids.map((id) =>
              fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/v1/products/id/${id}`)
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null)
            )
          ).then((products) => {
            const fetched = products.filter(Boolean);
            if (fetched.length > 0) {
              setItems(
                fetched.map((p: any) => {
                  const rate = p.sale_price ?? p.price ?? 0;
                  const tax_percent = p.gst_rate ?? 18;
                  const base: Omit<LineItem, "_key" | "line_subtotal" | "discount_amount" | "line_taxable" | "line_tax" | "line_total"> = {
                    product_id: p.id,
                    product_name: p.name,
                    description: p.short_description || "",
                    quantity: 1,
                    unit: "nos",
                    rate,
                    discount_percent: 0,
                    tax_percent,
                    cost_price: 0,
                  };
                  return { _key: Math.random().toString(36).slice(2), ...base, ...computeItem(base) };
                })
              );
            }
          });
        }
      } catch {
        // ignore malformed product_ids
      }
    }
  }, []);

  const category = watch("customer_category") as CustomerCategory;

  const create = useMutation({
    mutationFn: (body: Parameters<typeof quotationApi.create>[0]) => quotationApi.create(body),
    onSuccess: (q) => {
      toast.success(`Quotation ${q.reference} created`);
      router.push(`/admin/quotations/${q.id}`);
    },
    onError: (err: any) => {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to create quotation");
    },
  });

  const onSubmit = (values: FormValues) => {
    if (items.every((it) => !it.product_name && !it.product_id)) {
      toast.error("Add at least one line item");
      return;
    }
    create.mutate({
      customer_id: values.customer_id,
      customer_category: values.customer_category,
      project_name: values.project_name,
      project_location: values.project_location,
      place_of_supply: values.place_of_supply,
      is_interstate: values.is_interstate,
      valid_till: values.valid_till || undefined,
      notes: values.notes,
      additional_charges: additionalCharges,
      terms,
      items: items.map((it) => ({
        product_id: it.product_id,
        product_name: it.product_name || undefined,
        description: it.description || undefined,
        quantity: it.quantity,
        unit: it.unit,
        rate: it.rate,
        discount_percent: it.discount_percent,
        tax_percent: it.tax_percent,
        cost_price: it.cost_price || undefined,
      })),
    });
  };

  const addCharge = () =>
    setAdditionalCharges((prev) => [...prev, { label: "", amount: 0 }]);
  const removeCharge = (i: number) =>
    setAdditionalCharges((prev) => prev.filter((_, idx) => idx !== i));
  const updateCharge = (i: number, key: "label" | "amount", val: string | number) =>
    setAdditionalCharges((prev) =>
      prev.map((c, idx) => (idx === i ? { ...c, [key]: val } : c)),
    );

  const chargesTotal = additionalCharges.reduce((s, c) => s + (c.amount || 0), 0);
  const itemsTotal = items.reduce((s, it) => s + it.line_total, 0);
  const grandTotal = itemsTotal + chargesTotal;

  return (
    <AdminLayout>
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link
            href="/admin/quotations"
            className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="text-2xl font-heading font-bold text-gray-900">New Quotation</h1>
            <p className="text-gray-500 text-sm">Fill in the details to create a draft quotation</p>
          </div>
        </div>

        {/* Inquiry conversion banner */}
        {fromInquiry && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
            <span className="font-semibold">Converting inquiry {fromInquiry}</span>
            <span className="text-amber-700">
              {" "}— Customer, contact details, inquiry message (as notes), and products from the inquiry have been pre-filled. Review and submit.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Customer & Project */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl shadow-sm p-6 space-y-4"
          >
            <h2 className="font-semibold text-gray-800 text-base">Customer & Project</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Customer */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Customer <span className="text-red-500">*</span>
                </label>
                <CustomerPicker
                  value={selectedCustomer}
                  onChange={(c) => {
                    const valid = c.id > 0 ? c : null;
                    setSelectedCustomer(valid);
                    setValue("customer_id", c.id > 0 ? c.id : 0, { shouldValidate: true });
                  }}
                  error={errors.customer_id?.message}
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Customer Category</label>
                <select
                  {...register("customer_category")}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 bg-white"
                >
                  {CATEGORY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-400 mt-1">
                  Rates auto-adjust based on category pricing rules
                </p>
              </div>

              {/* Project Name */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Project Name</label>
                <input
                  {...register("project_name")}
                  placeholder="e.g. Green Park Bungalow"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                />
              </div>

              {/* Project Location */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Project Location</label>
                <input
                  {...register("project_location")}
                  placeholder="e.g. Ahmedabad, Gujarat"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                />
              </div>

              {/* Place of Supply */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Place of Supply (State)</label>
                <input
                  {...register("place_of_supply")}
                  placeholder="e.g. Gujarat"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                />
              </div>

              {/* Valid Till */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Valid Till</label>
                <input
                  type="date"
                  {...register("valid_till")}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                />
              </div>
            </div>

            {/* Interstate toggle */}
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <div
                role="checkbox"
                aria-checked={watch("is_interstate")}
                onClick={() => setValue("is_interstate", !watch("is_interstate"))}
                className={`relative w-10 h-5 rounded-full transition-colors ${
                  watch("is_interstate") ? "bg-primary-600" : "bg-gray-200"
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                    watch("is_interstate") ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </div>
              <span className="text-sm text-gray-700">
                Inter-state supply (IGST applies instead of CGST+SGST)
              </span>
            </label>
          </motion.div>

          {/* Line Items */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="bg-white rounded-2xl shadow-sm p-6 space-y-4"
          >
            <h2 className="font-semibold text-gray-800 text-base">Products & Line Items</h2>
            <LineItemsTable
              items={items}
              onChange={setItems}
              category={category}
            />
          </motion.div>

          {/* Additional Charges */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-2xl shadow-sm p-6 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-gray-800 text-base">Additional Charges</h2>
              <button
                type="button"
                onClick={addCharge}
                className="flex items-center gap-1 text-xs text-primary-600 hover:text-primary-800 font-medium"
              >
                <Plus size={13} /> Add Charge
              </button>
            </div>
            {additionalCharges.length === 0 && (
              <p className="text-xs text-gray-400">
                e.g. Transportation, Installation, Packaging…
              </p>
            )}
            {additionalCharges.map((c, i) => (
              <div key={i} className="flex items-center gap-3">
                <input
                  value={c.label}
                  onChange={(e) => updateCharge(i, "label", e.target.value)}
                  placeholder="Label (e.g. Transportation)"
                  className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
                />
                <input
                  type="number"
                  min={0}
                  value={c.amount}
                  onChange={(e) => updateCharge(i, "amount", +e.target.value || 0)}
                  placeholder="Amount"
                  className="w-36 border border-gray-200 rounded-xl px-3 py-2 text-sm text-right focus:outline-none focus:ring-2 focus:ring-primary-400"
                />
                <button
                  type="button"
                  onClick={() => removeCharge(i)}
                  className="text-red-400 hover:text-red-600 p-1"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {chargesTotal > 0 && (
              <div className="flex justify-end text-sm text-gray-600">
                Charges Total: <span className="font-semibold ml-2">{formatCurrency(chargesTotal)}</span>
              </div>
            )}
          </motion.div>

          {/* Terms & Conditions */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="bg-white rounded-2xl shadow-sm p-6 space-y-4"
          >
            <h2 className="font-semibold text-gray-800 text-base">Terms & Conditions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(["delivery", "payment", "warranty", "installation"] as const).map((key) => (
                <div key={key}>
                  <label className="block text-xs font-medium text-gray-600 mb-1 capitalize">
                    {key} Terms
                  </label>
                  <textarea
                    rows={2}
                    value={terms[key]}
                    onChange={(e) => setTerms((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none"
                  />
                </div>
              ))}
            </div>
          </motion.div>

          {/* Notes */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white rounded-2xl shadow-sm p-6"
          >
            <label className="block text-xs font-medium text-gray-600 mb-2">Internal Notes</label>
            <textarea
              {...register("notes")}
              rows={3}
              placeholder="Notes visible only to your team…"
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none"
            />
          </motion.div>

          {/* Footer */}
          <div className="flex items-center justify-between bg-white rounded-2xl shadow-sm p-5 flex-wrap gap-4">
            <div>
              <p className="text-xs text-gray-500">Estimated Grand Total</p>
              <p className="text-2xl font-bold text-primary-700">{formatCurrency(grandTotal)}</p>
              <p className="text-xs text-gray-400">(final total calculated server-side)</p>
            </div>
            <div className="flex gap-3">
              <Link
                href="/admin/quotations"
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={create.isPending}
                className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white text-sm font-medium px-6 py-2.5 rounded-xl transition-colors"
              >
                <Save size={15} />
                {create.isPending ? "Saving…" : "Save as Draft"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
}
