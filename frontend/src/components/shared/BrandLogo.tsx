"use client";

import { useEffect } from "react";
import Image from "next/image";
import { useBrandingStore } from "@/store/branding";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  /** extra classes on the wrapper <span> / <div> */
  className?: string;
  /** text colour class when showing text fallback */
  textColor?: string;
  /** accent colour class for the second half of split text */
  accentColor?: string;
  /** height of the image logo in px */
  imageHeight?: number;
}

export function BrandLogo({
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
          width={imageHeight * 4}   // wide aspect ratio; actual sizing via height
          className="object-contain"
          style={{ height: imageHeight, width: "auto", maxWidth: imageHeight * 5 }}
          unoptimized
        />
      </span>
    );
  }

  // Text fallback: split at midpoint for two-colour effect
  const mid = Math.ceil(displayName.length / 2);
  const first = displayName.slice(0, mid);
  const second = displayName.slice(mid);

  return (
    <span className={cn("font-heading font-bold", className, textColor)}>
      {first}
      <span className={accentColor}>{second}</span>
    </span>
  );
}
