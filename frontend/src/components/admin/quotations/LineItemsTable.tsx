"use client";

import { useCallback } from "react";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { CustomerCategory } from "@/types/quotation";
import { ProductPicker } from "./ProductPicker";
import type { ProductOption } from "./ProductPicker";

export interface LineItem {
  _key: string; // client-only stable key for list rendering
  product_id?: number;
  product_name: string;
  description: string;
  quantity: number;
  unit: string;
  rate: number;
  discount_percent: number;
  tax_percent: number;
  cost_price: number;
  // computed (client-side)
  line_subtotal: number;
  discount_amount: number;
  line_taxable: number;
  line_tax: number;
  line_total: number;
}

export function computeItem(item: Omit<LineItem, "_key" | "line_subtotal" | "discount_amount" | "line_taxable" | "line_tax" | "line_total">): Pick<LineItem, "line_subtotal" | "discount_amount" | "line_taxable" | "line_tax" | "line_total"> {
  const line_subtotal = +(item.quantity * item.rate).toFixed(2);
  const discount_amount = +(line_subtotal * (item.discount_percent / 100)).toFixed(2);
  const line_taxable = +(line_subtotal - discount_amount).toFixed(2);
  const line_tax = +(line_taxable * (item.tax_percent / 100)).toFixed(2);
  const line_total = +(line_taxable + line_tax).toFixed(2);
  return { line_subtotal, discount_amount, line_taxable, line_tax, line_total };
}

export function emptyItem(): LineItem {
  return {
    _key: Math.random().toString(36).slice(2),
    product_name: "",
    description: "",
    quantity: 1,
    unit: "nos",
    rate: 0,
    discount_percent: 0,
    tax_percent: 18,
    cost_price: 0,
    line_subtotal: 0,
    discount_amount: 0,
    line_taxable: 0,
    line_tax: 0,
    line_total: 0,
  };
}

// Category multiplier off MRP, matching backend CATEGORY_DISCOUNT
const CATEGORY_DISCOUNT: Record<CustomerCategory, number> = {
  retail: 0,
  dealer: 0.25,
  architect: 0.20,
  builder: 0.28,
  contractor: 0.22,
};

export function defaultRate(mrp: number, salePrice: number | null, category: CustomerCategory): number {
  if (category === "retail") return salePrice ?? mrp;
  return +(mrp * (1 - CATEGORY_DISCOUNT[category])).toFixed(2);
}

interface Props {
  items: LineItem[];
  onChange: (items: LineItem[]) => void;
  category: CustomerCategory;
}

export function LineItemsTable({ items, onChange, category }: Props) {
  const update = useCallback(
    (index: number, patch: Partial<LineItem>) => {
      const next = items.map((it, i) => {
        if (i !== index) return it;
        const merged = { ...it, ...patch };
        return { ...merged, ...computeItem(merged) };
      });
      onChange(next);
    },
    [items, onChange],
  );

  const selectProduct = (index: number, p: ProductOption | null, customName?: string) => {
    if (!p) {
      update(index, { product_id: undefined, product_name: customName ?? "" });
      return;
    }
    update(index, {
      product_id: p.id,
      product_name: p.name,
      description: p.short_description || "",
      rate: defaultRate(p.price, p.sale_price, category),
    });
  };

  const addRow = () => onChange([...items, emptyItem()]);
  const removeRow = (index: number) => onChange(items.filter((_, i) => i !== index));

  const totals = items.reduce(
    (acc, it) => ({
      subtotal: acc.subtotal + it.line_subtotal,
      discount: acc.discount + it.discount_amount,
      taxable: acc.taxable + it.line_taxable,
      tax: acc.tax + it.line_tax,
      total: acc.total + it.line_total,
    }),
    { subtotal: 0, discount: 0, taxable: 0, tax: 0, total: 0 },
  );

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="w-6 px-2" />
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 w-52">Product</th>
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500">Description</th>
              <th className="px-3 py-2.5 text-right text-xs font-semibold text-gray-500 w-20">Qty</th>
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 w-16">Unit</th>
              <th className="px-3 py-2.5 text-right text-xs font-semibold text-gray-500 w-28">Rate (₹)</th>
              <th className="px-3 py-2.5 text-right text-xs font-semibold text-gray-500 w-20">Disc %</th>
              <th className="px-3 py-2.5 text-right text-xs font-semibold text-gray-500 w-20">GST %</th>
              <th className="px-3 py-2.5 text-right text-xs font-semibold text-gray-500 w-28">Total</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((item, i) => (
              <tr key={item._key} className="group hover:bg-blue-50/30 transition-colors">
                <td className="px-2 text-gray-300 cursor-grab">
                  <GripVertical size={14} />
                </td>
                {/* Product picker */}
                <td className="px-3 py-2">
                  <ProductPicker
                    value={item.product_id ? { id: item.product_id, name: item.product_name } : (item.product_name || null)}
                    onChange={(p, customName) => selectProduct(i, p, customName)}
                  />
                </td>
                {/* Description */}
                <td className="px-3 py-2">
                  <input
                    value={item.description}
                    onChange={(e) => update(i, { description: e.target.value })}
                    placeholder="Optional description"
                    className="w-full text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-400"
                  />
                </td>
                {/* Qty */}
                <td className="px-3 py-2">
                  <input
                    type="number" min={0.01} step={0.01}
                    value={item.quantity}
                    onChange={(e) => update(i, { quantity: +e.target.value || 1 })}
                    className="w-full text-xs text-right border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-400"
                  />
                </td>
                {/* Unit */}
                <td className="px-3 py-2">
                  <select
                    value={item.unit}
                    onChange={(e) => update(i, { unit: e.target.value })}
                    className="w-full text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-400 bg-white"
                  >
                    {["nos", "set", "sqft", "rft", "kg", "ltr"].map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </td>
                {/* Rate */}
                <td className="px-3 py-2">
                  <input
                    type="number" min={0} step={0.01}
                    value={item.rate}
                    onChange={(e) => update(i, { rate: +e.target.value || 0 })}
                    className="w-full text-xs text-right border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-400"
                  />
                </td>
                {/* Disc % */}
                <td className="px-3 py-2">
                  <input
                    type="number" min={0} max={100} step={0.1}
                    value={item.discount_percent}
                    onChange={(e) => update(i, { discount_percent: +e.target.value || 0 })}
                    className="w-full text-xs text-right border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-400"
                  />
                </td>
                {/* GST % */}
                <td className="px-3 py-2">
                  <select
                    value={item.tax_percent}
                    onChange={(e) => update(i, { tax_percent: +e.target.value })}
                    className="w-full text-xs border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary-400 bg-white"
                  >
                    {[0, 5, 12, 18, 28].map((t) => (
                      <option key={t} value={t}>{t}%</option>
                    ))}
                  </select>
                </td>
                {/* Total */}
                <td className="px-3 py-2 text-right font-semibold text-gray-800 whitespace-nowrap">
                  {formatCurrency(item.line_total)}
                  {item.discount_percent > 0 && (
                    <p className="text-[10px] text-green-600 font-normal">
                      -{formatCurrency(item.discount_amount)} off
                    </p>
                  )}
                </td>
                {/* Remove */}
                <td className="px-2 py-2">
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeRow(i)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-red-400 hover:text-red-600 p-1"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add row */}
      <button
        type="button"
        onClick={addRow}
        className="flex items-center gap-2 text-sm text-primary-600 hover:text-primary-800 font-medium"
      >
        <Plus size={15} /> Add Line Item
      </button>

      {/* Totals summary */}
      <div className="flex justify-end">
        <div className="w-72 space-y-1 text-sm border-t border-gray-200 pt-3">
          <div className="flex justify-between text-gray-500">
            <span>Subtotal</span><span>{formatCurrency(totals.subtotal)}</span>
          </div>
          {totals.discount > 0 && (
            <div className="flex justify-between text-green-600">
              <span>Discount</span><span>− {formatCurrency(totals.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-gray-500">
            <span>Taxable Amount</span><span>{formatCurrency(totals.taxable)}</span>
          </div>
          <div className="flex justify-between text-gray-500">
            <span>GST</span><span>{formatCurrency(totals.tax)}</span>
          </div>
          <div className="flex justify-between font-bold text-gray-900 text-base border-t border-gray-200 pt-2 mt-2">
            <span>Total</span><span className="text-primary-700">{formatCurrency(totals.total)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
