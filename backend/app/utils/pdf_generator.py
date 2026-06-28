"""Branded PDF quotation generator using ReportLab."""
from __future__ import annotations

import io
import os
import qrcode
import qrcode.image.pil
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

# ── Register DejaVu Sans (bundled, supports ₹ ☎ ✉ and all Unicode) ────────────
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
            pdfmetrics.registerFontFamily(
                "DejaVuSans",
                normal="DejaVuSans", bold="DejaVuSans-Bold",
                italic="DejaVuSans", boldItalic="DejaVuSans-Bold",
            )
            _FONT_REGULAR = "DejaVuSans"
            _FONT_BOLD    = "DejaVuSans-Bold"
    except Exception:
        pass  # fall back to Helvetica

_register_fonts()

# ── Brand colours ──────────────────────────────────────────────────────────────
PRIMARY  = colors.HexColor("#1e3a5f")
ACCENT   = colors.HexColor("#c8960c")
LIGHT_BG = colors.HexColor("#f5f7fa")
MID_GRAY = colors.HexColor("#6b7280")
ROW_ALT  = colors.HexColor("#eef1f5")
WHITE    = colors.white

W, H   = A4          # 595.28 × 841.89 pt
MARGIN = 12 * mm     # reduced from 18 mm
TW     = W - 2 * MARGIN   # usable content width

# ── Helpers ────────────────────────────────────────────────────────────────────

def _fmt_inr(amount: float) -> str:
    return f"₹{amount:,.2f}"   # ₹ as unicode codepoint — works with Arial

def _today() -> str:
    return datetime.now().strftime("%d %b %Y")

def _styles() -> dict:
    base = getSampleStyleSheet()
    R, B = _FONT_REGULAR, _FONT_BOLD

    def S(name, **kw):
        kw.setdefault("fontName", R)
        return ParagraphStyle(name, parent=base["Normal"], **kw)

    return {
        "company":     S("company",    fontSize=17, textColor=PRIMARY, leading=21, fontName=B),
        "tagline":     S("tagline",    fontSize=8,  textColor=ACCENT,  leading=10),
        "ref":         S("ref",        fontSize=14, textColor=PRIMARY,  fontName=B, alignment=TA_RIGHT),
        "ref_sub":     S("ref_sub",    fontSize=8,  textColor=MID_GRAY, alignment=TA_RIGHT),
        "section":     S("section",    fontSize=8.5, textColor=WHITE,   fontName=B, alignment=TA_LEFT, leading=11),
        "label":       S("label",      fontSize=7,  textColor=MID_GRAY, leading=9),
        "value":       S("value",      fontSize=8.5, textColor=colors.black, leading=11, fontName=B),
        "body":        S("body",       fontSize=7.5, textColor=colors.black, leading=10),
        "th":          S("th",         fontSize=7.5, textColor=WHITE,    fontName=B, alignment=TA_CENTER, leading=10),
        "td":          S("td",         fontSize=7.5, textColor=colors.black, leading=10),
        "td_r":        S("td_r",       fontSize=7.5, textColor=colors.black, leading=10, alignment=TA_RIGHT),
        "td_c":        S("td_c",       fontSize=7.5, textColor=colors.black, leading=10, alignment=TA_CENTER),
        "td_sm":       S("td_sm",      fontSize=6.5, textColor=MID_GRAY, leading=9),
        "total_label": S("total_label",fontSize=8.5, textColor=colors.black, alignment=TA_RIGHT),
        "total_val":   S("total_val",  fontSize=8.5, textColor=colors.black, alignment=TA_RIGHT),
        "grand_label": S("grand_label",fontSize=10,  textColor=WHITE,   fontName=B, alignment=TA_RIGHT),
        "grand_val":   S("grand_val",  fontSize=10,  textColor=ACCENT,  fontName=B, alignment=TA_RIGHT),
        "terms_head":  S("terms_head", fontSize=8.5, textColor=PRIMARY, fontName=B, leading=12),
        "terms_body":  S("terms_body", fontSize=8,   textColor=MID_GRAY, leading=11),
        "footer":      S("footer",     fontSize=6.5, textColor=MID_GRAY, alignment=TA_CENTER, leading=9),
        "sig_label":   S("sig_label",  fontSize=7.5, textColor=MID_GRAY, alignment=TA_CENTER),
    }

def _section_header(text: str, styles: dict) -> Table:
    """Full-width navy banner for section titles."""
    t = Table([[Paragraph(text, styles["section"])]], colWidths=[TW])
    t.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, -1), PRIMARY),
        ("TOPPADDING",    (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING",   (0, 0), (-1, -1), 8),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 8),
    ]))
    return t

def _make_qr(url: str) -> io.BytesIO:
    qr = qrcode.QRCode(version=1, box_size=4, border=2)
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#1e3a5f", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return buf

# ── Main builder ───────────────────────────────────────────────────────────────

def generate_quotation_pdf(
    quotation: dict,
    company: dict | None = None,
    portal_url: str = "",
) -> bytes:
    company = company or {}
    company_name    = company.get("name",       "")
    company_address = company.get("address",    "")
    company_phone   = company.get("phone",      "")
    company_email   = company.get("email",      "")
    company_gst     = company.get("gst_number", "")
    logo_path       = company.get("logo_path",  "") or company.get("logo_url", "")

    S   = _styles()
    buf = io.BytesIO()

    doc = BaseDocTemplate(
        buf, pagesize=A4,
        leftMargin=MARGIN, rightMargin=MARGIN,
        topMargin=MARGIN,  bottomMargin=MARGIN + 10 * mm,
        title=f"Quotation {quotation.get('reference', '')}",
        author=company_name,
    )
    frame = Frame(MARGIN, MARGIN + 10 * mm, TW, H - 2 * MARGIN - 10 * mm, id="body")

    def _footer(canvas, doc):
        canvas.saveState()
        canvas.setFillColor(PRIMARY)
        canvas.rect(0, 0, W, 10 * mm, fill=1, stroke=0)
        canvas.setFillColor(WHITE)
        canvas.setFont(_FONT_REGULAR, 7)
        canvas.drawCentredString(
            W / 2, 3.5 * mm,
            f"{company_name}  ·  {company_address}  ·  GSTIN: {company_gst}  ·  Page {doc.page}"
        )
        canvas.restoreState()

    doc.addPageTemplates([PageTemplate(id="main", frames=[frame], onPage=_footer)])
    story = []

    # ── HEADER ────────────────────────────────────────────────────────────────
    ref       = quotation.get("reference", "QTN-XXXX")
    qdate_raw = quotation.get("quotation_date", _today())
    qdate     = qdate_raw[:10] if qdate_raw else _today()
    valid_raw = quotation.get("valid_till", "")
    valid_str = valid_raw[:10] if valid_raw else "—"

    left_col = []
    if logo_path and os.path.exists(logo_path):
        left_col.append(Image(logo_path, width=40 * mm, height=14 * mm, kind="proportional"))
        left_col.append(Spacer(1, 2 * mm))
    left_col += [
        Paragraph(company_name, S["company"]),
        Paragraph(company.get("tagline", ""), S["tagline"]),
        Spacer(1, 1 * mm),
        Paragraph(company_address, ParagraphStyle("ca", parent=S["body"], textColor=MID_GRAY, fontSize=7)),
        Paragraph(
            f"☎ {company_phone}  ✉ {company_email}  GSTIN: {company_gst}",
            ParagraphStyle("ci", parent=S["body"], textColor=MID_GRAY, fontSize=7)
        ),
    ]

    right_col = [
        Paragraph("QUOTATION", S["ref"]),
        Paragraph(ref, ParagraphStyle("refb", parent=S["ref"], fontSize=10, textColor=ACCENT)),
        Spacer(1, 1 * mm),
        Paragraph(f"Version: V{quotation.get('version', 1)}", S["ref_sub"]),
        Paragraph(f"Date: {qdate}", S["ref_sub"]),
        Paragraph(f"Valid Till: {valid_str}", S["ref_sub"]),
    ]

    header_tbl = Table(
        [[left_col, right_col]],
        colWidths=[TW * 0.60, TW * 0.40],
    )
    header_tbl.setStyle(TableStyle([
        ("VALIGN",       (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING",  (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING",   (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING",(0, 0), (-1, -1), 0),
    ]))
    story.append(header_tbl)
    story.append(Spacer(1, 3 * mm))
    story.append(HRFlowable(width="100%", thickness=1.5, color=ACCENT, spaceAfter=3 * mm))

    # ── CUSTOMER & PROJECT ────────────────────────────────────────────────────
    story.append(_section_header("BILL TO / PROJECT DETAILS", S))
    story.append(Spacer(1, 1.5 * mm))

    customer_name      = quotation.get("customer_name",  "—")
    customer_email_val = quotation.get("customer_email", "")
    cw4 = TW / 4
    info_data = [
        [Paragraph("Customer", S["label"]),   Paragraph("Category", S["label"]),
         Paragraph("Project",  S["label"]),   Paragraph("Location", S["label"])],
        [Paragraph(customer_name, S["value"]),
         Paragraph(quotation.get("customer_category", "retail").capitalize(), S["value"]),
         Paragraph(quotation.get("project_name") or "—", S["value"]),
         Paragraph(quotation.get("project_location") or "—", S["value"])],
        [Paragraph(customer_email_val, S["body"]), Paragraph("", S["body"]),
         Paragraph(f"Supply: {'Inter-state (IGST)' if quotation.get('is_interstate') else 'Intra-state (CGST+SGST)'}", S["body"]),
         Paragraph(f"Place: {quotation.get('place_of_supply') or '—'}", S["body"])],
    ]
    info_tbl = Table(info_data, colWidths=[cw4] * 4)
    info_tbl.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, 0), LIGHT_BG),
        ("GRID",          (0, 0), (-1, -1), 0.25, colors.HexColor("#d1d5db")),
        ("TOPPADDING",    (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING",   (0, 0), (-1, -1), 6),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 6),
    ]))
    story.append(info_tbl)
    story.append(Spacer(1, 3 * mm))

    # ── LINE ITEMS ────────────────────────────────────────────────────────────
    story.append(_section_header("PRODUCTS & LINE ITEMS", S))
    story.append(Spacer(1, 1.5 * mm))

    # Column widths summing exactly to TW (verified: 0.04+0.18+0.25+0.09+0.14+0.08+0.07+0.15 = 1.00)
    col_pct = [0.04, 0.18, 0.25, 0.09, 0.14, 0.08, 0.07, 0.15]
    assert abs(sum(col_pct) - 1.0) < 1e-9, f"col_pct must sum to 1.0, got {sum(col_pct)}"
    col_w   = [TW * p for p in col_pct]

    headers = ["#", "Product", "Description", "Qty", f"Rate ({chr(0x20B9)})", "Disc %", "GST %", f"Total ({chr(0x20B9)})"]
    item_rows = [[Paragraph(h, S["th"]) for h in headers]]

    for i, it in enumerate(quotation.get("items", []), 1):
        item_rows.append([
            Paragraph(str(i),               S["td_c"]),
            Paragraph(it.get("product_name", ""), S["td"]),
            Paragraph(it.get("description") or "", S["td_sm"]),
            Paragraph(f"{it.get('quantity', 1)} {it.get('unit', 'nos')}", S["td_c"]),
            Paragraph(_fmt_inr(it.get("rate", 0)),        S["td_r"]),
            Paragraph(f"{it.get('discount_percent', 0):.1f}%", S["td_c"]),
            Paragraph(f"{it.get('tax_percent', 18):.0f}%",     S["td_c"]),
            Paragraph(_fmt_inr(it.get("line_total", 0)),  S["td_r"]),
        ])

    items_tbl = Table(item_rows, colWidths=col_w, repeatRows=1)
    items_tbl.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, 0), PRIMARY),
        ("ROWBACKGROUNDS",(0, 1), (-1, -1), [WHITE, ROW_ALT]),
        ("GRID",          (0, 0), (-1, -1), 0.25, colors.HexColor("#d1d5db")),
        ("VALIGN",        (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING",    (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING",   (0, 0), (-1, -1), 4),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 4),
    ]))
    story.append(items_tbl)
    story.append(Spacer(1, 3 * mm))

    # ── PRICE SUMMARY ─────────────────────────────────────────────────────────
    # Right-aligned block: label col (65%) + value col (35%) of TW
    LW = TW * 0.65   # label column
    VW = TW * 0.35   # value column

    def _srow(label, value, bold=False):
        ls = ParagraphStyle("sl", parent=S["total_label"], fontName=_FONT_BOLD if bold else _FONT_REGULAR)
        vs = ParagraphStyle("sv", parent=S["total_val"],   fontName=_FONT_BOLD if bold else _FONT_REGULAR)
        return [Paragraph(label, ls), Paragraph(value, vs)]

    summary_rows = []
    summary_rows.append(_srow("Subtotal",       _fmt_inr(quotation.get("subtotal", 0))))
    if quotation.get("discount_total", 0):
        summary_rows.append(_srow("Discount (−)", _fmt_inr(quotation.get("discount_total", 0))))
    summary_rows.append(_srow("Taxable Amount", _fmt_inr(quotation.get("taxable_amount", 0))))
    if quotation.get("is_interstate"):
        summary_rows.append(_srow("IGST", _fmt_inr(quotation.get("igst", 0))))
    else:
        summary_rows.append(_srow("CGST", _fmt_inr(quotation.get("cgst", 0))))
        summary_rows.append(_srow("SGST", _fmt_inr(quotation.get("sgst", 0))))
    for charge in (quotation.get("additional_charges") or []):
        summary_rows.append(_srow(charge.get("label", "Charge"), _fmt_inr(charge.get("amount", 0))))

    grand_row = [
        Paragraph("GRAND TOTAL", S["grand_label"]),
        Paragraph(_fmt_inr(quotation.get("grand_total", 0)), S["grand_val"]),
    ]

    summary_tbl = Table(summary_rows, colWidths=[LW, VW])
    summary_tbl.setStyle(TableStyle([
        ("GRID",          (0, 0), (-1, -1), 0.25, colors.HexColor("#e5e7eb")),
        ("BACKGROUND",    (0, 0), (-1, -1), LIGHT_BG),
        ("TOPPADDING",    (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING",   (0, 0), (-1, -1), 8),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 8),
        # Separator above last row
        ("LINEABOVE",     (0, -1), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
    ]))

    grand_tbl = Table([grand_row], colWidths=[LW, VW])
    grand_tbl.setStyle(TableStyle([
        ("BACKGROUND",    (0, 0), (-1, -1), PRIMARY),
        ("TOPPADDING",    (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING",   (0, 0), (-1, -1), 8),
        ("RIGHTPADDING",  (0, 0), (-1, -1), 8),
    ]))

    story.append(KeepTogether([
        _section_header("PRICE SUMMARY", S),
        Spacer(1, 1.5 * mm),
        summary_tbl,
        grand_tbl,
        Spacer(1, 3 * mm),
    ]))

    # ── TERMS & CONDITIONS ────────────────────────────────────────────────────
    terms = quotation.get("terms") or {}
    if terms:
        term_items = []
        for key, val in terms.items():
            label = key.replace("_", " ").title() + " Terms"
            term_items.append(Paragraph(f"<b>{label}</b>", S["terms_head"]))
            term_items.append(Paragraph(str(val), S["terms_body"]))
            term_items.append(Spacer(1, 1.5 * mm))

        terms_tbl = Table([[term_items]], colWidths=[TW])
        terms_tbl.setStyle(TableStyle([
            ("BACKGROUND",    (0, 0), (-1, -1), LIGHT_BG),
            ("TOPPADDING",    (0, 0), (-1, -1), 7),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ("LEFTPADDING",   (0, 0), (-1, -1), 10),
            ("RIGHTPADDING",  (0, 0), (-1, -1), 10),
        ]))
        story.append(KeepTogether([
            _section_header("TERMS & CONDITIONS", S),
            Spacer(1, 1.5 * mm),
            terms_tbl,
            Spacer(1, 3 * mm),
        ]))

    # ── FOOTER: QR + SIGNATORY ────────────────────────────────────────────────
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#d1d5db"), spaceAfter=4 * mm))

    sig_box = Table(
        [[Spacer(1, 12 * mm)],
         [HRFlowable(width=40 * mm, thickness=0.75, color=PRIMARY)],
         [Paragraph("Authorised Signatory", S["sig_label"])],
         [Paragraph(company_name, ParagraphStyle("cn_s", parent=S["sig_label"], fontName=_FONT_BOLD))]],
        colWidths=[TW * 0.30],
    )
    sig_box.setStyle(TableStyle([
        ("ALIGN",       (0, 0), (-1, -1), "CENTER"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
    ]))

    if portal_url:
        try:
            qr_buf  = _make_qr(portal_url)
            qr_img  = Image(qr_buf, width=22 * mm, height=22 * mm)
            qr_lbl  = Paragraph(f"<b>Scan to view / accept online</b><br/>{portal_url}", S["footer"])
            qr_block = Table([[qr_img], [qr_lbl]], colWidths=[TW * 0.30])
            qr_block.setStyle(TableStyle([
                ("ALIGN",       (0, 0), (-1, -1), "CENTER"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ]))
        except Exception:
            qr_block = Paragraph("", S["body"])
    else:
        qr_block = Paragraph("", S["body"])

    footer_row = Table(
        [[qr_block, Paragraph("", S["body"]), sig_box]],
        colWidths=[TW * 0.30, TW * 0.40, TW * 0.30],
    )
    footer_row.setStyle(TableStyle([
        ("VALIGN",      (0, 0), (-1, -1), "BOTTOM"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
    ]))
    story.append(footer_row)

    doc.build(story)
    return buf.getvalue()
