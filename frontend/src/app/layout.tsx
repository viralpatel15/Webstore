import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--font-playfair" });

export const metadata: Metadata = {
  title: { default: "LuxBath – Premium Jacuzzi & Sanitary Products", template: "%s | LuxBath" },
  description: "Discover premium Jacuzzi, Bath Tubs, Wash Basins, and Sanitary Products. Book orders online, schedule installation and service.",
  keywords: ["jacuzzi", "bath tub", "sanitary", "bathroom", "luxury bathroom", "wash basin"],
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "LuxBath",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body className="min-h-screen bg-white font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
