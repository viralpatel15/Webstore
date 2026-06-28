from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional

from app.core.database import get_db
from app.api.deps import require_admin
from app.models.user import User
from app.models.cms import Banner, Blog, CMSPage

router = APIRouter(prefix="/cms", tags=["cms"])


class BannerCreate(BaseModel):
    title: str
    image_url: str
    subtitle: Optional[str] = None
    video_url: Optional[str] = None
    link_url: Optional[str] = None
    cta_text: Optional[str] = None
    position: str = "hero"
    sort_order: int = 0
    is_active: bool = True


@router.get("/banners")
async def list_banners(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Banner).where(Banner.is_active == True).order_by(Banner.sort_order))
    return result.scalars().all()


@router.post("/banners", status_code=201)
async def create_banner(payload: BannerCreate, db: AsyncSession = Depends(get_db), _: User = Depends(require_admin)):
    banner = Banner(**payload.model_dump())
    db.add(banner)
    await db.flush()
    await db.refresh(banner)
    return banner


@router.get("/blogs")
async def list_blogs(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Blog).where(Blog.is_published == True).order_by(Blog.published_at.desc()))
    return result.scalars().all()


@router.get("/blogs/{slug}")
async def get_blog(slug: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Blog).where(Blog.slug == slug, Blog.is_published == True))
    blog = result.scalar_one_or_none()
    if not blog:
        raise HTTPException(status_code=404, detail="Blog not found")
    blog.views += 1
    return blog


@router.get("/pages/{page_key}")
async def get_cms_page(page_key: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(CMSPage).where(CMSPage.page_key == page_key))
    page = result.scalar_one_or_none()
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    return page


@router.put("/pages/{page_key}")
async def upsert_cms_page(
    page_key: str,
    data: dict,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(CMSPage).where(CMSPage.page_key == page_key))
    page = result.scalar_one_or_none()
    if page:
        for k, v in data.items():
            setattr(page, k, v)
    else:
        page = CMSPage(page_key=page_key, **data)
        db.add(page)
    await db.flush()
    await db.refresh(page)
    return page
