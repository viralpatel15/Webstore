"use client";

import { motion } from "framer-motion";

const BRANDS = ["Kohler", "Grohe", "Jaquar", "American Standard", "Hindware", "TOTO", "Roca", "Duravit"];

export function BrandsSection() {
  return (
    <section className="py-14 bg-white border-y border-gray-100">
      <div className="max-w-7xl mx-auto px-4">
        <p className="text-center text-sm text-gray-400 font-medium uppercase tracking-widest mb-8">Our Trusted Brands</p>
        <div className="flex flex-wrap justify-center items-center gap-8 md:gap-14">
          {BRANDS.map((brand, i) => (
            <motion.span
              key={brand}
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.07 }}
              className="text-xl font-heading font-bold text-gray-300 hover:text-primary-600 transition-colors cursor-default"
            >
              {brand}
            </motion.span>
          ))}
        </div>
      </div>
    </section>
  );
}
