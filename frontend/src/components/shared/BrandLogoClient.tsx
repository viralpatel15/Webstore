"use client";

import { useEffect } from "react";
import Image from "next/image";
import { useBrandingStore } from "@/store/branding";
import { cn } from "@/lib/utils";

export interface BrandLogoProps {
  className?: string;
  textColor?: string;
  accentColor?: string;
  imageHeight?: number;
}

export function BrandLogoClient({
  className,
  textColor = "text-primary-700",
  accentColor = "text-amber-400",
  imageHeight = 36,
}: BrandLogoProps) {
  const { name, logo_url, loaded, fetch } = useBrandingStore();

  useEffect(() => {
    if (!loaded) fetch();
  }, [loaded, fetch]);

  const displayName = name || "My Store";

  if (logo_url) {
    return (
      <span className={cn("inline-flex items-center", className)}>
        <Image
          src={logo_url}
          alt={displayName}
          height={imageHeight}
          width={imageHeight * 4}
          className="object-contain"
          style={{ height: imageHeight, width: "auto", maxWidth: imageHeight * 5 }}
          unoptimized
        />
      </span>
    );
  }

  const mid = Math.ceil(displayName.length / 2);
  const first = displayName.slice(0, mid);
  const second = displayName.slice(mid);

  return (
    <span className={cn("font-heading font-bold", className, textColor)}>
      {first}<span className={accentColor}>{second}</span>
    </span>
  );
}
