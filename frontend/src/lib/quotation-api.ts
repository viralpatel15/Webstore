import api from "@/lib/api";
import type {
  Quotation, PaginatedQuotations, QuotationCreate, MarginInfo, QuotationSend,
} from "@/types/quotation";

export const quotationApi = {
  list: (params?: {
    page?: number; size?: number; status?: string; customer_id?: number; latest_only?: boolean;
  }) => api.get<PaginatedQuotations>("/quotations", { params }).then((r) => r.data),

  get: (id: number) => api.get<Quotation>(`/quotations/${id}`).then((r) => r.data),

  create: (body: QuotationCreate) =>
    api.post<Quotation>("/quotations", body).then((r) => r.data),

  update: (id: number, body: Partial<QuotationCreate>) =>
    api.patch<Quotation>(`/quotations/${id}`, body).then((r) => r.data),

  submit: (id: number) =>
    api.post<Quotation>(`/quotations/${id}/submit`).then((r) => r.data),

  decide: (id: number, approve: boolean, comment?: string) =>
    api.post<Quotation>(`/quotations/${id}/decision`, { approve, comment }).then((r) => r.data),

  revise: (id: number) =>
    api.post<Quotation>(`/quotations/${id}/revise`).then((r) => r.data),

  convert: (id: number) =>
    api.post<{ message: string }>(`/quotations/${id}/convert`).then((r) => r.data),

  margin: (id: number) =>
    api.get<MarginInfo>(`/quotations/${id}/margin`).then((r) => r.data),

  revisions: (id: number) =>
    api.get<Quotation[]>(`/quotations/${id}/revisions`).then((r) => r.data),

  sendEmail: (id: number, recipient: string) =>
    api.post<QuotationSend>(`/quotations/${id}/send-email`, { recipient }).then((r) => r.data),

  sendWhatsapp: (id: number, recipient: string) =>
    api.post<QuotationSend>(`/quotations/${id}/send-whatsapp`, { recipient }).then((r) => r.data),

  sends: (id: number) =>
    api.get<QuotationSend[]>(`/quotations/${id}/sends`).then((r) => r.data),

  pdfUrl: (id: number) => `/api/v1/quotations/${id}/pdf`,
};
