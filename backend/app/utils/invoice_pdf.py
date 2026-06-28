"""GST-compliant Tax Invoice PDF generator (ReportLab)."""
from __future__ import annotations

import io
import os
from datetime import datetime
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, Table,
    TableStyle, Image, HRFlowable, KeepTogether,
)

_FONTS_DIR    = os.path.join(os.path.dirname(__file__), "..", "fonts")
_FONT_REGULAR = "Helvetica"
_FONT_BOLD    = "Helvetica-Bold"


def _register_fonts():
    global _FONT_REGULAR, _FONT_BOLD
    try:
        reg  = os.path.join(_FONTS_DIR, "DejaVuSans.ttf")
        bold = os.path.join(_FONTS_DIR, "DejaVuSans-Bold.ttf")
        if os.path.exists(reg) and os.path.exists(bold):
            pdfmetrics.registerFont(TTFont("DejaVuSans",      reg))
            pdfmetrics.registerFont(TTFont("DejaVuSans-Bold", bold))
            _FONT_REGULAR = "DejaVuSans"
            _FONT_BOLD    = "DejaVuSans-Bold"
    except Exception:
        pass


_register_fonts()

W, H   = A4
MARGIN = 12 * mm
TW     = W - 2 * MARGIN


def _fmt_inr(v: float) -> str:
    return f"₹{v:,.2f}"


def _styles(primary: str, accent: str) -> dict:
    PRIMARY  = colors.HexColor(primary)
    ACCENT   = colors.HexColor(accent)
    MID_GRAY = colors.HexColor("#6b7280")
    WHITE    = colors.white
    R, B = _FONT_REGULAR, _FONT_BOLD
    base = getSampleStyleSheet()

    def S(name, **kw):
        kw.setdefault("fontName", R)
        return ParagraphStyle(name, parent=base["Normal"], **kw)

    return {
        "title":      S("title",      fontSize=18, textColor=PRIMARY, fontName=B),
        "sub":        S("sub",        fontSize=8,  textColor=ACCENT),
        "company":    S("co",         fontSize=11, textColor=PRIMARY, fontName=B),
        "body":       S("body",       fontSize=7.5, textColor=colors.black, leading=10),
        "label":      S("label",      fontSize=7,  textColor=MID_GRAY, leading=9),
        "value":      S("value",      fontSize=8.5, textColor=colors.black, fontName=B, leading=11),
        "section":    S("section",    fontSize=8.5, textColor=WHITE, fontName=B, leading=11),
        "th":         S("th",         fontSize=7.5, textColor=WHITE, fontName=B, alignment=TA_CENTER),
        "td":         S("td",         fontSize=7.5, textColor=colors.black, leading=10),
        "td_r":       S("td_r",       fontSize=7.5, textColor=colors.black, alignment=TA_RIGHT, leading=10),
        "td_c":       S("td_c",       fontSize=7.5, textColor=colors.black, alignment=TA_CENTER, leading=10),
        "total_label":S("tl",         fontSize=8,  textColor=colors.black, alignment=TA_RIGHT),
        "total_val":  S("tv",         fontSize=8,  textColor=colors.black, alignment=TA_RIGHT),
        "grand_label":S("gl",         fontSize=10, textColor=WHITE, fontName=B, alignment=TA_RIGHT),
        "grand_val":  S("gv",         fontSize=10, textColor=ACCENT, fontName=B, alignment=TA_RIGHT),
        "footer":     S("footer",     fontSize=6.5, textColor=MID_GRAY, alignment=TA_CENTER),
        "sig_label":  S("sig_label",  fontSize=7.5, textColor=MID_GRAY, alignment=TA_CENTER),
        "_primary":   PRIMARY,
        "_accent":    ACCENT,
        "_mid_gray":  MID_GRAY,
    }


def _section_header(text: str, S: dict, primary) -> Table:
    t = Table([[Paragraph(text, S["section"])]], colWidths=[TW])
    t.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, -1), primary),
        ("TOPPADDING",    (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING",   (0, 0), (-1, -1), 8),
    ]))
    return t


def generate_invoice_pdf(invoice, customer, company: dict) -> bytes:
    company = company or {}
    co_name    = company.get("name", "")
    co_address = company.get("address", "")
    co_phone   = company.get("phone", "")
    co_email   = company.get("email", "")
    co_gst     = company.get("gst_number", "")
    co_pan     = company.get("pan_number", "")
    co_bank    = company.get("bank_name", "")
    co_acc     = company.get("bank_account", "")
    co_ifsc    = company.get("bank_ifsc", "")
    logo_path  = company.get("logo_url", "") or ""

    primary_hex = company.get("brand_primary", "#1e3a5f")
    accent_hex  = company.get("brand_accent",  "#c8960c")
    PRIMARY     = colors.HexColor(primary_hex)
    ACCENT      = colors.HexColor(accent_hex)
    LIGHT_BG    = colors.HexColor("#f5f7fa")
    MID_GRAY    = colors.HexColor("#6b7280")
    ROW_ALT     = colors.HexColor("#eef1f5")

    S = _styles(primary_hex, accent_hex)
    buf = io.BytesIO()

    def _footer(canvas, doc):
        canvas.saveState()
        canvas.setFillColor(PRIMARY)
        canvas.rect(0, 0, W, 10 * mm, fill=1, stroke=0)
        canvas.setFillColor(colors.white)
        canvas.setFont(_FONT_REGULAR, 7)
        footer_txt = co_name
        if co_gst:
            footer_txt += f"  ·  GSTIN: {co_gst}"
        footer_txt += f"  ·  Page {doc.page}"
        canvas.drawCentredString(W / 2, 3.5 * mm, footer_txt)
        canvas.restoreState()

    doc = BaseDocTemplate(
        buf, pagesize=A4,
        leftMargin=MARGIN, rightMargin=MARGIN,
        topMargin=MARGIN, bottomMargin=MARGIN + 10 * mm,
        title=f"Invoice {invoice.invoice_number}",
        author=co_name,
    )
    frame = Frame(MARGIN, MARGIN + 10 * mm, TW, H - 2 * MARGIN - 10 * mm, id="body")
    doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=_footer)])
    story = []

    # ── HEADER ────────────────────────────────────────────────────────────────
    inv_date = str(invoice.invoice_date)[:10] if invoice.invoice_date else datetime.now().strftime("%Y-%m-%d")
    due_date = str(invoice.due_date)[:10] if invoice.due_date else "—"

    left_items = []
    if logo_path and os.path.exists(logo_path):
        left_items.append(Image(logo_path, width=40 * mm, height=14 * mm, kind="proportional"))
        left_items.append(Spacer(1, 2 * mm))
    left_items += [
        Paragraph(co_name, S["company"]),
        Paragraph(co_address, ParagraphStyle("ca", parent=S["body"], textColor=MID_GRAY, fontSize=7)),
        Paragraph(f"☎ {co_phone}  ✉ {co_email}", ParagraphStyle("ci", parent=S["body"], textColor=MID_GRAY, fontSize=7)),
    ]
    if co_gst:
        left_items.append(Paragraph(f"GSTIN: {co_gst}", ParagraphStyle("cg", parent=S["body"], textColor=MID_GRAY, fontSize=7)))
    if co_pan:
        left_items.append(Paragraph(f"PAN: {co_pan}", ParagraphStyle("cp", parent=S["body"], textColor=MID_GRAY, fontSize=7)))

    right_items = [
        Paragraph("TAX INVOICE", ParagraphStyle("ti", parent=S["title"], alignment=TA_RIGHT)),
        Paragraph(invoice.invoice_number, ParagraphStyle("in", parent=S["sub"], fontSize=10, fontName=_FONT_BOLD, alignment=TA_RIGHT)),
        Spacer(1, 1 * mm),
        Paragraph(f"Date: {inv_date}", ParagraphStyle("id", parent=S["label"], alignment=TA_RIGHT)),
        Paragraph(f"Due: {due_date}", ParagraphStyle("dd", parent=S["label"], alignment=TA_RIGHT)),
        Paragraph(
            f"Supply: {'Inter-state (IGST)' if invoice.is_interstate else 'Intra-state (CGST+SGST)'}",
            ParagraphStyle("sup", parent=S["label"], alignment=TA_RIGHT)
        ),
    ]
    if invoice.place_of_supply:
        right_items.append(Paragraph(f"Place of Supply: {invoice.place_of_supply}", ParagraphStyle("pos", parent=S["label"], alignment=TA_RIGHT)))

    header_tbl = Table([[left_items, right_items]], colWidths=[TW * 0.55, TW * 0.45])
    header_tbl.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    story.append(header_tbl)
    story.append(Spacer(1, 3 * mm))
    story.append(HRFlowable(width="100%", thickness=1.5, color=ACCENT, spaceAfter=3 * mm))

    # ── BILL TO ───────────────────────────────────────────────────────────────
    story.append(_section_header("BILL TO", S, PRIMARY))
    story.append(Spacer(1, 1.5 * mm))

    bill_name    = invoice.billing_name or (customer.full_name if customer else "—")
    bill_address = invoice.billing_address or (customer.address if customer else "—")
    bill_gst     = invoice.billing_gst or (customer.gst_number if customer else None)
    bill_email   = customer.email if customer else ""
    bill_phone   = customer.phone if customer else ""

    bill_data = [
        [Paragraph("Name", S["label"]), Paragraph("Address", S["label"]), Paragraph("GSTIN", S["label"])],
        [Paragraph(bill_name, S["value"]), Paragraph(bill_address or "—", S["body"]), Paragraph(bill_gst or "—", S["value"])],
        [Paragraph(bill_email, S["body"]), Paragraph("", S["body"]), Paragraph(bill_phone, S["body"])],
    ]
    bill_tbl = Table(bill_data, colWidths=[TW * 0.33] * 3)
    bill_tbl.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, 0), LIGHT_BG),
        ("GRID",          (0, 0), (-1, -1), 0.25, colors.HexColor("#d1d5db")),
        ("TOPPADDING",    (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING",   (0, 0), (-1, -1), 6),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 6),
    ]))
    story.append(bill_tbl)
    story.append(Spacer(1, 3 * mm))

    # ── LINE ITEMS ────────────────────────────────────────────────────────────
    story.append(_section_header("ITEMS", S, PRIMARY))
    story.append(Spacer(1, 1.5 * mm))

    col_pct = [0.04, 0.28, 0.08, 0.14, 0.08, 0.08, 0.15, 0.15]
    col_w   = [TW * p for p in col_pct]
    headers = ["#", "Description", "Qty", f"Rate (₹)", "Disc%", "GST%", "Taxable (₹)", "Total (₹)"]
    rows = [[Paragraph(h, S["th"]) for h in headers]]

    items = invoice.items or []
    for i, it in enumerate(items, 1):
        qty       = it.get("quantity", 1)
        rate      = it.get("rate", 0)
        disc_pct  = it.get("discount_percent", 0)
        gst_pct   = it.get("tax_percent", 18)
        subtotal  = qty * rate
        taxable   = subtotal * (1 - disc_pct / 100)
        total     = taxable * (1 + gst_pct / 100)
        rows.append([
            Paragraph(str(i),                       S["td_c"]),
            Paragraph(it.get("product_name", ""),   S["td"]),
            Paragraph(f"{qty} {it.get('unit','nos')}",   S["td_c"]),
            Paragraph(_fmt_inr(rate),               S["td_r"]),
            Paragraph(f"{disc_pct:.1f}%",           S["td_c"]),
            Paragraph(f"{gst_pct:.0f}%",            S["td_c"]),
            Paragraph(_fmt_inr(taxable),            S["td_r"]),
            Paragraph(_fmt_inr(it.get("line_total", total)), S["td_r"]),
        ])

    items_tbl = Table(rows, colWidths=col_w, repeatRows=1)
    items_tbl.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, 0), PRIMARY),
        ("ROWBACKGROUNDS",(0, 1), (-1, -1), [colors.white, ROW_ALT]),
        ("GRID",          (0, 0), (-1, -1), 0.25, colors.HexColor("#d1d5db")),
        ("VALIGN",        (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING",    (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING",   (0, 0), (-1, -1), 4),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 4),
    ]))
    story.append(items_tbl)
    story.append(Spacer(1, 3 * mm))

    # ── TOTALS ────────────────────────────────────────────────────────────────
    LW = TW * 0.65
    VW = TW * 0.35

    def _srow(label, value, bold=False):
        fn = _FONT_BOLD if bold else _FONT_REGULAR
        return [
            Paragraph(label, ParagraphStyle("sl", parent=S["total_label"], fontName=fn)),
            Paragraph(value, ParagraphStyle("sv", parent=S["total_val"],   fontName=fn)),
        ]

    summary = []
    summary.append(_srow("Subtotal", _fmt_inr(invoice.subtotal)))
    if invoice.discount_total:
        summary.append(_srow("Discount (−)", _fmt_inr(invoice.discount_total)))
    summary.append(_srow("Taxable Amount", _fmt_inr(invoice.taxable_amount)))
    if invoice.is_interstate:
        summary.append(_srow("IGST", _fmt_inr(invoice.igst)))
    else:
        summary.append(_srow("CGST", _fmt_inr(invoice.cgst)))
        summary.append(_srow("SGST", _fmt_inr(invoice.sgst)))

    summary_tbl = Table(summary, colWidths=[LW, VW])
    summary_tbl.setStyle(TableStyle([
        ("GRID",       (0, 0), (-1, -1), 0.25, colors.HexColor("#e5e7eb")),
        ("BACKGROUND", (0, 0), (-1, -1), LIGHT_BG),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING",   (0, 0), (-1, -1), 8),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 8),
    ]))
    grand_tbl = Table([[
        Paragraph("GRAND TOTAL", S["grand_label"]),
        Paragraph(_fmt_inr(invoice.grand_total), S["grand_val"]),
    ]], colWidths=[LW, VW])
    grand_tbl.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, -1), PRIMARY),
        ("TOPPADDING",    (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING",   (0, 0), (-1, -1), 8),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 8),
    ]))
    story.append(KeepTogether([
        _section_header("SUMMARY", S, PRIMARY),
        Spacer(1, 1.5 * mm),
        summary_tbl,
        grand_tbl,
        Spacer(1, 3 * mm),
    ]))

    # ── BANK DETAILS ─────────────────────────────────────────────────────────
    if co_bank or co_acc:
        bank_text = []
        if co_bank:
            bank_text.append(f"Bank: {co_bank}")
        if co_acc:
            bank_text.append(f"Account No: {co_acc}")
        if co_ifsc:
            bank_text.append(f"IFSC: {co_ifsc}")
        bank_para = Paragraph("  |  ".join(bank_text), ParagraphStyle("bk", parent=S["body"], textColor=MID_GRAY))
        bank_box = Table([[bank_para]], colWidths=[TW])
        bank_box.setStyle(TableStyle([
            ("BACKGROUND",    (0, 0), (-1, -1), LIGHT_BG),
            ("TOPPADDING",    (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING",   (0, 0), (-1, -1), 10),
        ]))
        story.append(KeepTogether([
            _section_header("PAYMENT DETAILS", S, PRIMARY),
            Spacer(1, 1.5 * mm),
            bank_box,
            Spacer(1, 3 * mm),
        ]))

    # ── SIGNATORY ─────────────────────────────────────────────────────────────
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#d1d5db"), spaceAfter=4 * mm))
    sig_box = Table(
        [[Spacer(1, 12 * mm)],
         [HRFlowable(width=40 * mm, thickness=0.75, color=PRIMARY)],
         [Paragraph("Authorised Signatory", S["sig_label"])],
         [Paragraph(co_name, ParagraphStyle("cn_s", parent=S["sig_label"], fontName=_FONT_BOLD))]],
        colWidths=[TW * 0.30],
    )
    sig_box.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "CENTER"), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    story.append(sig_box)

    doc.build(story)
    return buf.getvalue()
