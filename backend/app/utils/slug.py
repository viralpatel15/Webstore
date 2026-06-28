from slugify import slugify
import uuid


def generate_unique_slug(name: str) -> str:
    base = slugify(name)
    return f"{base}-{str(uuid.uuid4())[:8]}"
