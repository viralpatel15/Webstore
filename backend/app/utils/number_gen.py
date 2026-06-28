import random
import string
from datetime import datetime


def _suffix(n: int = 6) -> str:
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=n))


def generate_order_number() -> str:
    return f"ORD-{datetime.now().strftime('%Y%m%d')}-{_suffix()}"


def generate_inquiry_number() -> str:
    return f"INQ-{datetime.now().strftime('%Y%m%d')}-{_suffix()}"


def generate_booking_number() -> str:
    return f"SVC-{datetime.now().strftime('%Y%m%d')}-{_suffix()}"


def build_quotation_number(year: int, seq: int) -> str:
    """Base number, constant across revisions, e.g. QTN-2026-0001."""
    return f"QTN-{year}-{seq:04d}"


def build_quotation_reference(quotation_number: str, version: int) -> str:
    """Full reference incl. revision, e.g. QTN-2026-0001-V2."""
    return f"{quotation_number}-V{version}"
