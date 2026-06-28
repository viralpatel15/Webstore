"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { Award, Users, MapPin, Clock, CheckCircle, Phone } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

const STATS = [
  { value: "15+", label: "Years of Experience" },
  { value: "5,000+", label: "Happy Customers" },
  { value: "50+", label: "Cities Covered" },
  { value: "200+", label: "Expert Technicians" },
];

const TEAM = [
  { name: "Rajesh Patel", role: "Founder & CEO", img: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&h=200&fit=crop&crop=face" },
  { name: "Sunita Sharma", role: "Head of Design", img: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200&h=200&fit=crop&crop=face" },
  { name: "Vikram Nair", role: "Chief Engineer", img: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&h=200&fit=crop&crop=face" },
  { name: "Priya Mehta", role: "Customer Success", img: "https://images.unsplash.com/photo-1494790108755-2616b612b830?w=200&h=200&fit=crop&crop=face" },
];

const VALUES = [
  { icon: Award, title: "Premium Quality", desc: "We source only the finest products from globally certified brands." },
  { icon: Users, title: "Expert Team", desc: "Our trained engineers ensure flawless installation every time." },
  { icon: MapPin, title: "Pan-India Service", desc: "We serve 50+ cities with doorstep delivery and installation." },
  { icon: Clock, title: "After-Sales Support", desc: "24/7 support for all service and maintenance needs." },
];

export default function AboutPage() {
  return (
    <>
      <Navbar />
      <main className="pt-20">
        {/* Hero */}
        <section className="bg-gradient-to-br from-gray-900 via-primary-950 to-gray-800 py-16 sm:py-24 text-white text-center">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl mx-auto px-4">
            <span className="inline-block bg-amber-400/20 border border-amber-400/40 text-amber-300 text-sm font-medium px-4 py-1.5 rounded-full mb-4">
              Our Story
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-heading font-bold mb-6">
              India&apos;s Most Trusted<br />
              <span className="bg-gradient-to-r from-amber-300 to-amber-500 bg-clip-text text-transparent">
                Bathroom Solutions
              </span>
            </h1>
            <p className="text-lg sm:text-xl text-gray-300 leading-relaxed">
              Since 2009, LuxBath has been transforming ordinary bathrooms into luxury sanctuaries. We bring world-class products and expert craftsmanship to your doorstep.
            </p>
          </motion.div>
        </section>

        {/* Stats */}
        <section className="py-16 bg-white">
          <div className="max-w-7xl mx-auto px-4 grid grid-cols-2 md:grid-cols-4 gap-8">
            {STATS.map(({ value, label }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="text-center"
              >
                <div className="text-4xl font-heading font-bold text-primary-700 mb-2">{value}</div>
                <div className="text-gray-500">{label}</div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Story */}
        <section className="py-12 sm:py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 grid lg:grid-cols-2 gap-16 items-center">
            <motion.div initial={{ opacity: 0, x: -40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
              <h2 className="text-3xl font-heading font-bold text-gray-900 mb-6">Crafting Luxury Since 2009</h2>
              <p className="text-gray-600 leading-relaxed mb-4">
                LuxBath was founded with a simple vision: to make premium bathroom experiences accessible to every Indian household. What started as a small showroom in Ahmedabad has grown into a pan-India enterprise serving thousands of customers.
              </p>
              <p className="text-gray-600 leading-relaxed mb-6">
                We partner with leading global brands like Kohler, Grohe, Jaquar, and American Standard to bring you products that combine aesthetics with durability. Our certified technicians ensure every installation meets the highest standards.
              </p>
              <ul className="space-y-3">
                {["ISO 9001:2015 Certified", "Authorized Kohler & Grohe Dealer", "10-Year Product Warranty", "24/7 Service Support"].map((item) => (
                  <li key={item} className="flex items-center gap-3 text-gray-700">
                    <CheckCircle size={18} className="text-primary-600 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </motion.div>
            <motion.div initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} className="relative h-96 rounded-3xl overflow-hidden shadow-2xl">
              <Image src="/images/gallery/gallery-1.jpg" alt="Showroom" fill className="object-cover" />
            </motion.div>
          </div>
        </section>

        {/* Values */}
        <section className="py-12 sm:py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="section-heading">Our Values</h2>
              <p className="section-subheading mx-auto">What drives us every day</p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {VALUES.map(({ icon: Icon, title, desc }, i) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="card p-6 text-center"
                >
                  <div className="w-14 h-14 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <Icon size={24} className="text-primary-700" />
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Team */}
        <section className="py-12 sm:py-20 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="section-heading">Meet Our Team</h2>
              <p className="section-subheading mx-auto">The people behind LuxBath</p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {TEAM.map(({ name, role, img }, i) => (
                <motion.div
                  key={name}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="card p-6 text-center"
                >
                  <div className="relative w-24 h-24 rounded-full overflow-hidden mx-auto mb-4 border-4 border-primary-100">
                    <Image src={img} alt={name} fill className="object-cover" />
                  </div>
                  <h3 className="font-semibold text-gray-900">{name}</h3>
                  <p className="text-sm text-primary-600 mt-1">{role}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-16 bg-primary-700 text-white text-center">
          <div className="max-w-3xl mx-auto px-4">
            <h2 className="text-3xl font-heading font-bold mb-4">Ready to Transform Your Bathroom?</h2>
            <p className="text-primary-200 mb-8">Talk to our experts and get a free consultation today.</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/products" className="bg-white text-primary-700 font-semibold px-8 py-4 rounded-2xl hover:bg-gray-100 transition-colors">
                Browse Products
              </Link>
              <Link href="/contact" className="border-2 border-white/40 text-white font-semibold px-8 py-4 rounded-2xl hover:bg-white/10 transition-colors flex items-center justify-center gap-2">
                <Phone size={18} /> Contact Us
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
