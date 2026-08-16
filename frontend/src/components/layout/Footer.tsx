"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Phone, Mail, MapPin, Facebook, Instagram, Youtube } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { useBrandingStore } from "@/store/branding";

export function Footer() {
  const {
    name, tagline, phone, email, address, city, state, pincode,
    facebook_url, instagram_url, youtube_url, loaded, fetch,
  } = useBrandingStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!loaded) fetch();
  }, [loaded, fetch]);

  const companyName = mounted ? (name || "My Store") : "My Store";

  const fullAddress = mounted
    ? [address, city, state, pincode].filter(Boolean).join(", ")
    : "";

  return (
    <footer className="bg-gray-900 text-gray-300">
      <div className="max-w-7xl mx-auto px-4 py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand */}
        <div>
          <h3 className="text-2xl font-heading font-bold text-white mb-4">
            <BrandLogo imageHeight={28} className="text-2xl" textColor="text-white" accentColor="text-amber-400" />
          </h3>
          <p className="text-sm leading-relaxed">
            {mounted && tagline
              ? tagline
              : "Premium Jacuzzi, Bath Tubs & Sanitary Products. Transform your bathroom into a luxury spa experience."}
          </p>
          {mounted && (facebook_url || instagram_url || youtube_url) && (
            <div className="flex gap-4 mt-6">
              {facebook_url && (
                <a href={facebook_url} target="_blank" rel="noopener noreferrer" className="hover:text-amber-400 transition-colors">
                  <Facebook size={20} />
                </a>
              )}
              {instagram_url && (
                <a href={instagram_url} target="_blank" rel="noopener noreferrer" className="hover:text-amber-400 transition-colors">
                  <Instagram size={20} />
                </a>
              )}
              {youtube_url && (
                <a href={youtube_url} target="_blank" rel="noopener noreferrer" className="hover:text-amber-400 transition-colors">
                  <Youtube size={20} />
                </a>
              )}
            </div>
          )}
          {mounted && !facebook_url && !instagram_url && !youtube_url && (
            <div className="flex gap-4 mt-6">
              <a href="#" className="hover:text-amber-400 transition-colors"><Facebook size={20} /></a>
              <a href="#" className="hover:text-amber-400 transition-colors"><Instagram size={20} /></a>
              <a href="#" className="hover:text-amber-400 transition-colors"><Youtube size={20} /></a>
            </div>
          )}
        </div>

        {/* Quick Links */}
        <div>
          <h4 className="text-white font-semibold mb-4">Quick Links</h4>
          <ul className="space-y-2 text-sm">
            {[
              { label: "Products", href: "/products" },
              { label: "Services", href: "/services" },
              { label: "Gallery", href: "/gallery" },
              { label: "About Us", href: "/about" },
              { label: "Contact", href: "/contact" },
            ].map(({ label, href }) => (
              <li key={label}>
                <Link href={href} className="hover:text-amber-400 transition-colors">{label}</Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Categories */}
        <div>
          <h4 className="text-white font-semibold mb-4">Categories</h4>
          <ul className="space-y-2 text-sm">
            {["Jacuzzi", "Bath Tub", "Wash Basin", "Toilet", "Shower", "Faucet"].map((cat) => (
              <li key={cat}>
                <Link href={`/products?category=${cat.toLowerCase().replace(" ", "-")}`} className="hover:text-amber-400 transition-colors">
                  {cat}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact */}
        <div>
          <h4 className="text-white font-semibold mb-4">Contact Us</h4>
          <ul className="space-y-3 text-sm">
            {fullAddress && (
              <li className="flex items-start gap-2">
                <MapPin size={16} className="mt-0.5 text-amber-400 shrink-0" />
                {fullAddress}
              </li>
            )}
            {!fullAddress && !mounted && (
              <li className="flex items-start gap-2">
                <MapPin size={16} className="mt-0.5 text-amber-400 shrink-0" />
                123, Luxury Avenue, Mumbai, Maharashtra 400001
              </li>
            )}
            {mounted && phone ? (
              <li className="flex items-center gap-2">
                <Phone size={16} className="text-amber-400" />
                <a href={`tel:${phone}`} className="hover:text-amber-400">{phone}</a>
              </li>
            ) : !mounted ? (
              <li className="flex items-center gap-2">
                <Phone size={16} className="text-amber-400" />
                <a href="tel:+911234567890" className="hover:text-amber-400">+91 12345 67890</a>
              </li>
            ) : null}
            {mounted && email ? (
              <li className="flex items-center gap-2">
                <Mail size={16} className="text-amber-400" />
                <a href={`mailto:${email}`} className="hover:text-amber-400">{email}</a>
              </li>
            ) : !mounted ? (
              <li className="flex items-center gap-2">
                <Mail size={16} className="text-amber-400" />
                <a href="mailto:info@luxbath.com" className="hover:text-amber-400">info@luxbath.com</a>
              </li>
            ) : null}
          </ul>
        </div>
      </div>

      <div className="border-t border-gray-800 py-6 text-center text-sm text-gray-500">
        © {new Date().getFullYear()} {companyName}. All rights reserved. | Privacy Policy | Terms of Service
      </div>
    </footer>
  );
}
