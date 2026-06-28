"use client";

import { motion } from "framer-motion";
import { Award, Headphones, Wrench, Truck, ShieldCheck, Star } from "lucide-react";

const FEATURES = [
  { icon: Award, title: "Premium Quality", desc: "ISI certified products with international quality standards" },
  { icon: Headphones, title: "24/7 Support", desc: "Round-the-clock customer support via phone, chat & WhatsApp" },
  { icon: Wrench, title: "Expert Installation", desc: "Professional installation by certified engineers" },
  { icon: Truck, title: "Pan-India Delivery", desc: "Fast delivery across 500+ cities with real-time tracking" },
  { icon: ShieldCheck, title: "10-Year Warranty", desc: "Industry-leading warranty on all jacuzzi products" },
  { icon: Star, title: "5000+ Happy Customers", desc: "Trusted by thousands of homeowners and architects" },
];

export function WhyChooseUs() {
  return (
    <section className="py-12 sm:py-20 bg-gradient-to-br from-gray-900 to-primary-950 text-white">
      <div className="max-w-7xl mx-auto px-4">
        <div className="text-center mb-14">
          <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="section-heading text-white">
            Why Choose LuxBath?
          </motion.h2>
          <motion.p initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }} className="section-subheading text-gray-400 mx-auto">
            We deliver excellence at every step
          </motion.p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {FEATURES.map(({ icon: Icon, title, desc }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="flex items-start gap-5 p-6 bg-white/5 rounded-2xl border border-white/10 hover:bg-white/10 transition-colors"
            >
              <div className="w-12 h-12 bg-amber-400/20 rounded-xl flex items-center justify-center shrink-0">
                <Icon className="text-amber-400" size={24} />
              </div>
              <div>
                <h3 className="font-semibold text-white mb-1">{title}</h3>
                <p className="text-sm text-gray-400 leading-relaxed">{desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
