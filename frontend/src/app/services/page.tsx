"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Wrench, ShieldCheck, Clock, Star, CheckCircle, Send } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import api from "@/lib/api";
import toast from "react-hot-toast";

const schema = z.object({
  name: z.string().min(2, "Name required"),
  email: z.string().email("Valid email required"),
  phone: z.string().min(10, "Valid phone required"),
  complaint: z.string().min(10, "Please describe the issue"),
  preferred_date: z.string().optional(),
  preferred_time: z.string().optional(),
  is_warranty: z.boolean().default(false),
});
type FormData = z.infer<typeof schema>;

const SERVICES = [
  { icon: Wrench, title: "Installation", desc: "Professional installation by certified engineers for all products." },
  { icon: ShieldCheck, title: "Annual Maintenance", desc: "Keep your Jacuzzi and sanitary products in top condition." },
  { icon: Clock, title: "Repair & Service", desc: "Quick diagnosis and repair by experienced technicians." },
  { icon: Star, title: "Deep Cleaning", desc: "Professional sanitization and cleaning for Jacuzzi systems." },
];

const TIME_SLOTS = ["9:00 AM – 11:00 AM", "11:00 AM – 1:00 PM", "2:00 PM – 4:00 PM", "4:00 PM – 6:00 PM"];

export default function ServicesPage() {
  const [submitted, setSubmitted] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    try {
      await api.post("/services", {
        complaint: data.complaint,
        preferred_date: data.preferred_date ? new Date(data.preferred_date).toISOString() : undefined,
        preferred_time: data.preferred_time,
        is_warranty: data.is_warranty,
        name: data.name,
        email: data.email,
        phone: data.phone,
      });
      setSubmitted(true);
      toast.success("Service request submitted!");
    } catch {
      toast.error("Failed to submit. Please try again or call us.");
    }
  };

  return (
    <>
      <Navbar />
      <main className="pt-20">
        {/* Header */}
        <div className="bg-gradient-to-br from-gray-900 to-primary-900 py-16 text-white text-center">
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-4xl font-heading font-bold mb-3">
            Service & Support
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-gray-300 text-lg">
            Expert after-sales service at your doorstep across India
          </motion.p>
        </div>

        {/* Service Types */}
        <section className="py-16 bg-white">
          <div className="max-w-7xl mx-auto px-4">
            <div className="text-center mb-12">
              <h2 className="section-heading">Our Services</h2>
              <p className="section-subheading mx-auto">Comprehensive support for all your bathroom needs</p>
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {SERVICES.map(({ icon: Icon, title, desc }, i) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="card p-6 text-center hover:-translate-y-1 transition-transform"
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

        {/* Service Booking Form */}
        <section className="py-16 bg-gray-50">
          <div className="max-w-3xl mx-auto px-4">
            <div className="text-center mb-10">
              <h2 className="section-heading">Book a Service</h2>
              <p className="section-subheading mx-auto">Fill in the details and our team will confirm your appointment</p>
            </div>

            {submitted ? (
              <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-3xl p-12 text-center shadow-sm">
                <CheckCircle size={56} className="mx-auto text-green-500 mb-4" />
                <h3 className="text-2xl font-semibold text-gray-800 mb-2">Request Submitted!</h3>
                <p className="text-gray-600 mb-6">Our service team will contact you within 2 hours to confirm your appointment.</p>
                <button onClick={() => setSubmitted(false)} className="btn-primary">Book Another Service</button>
              </motion.div>
            ) : (
              <motion.form
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                onSubmit={handleSubmit(onSubmit)}
                className="bg-white rounded-3xl p-8 shadow-sm space-y-6"
              >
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Describe the Issue *</label>
                  <textarea {...register("complaint")} rows={4} placeholder="E.g. Jacuzzi jets not working, water leakage, installation required..." className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400 resize-none" />
                  {errors.complaint && <p className="text-red-500 text-xs mt-1">{errors.complaint.message}</p>}
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Preferred Date</label>
                    <input {...register("preferred_date")} type="date" min={new Date().toISOString().split("T")[0]} className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Preferred Time Slot</label>
                    <select {...register("preferred_time")} className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-400">
                      <option value="">Select a slot</option>
                      {TIME_SLOTS.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input {...register("is_warranty")} type="checkbox" className="w-4 h-4 accent-primary-600" />
                  <span className="text-sm text-gray-600">Product is under warranty</span>
                </label>

                <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-4 flex items-center justify-center gap-2">
                  <Send size={18} />
                  {isSubmitting ? "Submitting…" : "Book Service"}
                </button>
              </motion.form>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
