"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MapPin, Phone, Mail, Clock, Send, CheckCircle } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import api from "@/lib/api";
import toast from "react-hot-toast";

const schema = z.object({
  name: z.string().min(2, "Name required"),
  email: z.string().email("Valid email required"),
  phone: z.string().min(10, "Valid phone required"),
  message: z.string().min(10, "Message too short"),
  source: z.string().default("website"),
});
type FormData = z.infer<typeof schema>;

const CONTACT_INFO = [
  { icon: MapPin, title: "Visit Showroom", lines: ["LuxBath Premium Store", "123 Luxury Lane, Satellite", "Ahmedabad - 380015, Gujarat"] },
  { icon: Phone, title: "Call Us", lines: ["+91 98765 43210", "+91 79 2630 1234", "Toll-free: 1800-XXX-XXXX"] },
  { icon: Mail, title: "Email Us", lines: ["info@luxbath.in", "support@luxbath.in", "sales@luxbath.in"] },
  { icon: Clock, title: "Working Hours", lines: ["Mon – Sat: 9:00 AM – 7:00 PM", "Sunday: 10:00 AM – 5:00 PM", "Service: 24/7"] },
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    try {
      await api.post("/inquiries", data);
      setSubmitted(true);
      toast.success("Message sent! We'll get back to you soon.");
    } catch {
      toast.error("Failed to send. Please try again.");
    }
  };

  return (
    <>
      <Navbar />
      <main className="pt-20">
        {/* Header */}
        <div className="bg-gradient-to-br from-gray-900 to-primary-900 py-16 text-white text-center">
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-4xl font-heading font-bold mb-3">
            Get In Touch
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-gray-300 text-lg">
            We&apos;d love to hear from you. Send us a message and we&apos;ll respond as soon as possible.
          </motion.p>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-16">
          <div className="grid lg:grid-cols-2 gap-12">
            {/* Contact Info */}
            <div>
              <h2 className="text-2xl font-heading font-bold text-gray-900 mb-8">Contact Information</h2>
              <div className="grid sm:grid-cols-2 gap-6 mb-10">
                {CONTACT_INFO.map(({ icon: Icon, title, lines }) => (
                  <motion.div
                    key={title}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="bg-gray-50 rounded-2xl p-5"
                  >
                    <div className="w-10 h-10 bg-primary-100 rounded-xl flex items-center justify-center mb-3">
                      <Icon size={18} className="text-primary-700" />
                    </div>
                    <h3 className="font-semibold text-gray-800 mb-2">{title}</h3>
                    {lines.map((line) => (
                      <p key={line} className="text-sm text-gray-600">{line}</p>
                    ))}
                  </motion.div>
                ))}
              </div>

              {/* Map placeholder */}
              <div className="bg-gray-200 rounded-2xl h-56 flex items-center justify-center text-gray-400">
                <div className="text-center">
                  <MapPin size={32} className="mx-auto mb-2" />
                  <p className="text-sm">Ahmedabad, Gujarat</p>
                  <p className="text-xs">View on Google Maps</p>
                </div>
              </div>
            </div>

            {/* Contact Form */}
            <div>
              <h2 className="text-2xl font-heading font-bold text-gray-900 mb-8">Send a Message</h2>

              {submitted ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-green-50 border border-green-200 rounded-2xl p-10 text-center"
                >
                  <CheckCircle size={48} className="mx-auto text-green-500 mb-4" />
                  <h3 className="text-xl font-semibold text-gray-800 mb-2">Message Sent!</h3>
                  <p className="text-gray-600">Thank you for reaching out. Our team will contact you within 24 hours.</p>
                  <button onClick={() => setSubmitted(false)} className="btn-primary mt-6">Send Another</button>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                  <div className="grid sm:grid-cols-2 gap-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                      <input {...register("name")} placeholder="Rajesh Mehta" className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400" />
                      {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number *</label>
                      <input {...register("phone")} placeholder="+91 98765 43210" className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400" />
                      {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone.message}</p>}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email Address *</label>
                    <input {...register("email")} type="email" placeholder="you@example.com" className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400" />
                    {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">How can we help? *</label>
                    <textarea {...register("message")} rows={5} placeholder="Tell us about your bathroom project, product inquiry, or service request..." className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none" />
                    {errors.message && <p className="text-red-500 text-xs mt-1">{errors.message.message}</p>}
                  </div>

                  <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-4 flex items-center justify-center gap-2">
                    <Send size={18} />
                    {isSubmitting ? "Sending…" : "Send Message"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
