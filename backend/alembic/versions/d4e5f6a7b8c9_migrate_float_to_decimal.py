"""migrate float price columns to Numeric(12,2)

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-06-27

"""
from alembic import op
import sqlalchemy as sa

revision = "d4e5f6a7b8c9"
down_revision = "c3d4e5f6a7b8"
branch_labels = None
depends_on = None

DECIMAL = sa.Numeric(12, 2)


def _alter(table: str, columns: list[str], typ=DECIMAL):
    for col in columns:
        op.alter_column(table, col, type_=typ, existing_nullable=True)


def upgrade():
    _alter("products", ["price", "sale_price"])
    _alter("product_variants", ["price"])
    _alter("orders", ["subtotal", "discount", "tax", "total"])
    _alter("order_items", ["unit_price", "total_price"])
    _alter("quotations", [
        "subtotal", "discount_total", "taxable_amount",
        "cgst", "sgst", "igst", "tax_total", "additional_charges_total",
        "grand_total", "cost_total", "gross_profit", "margin_percent",
        "effective_discount_percent",
    ])
    _alter("quotation_items", [
        "quantity", "rate", "discount_percent", "discount_amount",
        "tax_percent", "line_subtotal", "line_taxable", "line_tax",
        "line_total", "cost_price",
    ])
    _alter("invoices", [
        "subtotal", "discount_total", "taxable_amount",
        "cgst", "sgst", "igst", "tax_total", "grand_total",
    ])
    _alter("payment_records", ["amount"])
    _alter("pricing_rules", ["discount_percent"])
    _alter("approval_thresholds", ["value"])


def downgrade():
    FLOAT = sa.Float()
    _alter("products", ["price", "sale_price"], FLOAT)
    _alter("product_variants", ["price"], FLOAT)
    _alter("orders", ["subtotal", "discount", "tax", "total"], FLOAT)
    _alter("order_items", ["unit_price", "total_price"], FLOAT)
    _alter("quotations", [
        "subtotal", "discount_total", "taxable_amount",
        "cgst", "sgst", "igst", "tax_total", "additional_charges_total",
        "grand_total", "cost_total", "gross_profit", "margin_percent",
        "effective_discount_percent",
    ], FLOAT)
    _alter("quotation_items", [
        "quantity", "rate", "discount_percent", "discount_amount",
        "tax_percent", "line_subtotal", "line_taxable", "line_tax",
        "line_total", "cost_price",
    ], FLOAT)
    _alter("invoices", [
        "subtotal", "discount_total", "taxable_amount",
        "cgst", "sgst", "igst", "tax_total", "grand_total",
    ], FLOAT)
    _alter("payment_records", ["amount"], FLOAT)
    _alter("pricing_rules", ["discount_percent"], FLOAT)
    _alter("approval_thresholds", ["value"], FLOAT)
