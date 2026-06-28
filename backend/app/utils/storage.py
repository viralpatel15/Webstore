import uuid
import io as _io
from pathlib import Path
from fastapi import HTTPException, UploadFile

# Allowed MIME types and their canonical extensions
_ALLOWED: dict[str, str] = {
    "image/jpeg":       "jpg",
    "image/png":        "png",
    "image/webp":       "webp",
    "image/gif":        "gif",
    "application/pdf":  "pdf",
}

# 10 MB hard limit per upload
_MAX_BYTES = 10 * 1024 * 1024


def _detect_mime(data: bytes) -> str:
    """Return the real MIME type by inspecting file magic bytes."""
    try:
        import magic
        return magic.from_buffer(data, mime=True)
    except Exception:
        # python-magic unavailable — fall back to content_type header (less safe)
        return ""


def validate_upload(file: UploadFile, data: bytes) -> str:
    """
    Validate size and MIME type of uploaded bytes.
    Returns the safe file extension to use.
    Raises HTTPException 400 on violation.
    """
    if len(data) > _MAX_BYTES:
        raise HTTPException(status_code=400, detail="File too large (max 10 MB)")

    detected = _detect_mime(data)
    # Fall back to the header-declared content_type if magic unavailable
    mime = detected or (file.content_type or "")

    if mime not in _ALLOWED:
        raise HTTPException(
            status_code=400,
            detail=f"File type not allowed: {mime or 'unknown'}. Allowed: JPEG, PNG, WebP, GIF, PDF",
        )
    return _ALLOWED[mime]


from app.core.config import settings


async def upload_file(file: UploadFile, folder: str = "uploads") -> str:
    """Read, validate, and upload a file. Raises 400 on bad type/size."""
    content = await file.read()
    ext = validate_upload(file, content)
    filename = f"{uuid.uuid4()}.{ext}"

    if settings.STORAGE_BACKEND == "local":
        return _save_bytes_local(content, folder, filename)
    return _save_bytes_minio(content, folder, filename, mime=list(_ALLOWED.keys())[list(_ALLOWED.values()).index(ext)])


def _save_bytes_local(data: bytes, folder: str, filename: str) -> str:
    dest_dir = Path(settings.LOCAL_UPLOAD_DIR) / folder
    dest_dir.mkdir(parents=True, exist_ok=True)
    (dest_dir / filename).write_bytes(data)
    return f"{settings.LOCAL_UPLOAD_URL}/{folder}/{filename}"


def _save_bytes_minio(data: bytes, folder: str, filename: str, mime: str) -> str:
    from minio import Minio
    client = Minio(
        settings.MINIO_ENDPOINT,
        access_key=settings.MINIO_USER,
        secret_key=settings.MINIO_PASSWORD,
        secure=settings.USE_SSL,
    )
    if not client.bucket_exists(settings.MINIO_BUCKET):
        client.make_bucket(settings.MINIO_BUCKET)
    object_name = f"{folder}/{filename}"
    client.put_object(
        settings.MINIO_BUCKET, object_name,
        _io.BytesIO(data), length=len(data),
        content_type=mime,
    )
    protocol = "https" if settings.USE_SSL else "http"
    return f"{protocol}://{settings.MINIO_ENDPOINT}/{settings.MINIO_BUCKET}/{object_name}"


def save_bytes(data: bytes, folder: str = "uploads", filename: str | None = None) -> str:
    """Synchronously save raw bytes (used by Celery workers for PDFs)."""
    fname = filename or f"{uuid.uuid4()}.bin"
    if settings.STORAGE_BACKEND == "local":
        return _save_bytes_local(data, folder, fname)
    mime = "application/pdf" if fname.endswith(".pdf") else "application/octet-stream"
    return _save_bytes_minio(data, folder, fname, mime)


def delete_file(url: str):
    if settings.STORAGE_BACKEND == "local":
        rel = url.replace(settings.LOCAL_UPLOAD_URL, "").lstrip("/")
        path = Path(settings.LOCAL_UPLOAD_DIR) / rel
        if path.exists():
            path.unlink()
