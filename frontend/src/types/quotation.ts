export type CustomerCategory = "retail" | "dealer" | "architect" | "builder" | "contractor";
export type QuotationStatus =
  | "draft" | "pending_approval" | "approved" | "sent" | "viewed"
  | "negotiation" | "revised" | "accepted" | "rejected" | "expired" | "converted";
export type ApprovalLevel = "auto" | "manager" | "director";
export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface QuotationItem {
  id: number;
  product_id: number | null;
  product_name: string;
  product_image: string | null;
  description: string | null;
  quantity: number;
  unit: string;
  rate: number;
  discount_percent: number;
  discount_amount: number;
  tax_percent: number;
  line_subtotal: number;
  line_taxable: number;
  line_tax: number;
  line_total: number;
}

export interface QuotationApproval {
  id: number;
  level: ApprovalLevel;
  status: ApprovalStatus;
  approver_id: number | null;
  discount_percent: number;
  comment: string | null;
  created_at: string;
  decided_at: string | null;
}

export interface Quotation {
  id: number;
  quotation_number: string;
  version: number;
  reference: string;
  is_latest: boolean;
  customer_id: number;
  customer_category: CustomerCategory;
  sales_person_id: number | null;
  status: QuotationStatus;
  project_name: string | null;
  project_location: string | null;
  place_of_supply: string | null;
  is_interstate: boolean;
  quotation_date: string;
  valid_till: string | null;
  subtotal: number;
  discount_total: number;
  taxable_amount: number;
  cgst: number;
  sgst: number;
  igst: number;
  tax_total: number;
  additional_charges: { label: string; amount: number }[] | null;
  additional_charges_total: number;
  grand_total: number;
  effective_discount_percent: number;
  approval_level: ApprovalLevel;
  terms: Record<string, string> | null;
  notes: string | null;
  converted_order_id: number | null;
  items: QuotationItem[];
  approvals: QuotationApproval[];
  created_at: string;
  updated_at: string;
}

export interface PaginatedQuotations {
  items: Quotation[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface QuotationItemCreate {
  product_id?: number;
  product_name?: string;
  description?: string;
  quantity: number;
  unit: string;
  rate?: number;
  discount_percent: number;
  tax_percent: number;
  cost_price?: number;
}

export interface QuotationCreate {
  customer_id: number;
  customer_category: CustomerCategory;
  sales_person_id?: number;
  project_name?: string;
  project_location?: string;
  place_of_supply?: string;
  is_interstate: boolean;
  valid_till?: string;
  additional_charges: { label: string; amount: number }[];
  terms?: Record<string, string>;
  notes?: string;
  items: QuotationItemCreate[];
}

export interface MarginInfo {
  cost_total: number;
  taxable_amount: number;
  gross_profit: number;
  margin_percent: number;
}

export type SendChannel = "email" | "whatsapp";
export type SendStatus = "queued" | "sent" | "delivered" | "failed";

export interface QuotationSend {
  id: number;
  channel: SendChannel;
  recipient: string;
  status: SendStatus;
  pdf_url: string | null;
  sent_at: string | null;
  error: string | null;
  created_at: string;
}
