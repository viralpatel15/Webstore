"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { Phone, MessageCircle } from "lucide-react";

export function CTASection() {
  return (
    <section className="py-12 sm:py-20 bg-gradient-to-r from-primary-700 to-primary-900 text-white">
      <div className="max-w-4xl mx-auto px-4 text-center">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-4xl md:text-5xl font-heading font-bold mb-4"
        >
          Ready to Transform Your Bathroom?
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="text-lg text-primary-200 mb-10"
        >
          Get a free consultation and customized quote from our experts today.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="flex flex-col sm:flex-row gap-4 justify-center"
        >
          <Link href="/contact" className="bg-white text-primary-700 hover:bg-amber-50 px-8 py-4 rounded-xl font-bold text-base transition-colors flex items-center justify-center gap-2">
            <Phone size={18} /> Call Us Now
          </Link>
          <a
            href="https://wa.me/911234567890"
            target="_blank"
            rel="noopener noreferrer"
            className="bg-green-500 hover:bg-green-600 text-white px-8 py-4 rounded-xl font-bold text-base transition-colors flex items-center justify-center gap-2"
          >
            <MessageCircle size={18} /> WhatsApp Us
          </a>
        </motion.div>
      </div>
    </section>
  );
}
