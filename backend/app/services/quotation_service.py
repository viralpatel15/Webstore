"""Quotation business logic: category pricing, totals, GST, margin, approvals.

Kept free of FastAPI/HTTP concerns so it can be unit-tested and reused by
workers (PDF, WhatsApp). Endpoints handle persistence and auth.
"""
from datetime import datetime, timezone

from app.models.product import Product
from app.models.quotation import (
    Quotation, QuotationItem, QuotationApproval,
    CustomerCategory, ApprovalLevel, ApprovalStatus,
)

# Fallback constants — used only when DB rows are not yet seeded.
_DEFAULT_CATEGORY_DISCOUNT: dict[str, float] = {
    "retail": 0.0,
    "dealer": 25.0,
    "architect": 20.0,
    "builder": 28.0,
    "contractor": 22.0,
}
_DEFAULT_AUTO_APPROVE_MAX = 10.0
_DEFAULT_MANAGER_MAX = 20.0


def base_rate_for_category(
    product: Product,
    category: CustomerCategory,
    category_discounts: dict[str, float] | None = None,
) -> float:
    """Default per-unit rate before any line-level discount.

    category_discounts: {category_str: percent} from DB; falls back to defaults.
    """
    if category == CustomerCategory.retail:
        return product.sale_price or product.price
    discounts = category_discounts or _DEFAULT_CATEGORY_DISCOUNT
    discount_pct = discounts.get(category.value if hasattr(category, "value") else category, 0.0)
    return round(product.price * (1 - discount_pct / 100.0), 2)


def compute_item(item: QuotationItem) -> None:
    """Fill all derived money fields on a single line item, in place."""
    line_subtotal = round(item.quantity * item.rate, 2)
    discount_amount = round(line_subtotal * (item.discount_percent / 100.0), 2)
    taxable = round(line_subtotal - discount_amount, 2)
    tax = round(taxable * (item.tax_percent / 100.0), 2)

    item.line_subtotal = line_subtotal
    item.discount_amount = discount_amount
    item.line_taxable = taxable
    item.line_tax = tax
    item.line_total = round(taxable + tax, 2)


def determine_approval_level(
    discount_percent: float,
    thresholds: dict[str, float] | None = None,
) -> ApprovalLevel:
    t = thresholds or {}
    auto_max = t.get("auto_approve_max", _DEFAULT_AUTO_APPROVE_MAX)
    mgr_max = t.get("manager_max", _DEFAULT_MANAGER_MAX)
    if discount_percent <= auto_max:
        return ApprovalLevel.auto
    if discount_percent <= mgr_max:
        return ApprovalLevel.manager
    return ApprovalLevel.director


def recompute_quotation(
    quotation: Quotation,
    thresholds: dict[str, float] | None = None,
) -> None:
    """Roll item lines up into header totals, GST split, margin and approval level.

    Assumes each item already has compute_item() applied.
    thresholds: {'auto_approve_max': float, 'manager_max': float} from DB.
    """
    subtotal = 0.0
    discount_total = 0.0
    taxable_amount = 0.0
    tax_total = 0.0
    cost_total = 0.0

    for it in quotation.items:
        subtotal += it.line_subtotal
        discount_total += it.discount_amount
        taxable_amount += it.line_taxable
        tax_total += it.line_tax
        cost_total += it.cost_price * it.quantity

    charges = quotation.additional_charges or []
    additional_total = round(sum(c.get("amount", 0.0) for c in charges), 2)

    quotation.subtotal = round(subtotal, 2)
    quotation.discount_total = round(discount_total, 2)
    quotation.taxable_amount = round(taxable_amount, 2)
    quotation.tax_total = round(tax_total, 2)

    # GST split: intra-state -> CGST + SGST (half each); inter-state -> IGST.
    if quotation.is_interstate:
        quotation.igst = round(tax_total, 2)
        quotation.cgst = 0.0
        quotation.sgst = 0.0
    else:
        half = round(tax_total / 2.0, 2)
        quotation.cgst = half
        quotation.sgst = round(tax_total - half, 2)  # absorb rounding remainder
        quotation.igst = 0.0

    quotation.additional_charges_total = additional_total
    quotation.grand_total = round(taxable_amount + tax_total + additional_total, 2)

    # Margin (internal). Based on taxable (pre-tax) selling value vs cost.
    quotation.cost_total = round(cost_total, 2)
    quotation.gross_profit = round(taxable_amount - cost_total, 2)
    quotation.margin_percent = (
        round((quotation.gross_profit / taxable_amount) * 100, 2)
        if taxable_amount else 0.0
    )

    # Effective overall discount % relative to the un-discounted subtotal.
    quotation.effective_discount_percent = (
        round((discount_total / subtotal) * 100, 2) if subtotal else 0.0
    )
    quotation.approval_level = determine_approval_level(quotation.effective_discount_percent, thresholds)


def build_items(
    payload_items: list,
    products_by_id: dict[int, Product],
    category: CustomerCategory,
    category_discounts: dict[str, float] | None = None,
) -> list[QuotationItem]:
    """Turn create-payload items into QuotationItem rows with computed money.

    products_by_id must contain every referenced product_id (caller validates).
    """
    items: list[QuotationItem] = []
    for idx, data in enumerate(payload_items):
        product = products_by_id.get(data.product_id) if data.product_id else None

        rate = data.rate
        cost = data.cost_price
        name = data.product_name
        image = data.product_image
        description = data.description

        if product is not None:
            if rate is None:
                rate = base_rate_for_category(product, category, category_discounts)
            if cost is None:
                # cost basis falls back to sale_price/price if no explicit cost field exists
                cost = product.sale_price or product.price
            name = name or product.name
            description = description or product.short_description

        item = QuotationItem(
            product_id=data.product_id,
            product_name=name or "Item",
            product_image=image,
            description=description,
            quantity=data.quantity,
            unit=data.unit,
            rate=rate or 0.0,
            discount_percent=data.discount_percent,
            tax_percent=data.tax_percent,
            cost_price=cost or 0.0,
            sort_order=idx,
        )
        compute_item(item)
        items.append(item)
    return items


def required_approval(
    quotation: Quotation,
    thresholds: dict[str, float] | None = None,
) -> QuotationApproval | None:
    """Create the pending approval record for the level a quote needs, or None
    when discount is within auto-approve range."""
    level = determine_approval_level(quotation.effective_discount_percent, thresholds)
    quotation.approval_level = level
    if level == ApprovalLevel.auto:
        return None
    return QuotationApproval(
        level=level,
        status=ApprovalStatus.pending,
        discount_percent=quotation.effective_discount_percent,
    )


def utcnow() -> datetime:
    return datetime.now(timezone.utc)
