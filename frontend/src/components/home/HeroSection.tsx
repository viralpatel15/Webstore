"use client";

import { motion, AnimatePresence, useMotionValue, useSpring } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Star, Shield, Truck, ChevronDown, Play } from "lucide-react";
import { useState, useEffect, useRef } from "react";

const SLIDES = [
  {
    image: "/images/gallery/gallery-1.jpg",
    tag: "Premium Jacuzzi Collection",
    headline: ["Transform Your", "Bathroom Into", "a Luxury Spa"],
    highlight: "Bathroom",
    sub: "India's finest Jacuzzi and sanitary products. Expert installation guaranteed.",
  },
  {
    image: "/images/products/bathtub-1.jpg",
    tag: "Freestanding Bath Tubs",
    headline: ["Soak In Pure", "Elegance &", "Comfort"],
    highlight: "Elegance",
    sub: "Handcrafted freestanding tubs that redefine relaxation and luxury.",
  },
  {
    image: "/images/products/shower-1.jpg",
    tag: "Designer Shower Systems",
    headline: ["Every Morning", "Feels Like", "A Retreat"],
    highlight: "Retreat",
    sub: "Premium rain showers and smart systems for an elevated daily ritual.",
  },
  {
    image: "/images/gallery/gallery-3.jpg",
    tag: "Complete Bathroom Solutions",
    headline: ["Design Your", "Dream Bath", "Space"],
    highlight: "Dream",
    sub: "End-to-end design, supply, and installation — all in one place.",
  },
];

const STATS = [
  { icon: Star, value: "2,500+", label: "Happy Customers", target: 2500 },
  { icon: Shield, value: "10 Year", label: "Warranty", target: null },
  { icon: Truck, value: "50+", label: "Cities Served", target: 50 },
];

function AnimatedCounter({ target, suffix = "" }: { target: number; suffix?: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let start = 0;
    const step = Math.ceil(target / 60);
    const timer = setInterval(() => {
      start += step;
      if (start >= target) { setCount(target); clearInterval(timer); }
      else setCount(start);
    }, 25);
    return () => clearInterval(timer);
  }, [target]);
  return <>{count.toLocaleString()}{suffix}</>;
}

const PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  x: (i * 37 + 11) % 100,
  y: (i * 53 + 17) % 100,
  size: 4 + (i % 5) * 2,
  delay: (i % 4) * 1.1,
}));

export function HeroSection() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springX = useSpring(mouseX, { stiffness: 30, damping: 20 });
  const springY = useSpring(mouseY, { stiffness: 30, damping: 20 });

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(((e.clientX - rect.left) / rect.width - 0.5) * 20);
    mouseY.set(((e.clientY - rect.top) / rect.height - 0.5) * 10);
  };

  const goto = (i: number) => {
    setCurrent(i);
    setPaused(true);
    setTimeout(() => setPaused(false), 8000);
  };

  useEffect(() => {
    if (paused) return;
    timerRef.current = setInterval(() => setCurrent((c) => (c + 1) % SLIDES.length), 5500);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [paused]);

  const slide = SLIDES[current];

  return (
    <section
      className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden"
      onMouseMove={handleMouseMove}
    >
      {/* ── Background Slides ── */}
      <AnimatePresence mode="sync">
        <motion.div
          key={current}
          initial={{ opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 1.2, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="absolute inset-0"
        >
          <motion.div className="absolute inset-0" style={{ x: springX, y: springY, scale: 1.06 }}>
            <Image src={slide.image} alt="" fill priority className="object-cover" sizes="100vw" />
          </motion.div>
        </motion.div>
      </AnimatePresence>

      {/* ── Overlays ── */}
      <div className="absolute inset-0 bg-gradient-to-br from-black/80 via-black/55 to-black/70 z-[1]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent z-[1]" />

      {/* ── Progress bar ── */}
      <motion.div
        key={`bar-${current}`}
        className="absolute left-0 top-0 h-[3px] bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-400 z-10"
        initial={{ width: "0%" }}
        animate={{ width: "100%" }}
        transition={{ duration: 5.5, ease: "linear" }}
      />

      {/* ── Floating particles ── */}
      <div className="absolute inset-0 z-[2] overflow-hidden pointer-events-none">
        {PARTICLES.map((p) => (
          <motion.div
            key={p.id}
            className="absolute rounded-full bg-amber-400/25"
            style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.size, height: p.size }}
            animate={{ y: [0, -28, 0], opacity: [0.2, 0.65, 0.2], scale: [1, 1.4, 1] }}
            transition={{ duration: 4 + p.delay, repeat: Infinity, delay: p.delay, ease: "easeInOut" }}
          />
        ))}
      </div>

      {/* ── Gold glow orbs ── */}
      <motion.div
        className="absolute top-1/3 right-1/4 w-[520px] h-[520px] rounded-full z-[2] pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(251,191,36,0.13) 0%, transparent 70%)" }}
        animate={{ scale: [1, 1.3, 1], x: [0, 25, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute bottom-1/3 left-1/6 w-[380px] h-[380px] rounded-full z-[2] pointer-events-none"
        style={{ background: "radial-gradient(circle, rgba(180,83,9,0.18) 0%, transparent 70%)" }}
        animate={{ scale: [1.2, 1, 1.2], x: [0, -20, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* ── Main Content ── */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 w-full flex flex-col items-center text-center pt-24 pb-32">

        {/* Tag pill */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`tag-${current}`}
            initial={{ opacity: 0, y: -14, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.9 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2.5 bg-amber-400/15 border border-amber-400/40 text-amber-300 text-sm font-semibold px-5 py-2.5 rounded-full mb-8 backdrop-blur-sm"
          >
            <motion.span
              className="w-2 h-2 rounded-full bg-amber-400"
              animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
            {slide.tag}
          </motion.div>
        </AnimatePresence>

        {/* Headline */}
        <AnimatePresence mode="wait">
          <div key={`headline-${current}`} className="mb-7 min-h-[220px] md:min-h-[280px] lg:min-h-[320px]">
            {slide.headline.map((line, li) => (
              <motion.div
                key={`${current}-${li}`}
                initial={{ opacity: 0, y: 50, filter: "blur(10px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -20, filter: "blur(6px)" }}
                transition={{ duration: 0.75, delay: li * 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="text-5xl md:text-7xl lg:text-[82px] font-heading font-black leading-[1.04] text-white tracking-tight"
              >
                {line.includes(slide.highlight) ? (
                  <>
                    {line.split(slide.highlight)[0]}
                    <span className="relative inline-block mx-1">
                      <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-500 bg-clip-text text-transparent">
                        {slide.highlight}
                      </span>
                      <motion.span
                        className="absolute -bottom-1 left-0 h-[3px] bg-gradient-to-r from-amber-400 to-yellow-300 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: "100%" }}
                        transition={{ duration: 0.9, delay: li * 0.2 + 0.55 }}
                      />
                    </span>
                    {line.split(slide.highlight)[1]}
                  </>
                ) : line}
              </motion.div>
            ))}
          </div>
        </AnimatePresence>

        {/* Sub */}
        <AnimatePresence mode="wait">
          <motion.p
            key={`sub-${current}`}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="text-lg md:text-xl text-gray-300/90 max-w-2xl mx-auto mb-12 leading-relaxed"
          >
            {slide.sub}
          </motion.p>
        </AnimatePresence>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.8 }}
          className="flex flex-col sm:flex-row gap-4 justify-center mb-20"
        >
          <Link
            href="/products"
            className="group relative overflow-hidden bg-gradient-to-r from-amber-500 to-amber-400 text-gray-900 font-bold px-10 py-4 rounded-2xl flex items-center justify-center gap-2 shadow-[0_0_35px_rgba(251,191,36,0.35)] hover:shadow-[0_0_50px_rgba(251,191,36,0.55)] transition-all duration-300 text-base"
          >
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-yellow-300 to-amber-300"
              initial={{ x: "-100%", opacity: 0 }}
              whileHover={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.35 }}
            />
            <span className="relative z-10">Explore Products</span>
            <ArrowRight size={18} className="relative z-10 group-hover:translate-x-1 transition-transform duration-200" />
          </Link>

          <Link
            href="/services"
            className="group flex items-center justify-center gap-2.5 border-2 border-white/30 hover:border-amber-400/60 text-white hover:text-amber-300 font-semibold px-10 py-4 rounded-2xl backdrop-blur-sm hover:bg-white/5 transition-all duration-300 text-base"
          >
            <div className="w-7 h-7 rounded-full border border-white/40 group-hover:border-amber-400/60 flex items-center justify-center transition-colors">
              <Play size={12} className="fill-white group-hover:fill-amber-300 ml-0.5 transition-colors" />
            </div>
            Book a Service
          </Link>
        </motion.div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-0 sm:gap-0 divide-y sm:divide-y-0 sm:divide-x divide-white/15 bg-white/5 backdrop-blur-md border border-white/10 rounded-3xl px-2 py-2 sm:py-0"
        >
          {STATS.map(({ icon: Icon, value, label, target }, i) => (
            <div key={label} className="flex items-center gap-4 px-8 py-5">
              <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/30 flex items-center justify-center shrink-0">
                <Icon size={20} className="text-amber-300" />
              </div>
              <div className="text-left">
                <div className="text-2xl font-bold font-heading text-white leading-tight">
                  {target ? <AnimatedCounter target={target} suffix="+" /> : value}
                </div>
                <div className="text-xs text-gray-400 mt-0.5">{label}</div>
              </div>
            </div>
          ))}
        </motion.div>
      </div>

      {/* ── Slide dots ── */}
      <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5">
        {SLIDES.map((_, i) => (
          <button
            key={i}
            onClick={() => goto(i)}
            className={`relative overflow-hidden rounded-full transition-all duration-500 ${
              i === current ? "w-10 h-2.5 bg-amber-400" : "w-2.5 h-2.5 bg-white/30 hover:bg-white/60"
            }`}
          >
            {i === current && (
              <motion.div
                className="absolute inset-0 bg-white/30"
                initial={{ x: "-100%" }}
                animate={{ x: "100%" }}
                transition={{ duration: 5.5, ease: "linear", repeat: Infinity }}
              />
            )}
          </button>
        ))}
      </div>

      {/* ── Thumbnail strip (desktop) ── */}
      <div className="absolute right-5 top-1/2 -translate-y-1/2 z-20 hidden xl:flex flex-col gap-3">
        {SLIDES.map((s, i) => (
          <motion.button
            key={i}
            onClick={() => goto(i)}
            whileHover={{ scale: 1.08 }}
            className={`relative w-[70px] h-[50px] rounded-xl overflow-hidden border-2 transition-all duration-300 ${
              i === current
                ? "border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.6)]"
                : "border-white/20 opacity-45 hover:opacity-75"
            }`}
          >
            <Image src={s.image} alt="" fill className="object-cover" sizes="70px" />
            {i === current && (
              <div className="absolute inset-0 bg-amber-400/20" />
            )}
          </motion.button>
        ))}
      </div>

      {/* ── Slide counter ── */}
      <div className="absolute left-6 bottom-12 z-20 hidden md:block font-mono">
        <span className="text-amber-400 text-3xl font-black font-heading leading-none">
          0{current + 1}
        </span>
        <span className="text-white/30 text-sm"> / 0{SLIDES.length}</span>
      </div>

      {/* ── Scroll cue ── */}
      <motion.div
        className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1 text-white/35"
        animate={{ y: [0, 7, 0] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <span className="text-[10px] tracking-[0.2em] uppercase">Scroll</span>
        <ChevronDown size={16} />
      </motion.div>

      {/* ── Vertical watermark ── */}
      <div className="absolute left-5 top-1/2 -translate-y-1/2 z-20 hidden lg:flex items-center">
        <span
          className="text-white/[0.06] text-8xl font-heading font-black select-none pointer-events-none"
          style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
        >
          LUXBATH
        </span>
      </div>
    </section>
  );
}
