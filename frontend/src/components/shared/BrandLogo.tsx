"use client";

// BrandLogo reads from a localStorage-backed Zustand store.
// localStorage doesn't exist on the server → SSR and client produce
// different HTML → React hydration error.
//
// Fix: ssr:false dynamic import so this component is never server-rendered.
// Callers render <BrandLogo> which returns null on the server and the real
// logo on the client — no hydration mismatch possible.

import dynamic from "next/dynamic";
export type { BrandLogoProps } from "./BrandLogoClient";

export const BrandLogo = dynamic(
  () => import("./BrandLogoClient").then((m) => m.BrandLogoClient),
  { ssr: false }
);
