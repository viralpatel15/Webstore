"use client";

import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Paperclip, Upload, Trash2, FileText, Image, File,
  ChevronDown, ChevronUp, ExternalLink,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "@/lib/api";
import { formatDate } from "@/lib/utils";

type AttachmentType = "drawing" | "boq" | "site_image" | "product_catalog" | "technical_document" | "other";

interface Attachment {
  id: number;
  type: AttachmentType;
  filename: string;
  url: string;
  size_bytes: number | null;
  created_at: string;
}

const TYPE_OPTIONS: { value: AttachmentType; label: string }[] = [
  { value: "drawing",            label: "Drawing" },
  { value: "boq",               label: "BOQ" },
  { value: "site_image",        label: "Site Image" },
  { value: "product_catalog",   label: "Product Catalog" },
  { value: "technical_document",label: "Technical Document" },
  { value: "other",             label: "Other" },
];

function fileIcon(filename: string) {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) return Image;
  if (["pdf"].includes(ext)) return FileText;
  return File;
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AttachmentPanel({ quotationId }: { quotationId: number }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [attachmentType, setAttachmentType] = useState<AttachmentType>("other");
  const [uploading, setUploading] = useState(false);

  const { data: attachments = [] } = useQuery<Attachment[]>({
    queryKey: ["attachments", quotationId],
    queryFn: () => api.get(`/quotations/${quotationId}/attachments`).then((r) => r.data),
    enabled: open,
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["attachments", quotationId] });

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/quotations/${quotationId}/attachments/${id}`),
    onSuccess: () => { invalidate(); toast.success("Attachment deleted"); },
    onError: () => toast.error("Failed to delete"),
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { toast.error("File too large (max 20 MB)"); return; }

    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("attachment_type", attachmentType);
    try {
      await api.post(`/quotations/${quotationId}/attachments`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      invalidate();
      toast.success("File uploaded");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
      >
        <span className="flex items-center gap-2">
          <Paperclip size={15} />
          Attachments
          {attachments.length > 0 && (
            <span className="ml-1 bg-gray-100 text-gray-600 text-xs font-bold px-2 py-0.5 rounded-full">
              {attachments.length}
            </span>
          )}
        </span>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-gray-100"
          >
            <div className="px-5 py-4 space-y-4">
              {/* Upload row */}
              <div className="flex gap-2 flex-wrap items-center">
                <select
                  value={attachmentType}
                  onChange={(e) => setAttachmentType(e.target.value as AttachmentType)}
                  className="text-xs border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary-400 bg-white"
                >
                  {TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="flex items-center gap-2 text-xs bg-primary-600 hover:bg-primary-700 text-white font-medium px-3 py-2 rounded-xl disabled:opacity-50 transition-colors"
                >
                  <Upload size={12} /> {uploading ? "Uploading…" : "Upload File"}
                </button>
                <input ref={fileRef} type="file" className="hidden" onChange={handleUpload}
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.dwg,.xlsx,.xls,.docx,.doc,.zip" />
                <p className="text-xs text-gray-400">Max 20 MB</p>
              </div>

              {/* File list */}
              {attachments.length === 0 ? (
                <p className="text-xs text-gray-400 py-1">No attachments yet</p>
              ) : (
                <div className="space-y-2">
                  {attachments.map((att) => {
                    const Icon = fileIcon(att.filename);
                    return (
                      <div key={att.id} className="flex items-center gap-3 p-3 rounded-xl border border-gray-200 group hover:border-primary-200 transition-colors">
                        <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center shrink-0">
                          <Icon size={15} className="text-gray-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-gray-800 truncate">{att.filename}</p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            <span className="capitalize">{att.type.replace("_", " ")}</span>
                            {att.size_bytes && ` · ${formatBytes(att.size_bytes)}`}
                            {` · ${formatDate(att.created_at)}`}
                          </p>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <a href={att.url} target="_blank" rel="noopener noreferrer"
                            className="p-1.5 rounded-lg text-gray-400 hover:text-primary-600 hover:bg-primary-50 transition-colors" title="Open">
                            <ExternalLink size={12} />
                          </a>
                          <button
                            onClick={() => { if (confirm("Delete this attachment?")) remove.mutate(att.id); }}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100" title="Delete">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
