"use client";

import { motion } from "framer-motion";
import { Star, Quote } from "lucide-react";

const REVIEWS = [
  { name: "Rajesh Mehta", city: "Mumbai", rating: 5, text: "Absolutely love our new Jacuzzi! Installation was seamless and the product quality is outstanding. LuxBath team was professional from start to finish." },
  { name: "Priya Sharma", city: "Delhi", rating: 5, text: "Ordered a luxury bath tub and it was delivered on time. The after-sales service is excellent. Highly recommended for anyone renovating their bathroom." },
  { name: "Vikram Patel", city: "Ahmedabad", rating: 5, text: "Best bathroom products in India. The team helped me choose the perfect sanitary ware for my villa. Five-star experience!" },
  { name: "Ananya Nair", city: "Bangalore", rating: 5, text: "The installation engineers were professional and cleaned up everything. My bathroom looks like a 5-star hotel now. Worth every rupee!" },
];

export function TestimonialsSection() {
  return (
    <section className="py-12 sm:py-20 bg-amber-50">
      <div className="max-w-7xl mx-auto px-4">
        <div className="text-center mb-12">
          <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="section-heading">
            What Our Customers Say
          </motion.h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {REVIEWS.map((review, i) => (
            <motion.div
              key={review.name}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="bg-white rounded-2xl p-6 shadow-md relative"
            >
              <Quote className="absolute top-4 right-4 text-amber-200" size={32} />
              <div className="flex gap-1 mb-3">
                {[...Array(review.rating)].map((_, j) => <Star key={j} size={14} className="fill-amber-400 text-amber-400" />)}
              </div>
              <p className="text-gray-600 text-sm leading-relaxed mb-4">"{review.text}"</p>
              <div>
                <p className="font-semibold text-gray-800">{review.name}</p>
                <p className="text-xs text-gray-400">{review.city}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
