import { create } from "zustand";
import { persist } from "zustand/middleware";

interface BrandingState {
  name: string;
  tagline: string;
  logo_url: string | null;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  facebook_url: string;
  instagram_url: string;
  youtube_url: string;
  loaded: boolean;
  fetch: () => Promise<void>;
}

export const useBrandingStore = create<BrandingState>()(
  persist(
    (set, get) => ({
      name: "",
      tagline: "",
      logo_url: null,
      phone: "",
      email: "",
      address: "",
      city: "",
      state: "",
      pincode: "",
      facebook_url: "",
      instagram_url: "",
      youtube_url: "",
      loaded: false,

      fetch: async () => {
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/v1/settings/public-brand`
          );
          if (!res.ok) return;
          const data = await res.json();
          set({
            name: data.name || "",
            tagline: data.tagline || "",
            logo_url: data.logo_url || null,
            phone: data.phone || "",
            email: data.email || "",
            address: data.address || "",
            city: data.city || "",
            state: data.state || "",
            pincode: data.pincode || "",
            facebook_url: data.facebook_url || "",
            instagram_url: data.instagram_url || "",
            youtube_url: data.youtube_url || "",
            loaded: true,
          });
        } catch {
          // silently fail — keep cached or empty values
        }
      },
    }),
    {
      name: "branding",
      partialize: (s) => ({
        name: s.name,
        tagline: s.tagline,
        logo_url: s.logo_url,
        phone: s.phone,
        email: s.email,
        address: s.address,
        city: s.city,
        state: s.state,
        pincode: s.pincode,
        facebook_url: s.facebook_url,
        instagram_url: s.instagram_url,
        youtube_url: s.youtube_url,
      }),
    }
  )
);
