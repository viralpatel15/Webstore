"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useBrandingStore } from "@/store/branding";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  textColor?: string;
  accentColor?: string;
  imageHeight?: number;
}

export function BrandLogo({
  className,
  textColor = "text-primary-700",
  accentColor = "text-amber-400",
  imageHeight = 36,
}: BrandLogoProps) {
  const { name, logo_url, loaded, fetch } = useBrandingStore();
  // Must be false on first render so SSR and client produce identical HTML
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!loaded) fetch();
  }, [loaded, fetch]);

  // Before hydration completes, render a stable element that matches on both
  // server and client — prevents the "Expected server HTML to contain <span>"
  // hydration error caused by Zustand persisted state loading on the client.
  if (!mounted) {
    return <span className={cn("font-heading font-bold", className, textColor)}>Store</span>;
  }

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
      {first}
      <span className={accentColor}>{second}</span>
    </span>
  );
}
