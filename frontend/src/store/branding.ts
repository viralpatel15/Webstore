import { create } from "zustand";
import { persist } from "zustand/middleware";

interface BrandingState {
  name: string;
  tagline: string;
  logo_url: string | null;
  loaded: boolean;
  fetch: () => Promise<void>;
}

export const useBrandingStore = create<BrandingState>()(
  persist(
    (set, get) => ({
      name: "",
      tagline: "",
      logo_url: null,
      loaded: false,

      fetch: async () => {
        // Only refetch if not loaded yet (or call explicitly to refresh)
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/v1/settings/public-brand`
          );
          if (!res.ok) return;
          const data = await res.json();
          set({ name: data.name || "", tagline: data.tagline || "", logo_url: data.logo_url || null, loaded: true });
        } catch {
          // silently fail — keep cached or empty values
        }
      },
    }),
    {
      name: "branding",
      partialize: (s) => ({ name: s.name, tagline: s.tagline, logo_url: s.logo_url }),
    }
  )
);
