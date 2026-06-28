"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { X, ZoomIn } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

const GALLERY_ITEMS = [
  { id: 1, src: "/images/gallery/gallery-1.jpg", label: "Jacuzzi Suite", category: "Jacuzzi" },
  { id: 2, src: "/images/gallery/gallery-2.jpg", label: "Master Bath", category: "Bath Tub" },
  { id: 3, src: "/images/gallery/gallery-3.jpg", label: "Shower Room", category: "Shower" },
  { id: 4, src: "/images/gallery/gallery-4.jpg", label: "Luxury Basin", category: "Wash Basin" },
  { id: 5, src: "/images/gallery/gallery-5.jpg", label: "Spa Bath", category: "Jacuzzi" },
  { id: 6, src: "/images/products/jacuzzi-1.jpg", label: "Whirlpool Jacuzzi", category: "Jacuzzi" },
  { id: 7, src: "/images/products/bathtub-1.jpg", label: "Freestanding Tub", category: "Bath Tub" },
  { id: 8, src: "/images/products/shower-1.jpg", label: "Rain Shower", category: "Shower" },
  { id: 9, src: "/images/products/basin-1.jpg", label: "Ceramic Basin", category: "Wash Basin" },
  { id: 10, src: "/images/products/bathroom-1.jpg", label: "Full Bathroom Setup", category: "Complete" },
  { id: 11, src: "/images/products/faucet-1.jpg", label: "Gold Faucet", category: "Faucet" },
  { id: 12, src: "/images/products/mirror-1.jpg", label: "LED Mirror", category: "Mirror" },
];

const FILTER_TABS = ["All", "Jacuzzi", "Bath Tub", "Shower", "Wash Basin", "Complete"];

export default function GalleryPage() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [lightbox, setLightbox] = useState<number | null>(null);

  const filtered = activeFilter === "All" ? GALLERY_ITEMS : GALLERY_ITEMS.filter((g) => g.category === activeFilter);
  const lightboxItem = GALLERY_ITEMS.find((g) => g.id === lightbox);

  return (
    <>
      <Navbar />
      <main className="pt-20 min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-gradient-to-br from-gray-900 to-primary-900 py-16 text-white text-center">
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-4xl font-heading font-bold mb-3">
            Project Gallery
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-gray-300 text-lg">
            Real installations by our expert team across India
          </motion.p>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-12">
          {/* Filter Tabs */}
          <div className="flex flex-wrap gap-2 justify-center mb-10">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveFilter(tab)}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                  activeFilter === tab
                    ? "bg-primary-600 text-white shadow-md"
                    : "bg-white text-gray-600 border hover:border-primary-400 hover:text-primary-600"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Grid */}
          <motion.div layout className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            <AnimatePresence>
              {filtered.map((item, i) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ delay: i * 0.05 }}
                  className="relative aspect-square rounded-2xl overflow-hidden group cursor-pointer"
                  onClick={() => setLightbox(item.id)}
                >
                  <Image src={item.src} alt={item.label} fill className="object-cover group-hover:scale-110 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-colors duration-300 flex items-center justify-center">
                    <ZoomIn size={32} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                    <p className="text-white text-sm font-semibold">{item.label}</p>
                    <p className="text-gray-300 text-xs">{item.category}</p>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        </div>
      </main>

      {/* Lightbox */}
      <AnimatePresence>
        {lightbox && lightboxItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
            onClick={() => setLightbox(null)}
          >
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.8 }}
              className="relative max-w-4xl w-full aspect-video rounded-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <Image src={lightboxItem.src} alt={lightboxItem.label} fill className="object-cover" />
            </motion.div>
            <button
              onClick={() => setLightbox(null)}
              className="absolute top-6 right-6 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white"
            >
              <X size={20} />
            </button>
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-center text-white">
              <p className="font-semibold">{lightboxItem.label}</p>
              <p className="text-gray-400 text-sm">{lightboxItem.category}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Footer />
    </>
  );
}
