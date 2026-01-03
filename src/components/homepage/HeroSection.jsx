import { useEffect, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { heroSlides } from "@/data/heroSlides.js"

export default function HeroSection() {
    const [active, setActive] = useState(0)
    const videoRef = useRef(null)
    const timerRef = useRef(null)

    const slide = heroSlides[active]

    const next = () =>
        setActive((i) => (i + 1) % heroSlides.length)

    const prev = () =>
        setActive((i) =>
            i === 0 ? heroSlides.length - 1 : i - 1
        )

    // autoplay jika slide sudah habis durasi
    useEffect(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current)
            timerRef.current = null
        }
        timerRef.current = setTimeout(next, slide.duration)
        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current)
                timerRef.current = null
            }
        }
    }, [active, slide.duration])

    // restart video jika slide adalah video
    useEffect(() => {
        if (slide.type === "video" && videoRef.current) {
            try {
                videoRef.current.currentTime = 0
                videoRef.current.play()
            } catch {
                // do nothing
            }
        }
    }, [active, slide.type])

    return (
        <section className="relative h-screen pt-20 overflow-hidden">
            <AnimatePresence>
                <motion.div
                    key={slide.id}
                    initial={{ opacity: 0, scale: 1.05 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1 }}
                    className="absolute inset-0"
                >
                    {/* BACKGROUND */}
                    {slide.type === "video" ? (
                        <video
                            ref={videoRef}
                            src={slide.src}
                            autoPlay
                            muted
                            playsInline
                            preload="metadata"
                            className="absolute inset-0 w-full h-full object-cover"
                        />
                    ) : (
                        <img
                            src={slide.src}
                            alt={slide.title}
                            className="absolute inset-0 w-full h-full object-cover"
                        />
                    )}

                    <div className="absolute inset-0 bg-linear-to-r from-black/80 via-black/50 to-transparent" />

                    {/* TEXT */}
                    <div className="absolute bottom-16 md:bottom-20 left-6 md:left-12 max-w-xl text-white z-10">
                        <motion.h1
                            initial={{ y: 30, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ delay: 0.2 }}
                            className="text-4xl font-bold md:text-6xl tracking-wide"
                        >
                            {slide.title}
                        </motion.h1>

                        <motion.h2
                            initial={{ y: 30, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ delay: 0.4 }}
                            className="text-lg mt-3 text-white/80 md:text-3xl font-semibold"
                        >
                            {slide.subtitle}
                        </motion.h2>

                        <motion.p
                            initial={{ y: 30, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ delay: 0.6 }}
                            className="mt-4 text-sm md:text-base text-white/70 tracking-wider"
                        >
                            {slide.desc}
                        </motion.p>

                        <motion.div
                            initial={{ y: 30, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ delay: 0.75 }}
                            className="mt-6 flex flex-wrap gap-3"
                        >
                            <a href="#about" className="btn btn-outline">
                                Lihat Sistem Blok
                            </a>
                            <a
                                className="btn btn-ghost group relative overflow-hidden text-white hover:bg-transparent"
                                href="https://www.instagram.com/tefadkvskensa/"
                                target="_blank"
                                rel="noreferrer"
                            >
                                <span className="absolute inset-0 -translate-x-full bg-white/20 transition-transform duration-300 ease-out group-hover:translate-x-0" />
                                <span className="relative z-10">Kunjungi Instagram</span>
                            </a>
                        </motion.div>
                    </div>
                </motion.div>
            </AnimatePresence>

            {/* ARROWS */}
            <div className="absolute bottom-20 right-6 md:right-20 hidden md:flex gap-4 z-20">
                <button
                    onClick={prev}
                    className="p-3 rounded-full bg-white/20 hover:bg-white/40 backdrop-blur-lg text-white transition cursor-pointer"
                >
                    <ChevronLeft className="text-white w-6 h-6" />
                </button>

                <button
                    onClick={next}
                    className="p-3 rounded-full bg-white/20 hover:bg-white/40 backdrop-blur-lg text-white transition cursor-pointer"
                >
                    <ChevronRight className="text-white w-6 h-6" />
                </button>
            </div>

            {/* INDICATOR */}
            <div className="absolute left-0 right-0 bottom-8 z-20 px-6 md:px-20">
                <div className="flex gap-1 h-1">
                    {heroSlides.map((_, i) => {
                        return (
                            <button
                                key={i}
                                onClick={() => setActive(i)}
                                aria-label={`Go to slide ${i + 1}`}
                                className="flex-1 h-full bg-white/20 hover:bg-white/30 transition-colors overflow-hidden relative cursor-pointer"
                            >
                                {i < active && (
                                    <div className="h-full w-full bg-white/70" />
                                )}
                                {i === active && (
                                    <motion.div
                                        key={slide.id}
                                        className="h-full bg-yellow-500"
                                        initial={{ width: '0%' }}
                                        animate={{ width: '100%' }}
                                        transition={{ duration: slide.duration / 1000, ease: 'linear' }}
                                    />
                                )}
                            </button>
                        )
                    })}
                </div>
            </div>
        </section>
    )
}
