"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";

const EMOJI_MAP: Record<string, string> = {
  jacuzzi: "🛁", "bath-tub": "🛀", "wash-basin": "🪣", toilet: "🚽",
  shower: "🚿", faucet: "🔧", mirror: "🪞", accessories: "✨",
};
const COLORS = [
  "from-blue-500 to-cyan-400", "from-purple-500 to-pink-400", "from-teal-500 to-green-400",
  "from-orange-500 to-amber-400", "from-sky-500 to-blue-400", "from-rose-500 to-red-400",
  "from-violet-500 to-purple-400", "from-yellow-500 to-orange-400",
];

const FALLBACK = [
  { name: "Jacuzzi", slug: "jacuzzi" }, { name: "Bath Tub", slug: "bath-tub" },
  { name: "Wash Basin", slug: "wash-basin" }, { name: "Toilet", slug: "toilet" },
  { name: "Shower", slug: "shower" }, { name: "Faucet", slug: "faucet" },
  { name: "Mirror", slug: "mirror" }, { name: "Accessories", slug: "accessories" },
];

const container = { hidden: {}, show: { transition: { staggerChildren: 0.1 } } };
const item = { hidden: { opacity: 0, scale: 0.8 }, show: { opacity: 1, scale: 1, transition: { type: "spring", stiffness: 200 } } };

export function CategoriesSection() {
  const { data } = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.get("/products/categories").then((r) => r.data),
  });

  const categories = (data as { name: string; slug: string }[] | undefined) ?? FALLBACK;

  return (
    <section className="py-12 sm:py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="text-center mb-12">
          <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="section-heading">
            Shop by Category
          </motion.h2>
          <motion.p initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }} className="section-subheading mx-auto">
            Everything you need to create your perfect bathroom
          </motion.p>
        </div>

        <motion.div variants={container} initial="hidden" whileInView="show" viewport={{ once: true }} className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
          {categories.map((cat, i) => (
            <motion.div key={cat.slug} variants={item}>
              <Link href={`/products?category=${cat.slug}`} className="group flex flex-col items-center p-4 bg-white rounded-2xl shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
                <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${COLORS[i % COLORS.length]} flex items-center justify-center text-2xl mb-3 group-hover:scale-110 transition-transform`}>
                  {EMOJI_MAP[cat.slug] || "🏠"}
                </div>
                <span className="text-sm font-semibold text-gray-700 text-center">{cat.name}</span>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
