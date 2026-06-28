"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";

const GALLERY = [
  { id: 1, label: "Jacuzzi Suite",  src: "/images/gallery/gallery-1.jpg", span: "col-span-2 row-span-2" },
  { id: 2, label: "Master Bath",    src: "/images/gallery/gallery-2.jpg", span: "" },
  { id: 3, label: "Shower Room",    src: "/images/gallery/gallery-3.jpg", span: "" },
  { id: 4, label: "Luxury Basin",   src: "/images/gallery/gallery-4.jpg", span: "" },
  { id: 5, label: "Spa Bath",       src: "/images/gallery/gallery-5.jpg", span: "" },
];

export function GalleryPreview() {
  return (
    <section className="py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-end justify-between mb-10">
          <div>
            <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="section-heading">
              Project Gallery
            </motion.h2>
            <p className="section-subheading">Real installations by our team</p>
          </div>
          <Link href="/gallery" className="btn-outline hidden md:block">View All</Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4" style={{ gridAutoRows: "200px" }}>
          {GALLERY.map((item, i) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className={`${item.span} rounded-2xl overflow-hidden relative group cursor-pointer`}
            >
              <Image
                src={item.src}
                alt={item.label}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300" />
              <div className="absolute bottom-4 left-4 text-white font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                {item.label}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
