"""Enterprise improvements: GST fields, soft delete, version_no, payment reconciliation, send tracking

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-06-27

"""
from alembic import op
import sqlalchemy as sa

revision = "e5f6a7b8c9d0"
down_revision = "d4e5f6a7b8c9"
branch_labels = None
depends_on = None


def upgrade():
    # --- products: GST fields ---
    op.add_column("products", sa.Column("hsn_code", sa.String(20), nullable=True))
    op.add_column("products", sa.Column("gst_rate", sa.Numeric(5, 2), nullable=False, server_default="18"))

    # --- invoices: GST e-invoicing + soft delete ---
    op.add_column("invoices", sa.Column("reverse_charge", sa.Boolean(), nullable=False, server_default="0"))
    op.add_column("invoices", sa.Column("e_invoice_irn", sa.String(100), nullable=True))
    op.add_column("invoices", sa.Column("e_invoice_ack_no", sa.String(50), nullable=True))
    op.add_column("invoices", sa.Column("e_invoice_ack_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("invoices", sa.Column("eway_bill_number", sa.String(50), nullable=True))
    op.add_column("invoices", sa.Column("eway_bill_valid_till", sa.DateTime(timezone=True), nullable=True))
    op.add_column("invoices", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))

    # --- orders: soft delete + version_no ---
    op.add_column("orders", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("orders", sa.Column("version_no", sa.Integer(), nullable=False, server_default="1"))

    # --- quotations: soft delete + version_no ---
    op.add_column("quotations", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("quotations", sa.Column("version_no", sa.Integer(), nullable=False, server_default="1"))

    # --- users: soft delete ---
    op.add_column("users", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))

    # --- payment_records: reconciliation ---
    op.add_column("payment_records", sa.Column("bank_reference", sa.String(100), nullable=True))
    op.add_column("payment_records", sa.Column("reconciliation_status", sa.String(20), nullable=False, server_default="pending"))
    op.add_column("payment_records", sa.Column("attachment_url", sa.String(500), nullable=True))

    # --- quotation_sends: delivery tracking ---
    op.add_column("quotation_sends", sa.Column("retry_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("quotation_sends", sa.Column("delivered_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("quotation_sends", sa.Column("viewed_at", sa.DateTime(timezone=True), nullable=True))

    # --- indexes for reporting queries ---
    op.create_index("ix_orders_customer_id", "orders", ["customer_id"])
    op.create_index("ix_orders_status", "orders", ["status"])
    op.create_index("ix_orders_created_at", "orders", ["created_at"])
    op.create_index("ix_quotations_customer_id", "quotations", ["customer_id"])
    op.create_index("ix_quotations_created_at", "quotations", ["created_at"])
    op.create_index("ix_invoices_customer_id", "invoices", ["customer_id"])
    op.create_index("ix_invoices_created_at", "invoices", ["created_at"])


def downgrade():
    op.drop_index("ix_invoices_created_at", "invoices")
    op.drop_index("ix_invoices_customer_id", "invoices")
    op.drop_index("ix_quotations_created_at", "quotations")
    op.drop_index("ix_quotations_customer_id", "quotations")
    op.drop_index("ix_orders_created_at", "orders")
    op.drop_index("ix_orders_status", "orders")
    op.drop_index("ix_orders_customer_id", "orders")

    op.drop_column("quotation_sends", "viewed_at")
    op.drop_column("quotation_sends", "delivered_at")
    op.drop_column("quotation_sends", "retry_count")

    op.drop_column("payment_records", "attachment_url")
    op.drop_column("payment_records", "reconciliation_status")
    op.drop_column("payment_records", "bank_reference")

    op.drop_column("users", "deleted_at")

    op.drop_column("quotations", "version_no")
    op.drop_column("quotations", "deleted_at")

    op.drop_column("orders", "version_no")
    op.drop_column("orders", "deleted_at")

    op.drop_column("invoices", "deleted_at")
    op.drop_column("invoices", "eway_bill_valid_till")
    op.drop_column("invoices", "eway_bill_number")
    op.drop_column("invoices", "e_invoice_ack_at")
    op.drop_column("invoices", "e_invoice_ack_no")
    op.drop_column("invoices", "e_invoice_irn")
    op.drop_column("invoices", "reverse_charge")

    op.drop_column("products", "gst_rate")
    op.drop_column("products", "hsn_code")
