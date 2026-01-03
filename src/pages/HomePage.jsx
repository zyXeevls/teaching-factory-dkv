import HeroSection from "@/components/homepage/HeroSection"
import Seo from "@/components/Seo"
import { motion, useReducedMotion } from "framer-motion"
import { Link } from "react-router-dom"
import dkvHomeImg from "@/assets/img/dkv-home.png"
import { ArrowUpRight, Camera, Film, Monitor, Palette, Sparkles } from "lucide-react"

export default function HomePage() {
    const prefersReducedMotion = useReducedMotion()

    const blockIconByTitle = {
        "Animasi 2D / 3D": Film,
        "Software & Web Design": Monitor,
        "Desain Grafis & Percetakan": Palette,
        "Foto & Video Grafis": Camera,
    }

    const sectionFade = {
        hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 18 },
        visible: { opacity: 1, y: 0 },
    }

    const stagger = {
        hidden: {},
        visible: {
            transition: {
                staggerChildren: prefersReducedMotion ? 0 : 0.08,
                delayChildren: prefersReducedMotion ? 0 : 0.08,
            },
        },
    }

    const cardFade = {
        hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 10 },
        visible: { opacity: 1, y: 0 },
    }

    const blocks = [
        {
            title: "Animasi 2D / 3D",
            desc: "Dasar gerak, storytelling, rigging sederhana, hingga produksi animasi pendek dan aset 3D.",
        },
        {
            title: "Software & Web Design",
            desc: "Dasar UI/UX, wireframe, desain antarmuka, dan implementasi web sederhana untuk publikasi karya.",
        },
        {
            title: "Desain Grafis & Percetakan",
            desc: "Branding, layout, prepress, dan output cetak seperti poster, kemasan, dan materi promosi.",
        },
        {
            title: "Foto & Video Grafis",
            desc: "Produksi foto/video, lighting, editing, motion grafis dasar, dan konten publikasi.",
        },
    ]

    const pblSteps = [
        {
            title: "Brief & Target",
            desc: "Membaca kebutuhan, audiens, tujuan komunikasi, dan batasan teknis proyek.",
        },
        {
            title: "Riset & Konsep",
            desc: "Riset referensi, moodboard, sketsa/wireframe, dan arah visual yang disepakati.",
        },
        {
            title: "Produksi & Kolaborasi",
            desc: "Eksekusi karya dengan pembagian peran (art, layout, animasi, foto/video, editor) dan timeline kerja.",
        },
        {
            title: "Review & Revisi",
            desc: "Quality check, revisi terukur, dan perbaikan berdasarkan feedback.",
        },
        {
            title: "Final & Publikasi",
            desc: "Output final siap pakai, siap cetak/unggah, dan terdokumentasi sebagai portofolio.",
        },
    ]

    const valueProps = [
        {
            title: "Portofolio bagi siswa",
            desc: "Setiap blok dan proyek menghasilkan output. Bukan sekadar latihan di kelas.",
        },
        {
            title: "Standar industri",
            desc: "Belajar workflow, disiplin proses, dan kualitas output sesuai kebutuhan dunia usaha.",
        },
        {
            title: "Kompetensi lengkap",
            desc: "Desain grafis, UI/UX dasar, foto-video, Animasi yang mendalam.",
        },
        {
            title: "Soft skill",
            desc: "Kolaborasi tim, presentasi, dan komunikasi.",
        },
    ]

    const showcase = [
        {
            title: "Branding & Identitas",
            desc: "Logo, guideline sederhana, kemasan, dan materi promosi yang konsisten.",
        },
        {
            title: "Konten & Publikasi",
            desc: "Poster, feed sosial media, konten kampanye sekolah/komunitas, serta dokumentasi kegiatan.",
        },
        {
            title: "UI/UX & Web Dasar",
            desc: "Wireframe, desain antarmuka, dan implementasi web sederhana untuk portofolio.",
        },
        {
            title: "Motion & Animasi",
            desc: "Animasi pendek, bumper, dan aset visual bergerak untuk kebutuhan digital.",
        },
        {
            title: "Foto & Video",
            desc: "Teknik pengambilan gambar, editing, dan storytelling visual untuk karya yang kuat.",
        },
        {
            title: "Uji Kompetensi",
            desc: "Persiapan sertifikasi kompetensi sesuai standar industri kreatif.",
        },
    ]

    return (
        <div className="min-h-screen bg-base-100">
            <Seo
                title="TEFA DKV Skensa"
                description="Teaching Factory Desain Komunikasi Visual (TEFA DKV) SMKN 1 Rangkasbitung — belajar berbasis project, sistem blok, dan menghasilkan portofolio siswa."
                jsonLd={{
                    "@context": "https://schema.org",
                    "@type": "EducationalOrganization",
                    name: "TEFA DKV Skensa",
                    url: "https://tefadkvskensa.my.id/",
                    sameAs: ["https://www.instagram.com/tefadkvskensa/"],
                }}
            />
            <HeroSection />

            {/* About */}
            <motion.section
                id="about"
                className="py-18 md:py-24 px-6"
                variants={sectionFade}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: "easeOut" }}
            >
                <div className="max-w-7xl mx-auto">
                    <div className="grid md:grid-cols-2 gap-12 items-center">
                        <motion.div
                            whileHover={prefersReducedMotion ? undefined : { y: -6, scale: 1.01 }}
                            transition={{ type: "spring", stiffness: 260, damping: 18 }}
                            className="card"
                        >
                            <figure className="overflow-hidden">
                                <img
                                    src={dkvHomeImg}
                                    alt="TEFA DKV SMKN 1 Rangkasbitung"
                                    loading="lazy"
                                    decoding="async"
                                    className="w-100 h-auto object-cover"
                                />
                            </figure>
                        </motion.div>

                        <div>
                            <div className="text-sm font-semibold text-indigo-500">Teaching Factory</div>
                            <h2 className="text-3xl md:text-4xl font-bold mt-2">
                                DKV SMKN 1 Rangkasbitung
                            </h2>
                            <p className="mt-4 text-base-content/70 leading-relaxed">
                                Teaching Factory Desain Komunikasi Visual (Tefa DKV) di SMKN 1 Rangkasbitung adalah program kejuruan yang menggabungkan pembelajaran desain grafis dengan praktik industri nyata dan
                                menghasilkan karya yang sesuai standar profesional. Bertujuan untuk meningkatkan kualitas lulusan SMK melalui pembelajaran berbasis produksi yang melibatkan kerja sama antara SMK, dunia usaha, industri
                            </p>
                            <p className="mt-4 text-base-content/70 leading-relaxed">
                                Fokusnya bukan hanya bisa desain, tetapi siap kerja, disiplin proses, memahami brief, mampu presentasi, dan menghasilkan output yang bisa dipakai.
                            </p>

                            <div className="mt-6 grid sm:grid-cols-2 gap-3">
                                <div className="card bg-base-200">
                                    <div className="card-body py-5">
                                        <div className="font-semibold text-indigo-500">Berbasis Project Based Learning</div>
                                        <div className="text-sm text-base-content/70">Menghasilkan sebuah karya dan portofolio</div>
                                    </div>
                                </div>
                                <div className="card bg-base-200">
                                    <div className="card-body py-5">
                                        <div className="font-semibold text-indigo-500">Workflow industri</div>
                                        <div className="text-sm text-base-content/70">Mengikuti alur kerja industri</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </motion.section>

            <motion.section
                className="relative w-full min-h-[70vh] md:min-h-[90vh] bg-[url('@/assets/img/fotvid.webp')] bg-center bg-no-repeat bg-cover"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8 }}
            >
                <div className="absolute inset-0 bg-black/55" />

                <div className="relative z-10 w-full min-h-[70vh] md:min-h-[90vh] px-5 md:px-20 flex items-center">
                    <div className="max-w-3xl">
                        <p className="text-xs font-semibold text-white/90 tracking-widest">
                            PEMBELAJARAN MENDALAM
                        </p>
                        <h4 className="mt-2 text-2xl md:text-3xl font-bold tracking-wide text-white">
                            Pembelajaran Sistem Blok
                        </h4>
                        <p className="mt-4 text-sm md:text-base text-white/90 leading-relaxed">
                            Metode di mana materi diorganisir dalam unit-unit pembelajaran yang dipelajari secara mendalam dan tuntas dalam periode waktu tertentu.
                            Pada kelas XI, pembelajaran DKV dibagi ke dalam empat blok keahlian utama: Animasi 2D/3D, Software & Web Design, Desain Grafis & Percetakan,
                            serta Foto & Video Grafis
                        </p>

                        <div className="mt-7">
                            <a
                                className="btn btn-ghost group relative overflow-hidden text-white border-white/30 hover:bg-transparent hover:text-gray-900"
                                href="#blok"
                            >
                                <span className="absolute inset-0 origin-left scale-x-0 bg-white transition-transform duration-300 ease-out group-hover:scale-x-100" />
                                <span className="relative z-10 flex items-center gap-1">
                                    Selengkapnya <ArrowUpRight className="w-5 h-5" />
                                </span>
                            </a>
                        </div>
                    </div>
                </div>
            </motion.section>

            {/* PBL */}
            <motion.section
                id="pbl"
                className="py-18 md:py-24 px-6 bg-base-200"
                variants={sectionFade}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }
                }
                transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: "easeOut" }}
            >
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
                        <div>
                            <div className="text-sm font-semibold text-primary">Metode Belajar</div>
                            <h2 className="text-3xl md:text-4xl font-bold mt-2">Project Based Learning</h2>
                            <p className="mt-3 text-base-content/70 max-w-2xl">
                                Pembelajaran diarahkan ke hasil dan proses kerja. Setiap proyek mengasah kreativitas, problem solving, dan komunikasi visual—sekaligus membangun portofolio siswa.
                            </p>
                        </div>
                    </div>

                    <div className="mt-10 grid lg:grid-cols-2 gap-8">
                        <div className="card bg-base-100 shadow-xl">
                            <div className="card-body">
                                <div className="font-semibold">Alur kerja (ringkas)</div>
                                <ul className="timeline timeline-vertical mt-4">
                                    {pblSteps.map((s, idx) => (
                                        <li key={s.title}>
                                            <div className="timeline-middle" />
                                            <div className={`timeline-${idx % 2 === 0 ? "start" : "end"}`}
                                            >
                                                <div className="font-semibold">{s.title}</div>
                                                <div className="text-sm text-base-content/70 timeline-end timeline-box">{s.desc}</div>
                                            </div>
                                            <hr className="bg-primary" />
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        <div className="grid gap-4">
                            <div className="card bg-base-100 shadow-xl">
                                <div className="card-body">
                                    <div className="font-semibold">Apa yang dilatih?</div>
                                    <div className="mt-3">
                                        <div className="join join-vertical w-full">
                                            <div className="collapse collapse-arrow join-item bg-base-200/40">
                                                <input type="checkbox" />
                                                <div className="collapse-title text-sm font-semibold">
                                                    Disiplin proses & deadline
                                                </div>
                                                <div className="collapse-content">
                                                    <p className="text-sm text-base-content/70">
                                                        Membiasakan alur kerja rapi dan target waktu yang jelas: mulai dari brief, eksekusi, revisi, sampai final.
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="collapse collapse-arrow join-item bg-base-200/40">
                                                <input type="checkbox" />
                                                <div className="collapse-title text-sm font-semibold">
                                                    Kerja tim dan pembagian peran
                                                </div>
                                                <div className="collapse-content">
                                                    <p className="text-sm text-base-content/70">
                                                        Kolaborasi dalam tim dengan peran berbeda (art/layout/animasi/foto-video/editor) agar output konsisten.
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="collapse collapse-arrow join-item bg-base-200/40">
                                                <input type="checkbox" />
                                                <div className="collapse-title text-sm font-semibold">
                                                    Presentasi & komunikasi visual
                                                </div>
                                                <div className="collapse-content">
                                                    <p className="text-sm text-base-content/70">
                                                        Menjelaskan konsep, alasan desain, dan hasil akhir secara runtut—supaya karya mudah dipahami audiens.
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="collapse collapse-arrow join-item bg-base-200/40">
                                                <input type="checkbox" />
                                                <div className="collapse-title text-sm font-semibold">
                                                    Revisi berbasis feedback
                                                </div>
                                                <div className="collapse-content">
                                                    <p className="text-sm text-base-content/70">
                                                        Menerima masukan, melakukan perbaikan terukur, dan menjaga kualitas sebelum publikasi.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="card bg-base-100 shadow-xl">
                                <div className="card-body">
                                    <div className="font-semibold">Selaras dengan publikasi</div>
                                    <p className="text-sm text-base-content/70 mt-2">
                                        Aktivitas dan karya siswa didokumentasikan secara berkala melalui kanal resmi.
                                    </p>
                                    <div className="mt-4">
                                        <a
                                            className="btn btn-primary"
                                            href="https://www.instagram.com/tefadkvskensa/"
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            Lihat dokumentasi di Instagram
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </motion.section>

            {/* Blocks */}
            <motion.section
                id="blok"
                className="py-18 md:py-24 px-6"
                variants={sectionFade}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: "easeOut" }}
            >
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
                        <div>
                            <div className="text-sm font-semibold text-primary">Materi kejuruan</div>
                            <h2 className="text-3xl md:text-4xl font-bold mt-2">Sistem Blok</h2>
                            <p className="mt-3 text-base-content/70 max-w-2xl">
                                Pada kelas xi fokus full kejuruan dengan pembagian 4 blok. Setiap blok memperdalam skill dan menghasilkan karya sebagai output.
                            </p>
                        </div>
                    </div>

                    <div className="mt-10 grid md:grid-cols-2 gap-6">
                        {blocks.map((b) => (
                            <motion.div
                                key={b.title}
                                variants={cardFade}
                                whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                                className="card bg-base-100 shadow-xl"
                            >
                                <div className="card-body">
                                    {(() => {
                                        const Icon = blockIconByTitle[b.title] ?? Sparkles
                                        return (
                                            <div className="flex flex-cols gap-5">
                                                <span
                                                    className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-linear-to-br fro-gray-50 to-base-300 shadow-md ring-1 ring-base-300"
                                                    aria-hidden="true"
                                                >
                                                    <Icon className="w-8 h-8 text-primary" />
                                                </span>
                                                <div className="flex flex-col">
                                                    <span>{b.title}</span>
                                                    <p className="text-base-content/70">{b.desc}</p>
                                                </div>
                                            </div>
                                        )
                                    })()}
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </motion.section>

            {/* Value props */}
            <motion.section
                id="keunggulan"
                className="py-18 md:py-24 px-6 bg-base-200"
                variants={sectionFade}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: "easeOut" }}
            >
                <div className="max-w-7xl mx-auto">
                    <div>
                        <div className="text-sm font-semibold text-primary">Keunggulan Program</div>
                        <h2 className="text-3xl md:text-4xl font-bold mt-2">Belajar desain yang relevan & terukur</h2>
                        <p className="mt-3 text-base-content/70 max-w-3xl">
                            DKV di SMKN 1 Rangkasbitung menekankan proses dan hasil. Siswa bukan hanya belajar tools, tetapi juga cara berpikir desain, komunikasi, dan kualitas output.
                        </p>
                    </div>

                    <motion.div
                        className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
                        variants={stagger}
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true, amount: 0.2 }}
                    >
                        {valueProps.map((it) => (
                            <motion.div
                                key={it.title}
                                variants={cardFade}
                                whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                                className="card bg-base-100 shadow"
                            >
                                <div className="card-body">
                                    <h3 className="card-title text-base">{it.title}</h3>
                                    <p className="text-sm text-base-content/70 leading-relaxed">{it.desc}</p>
                                </div>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </motion.section>

            {/* Showcase */}
            <motion.section
                id="karya"
                className="py-18 md:py-24 px-6"
                variants={sectionFade}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: "easeOut" }}
            >
                <div className="max-w-7xl mx-auto">
                    <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
                        <div>
                            <div className="text-sm font-semibold text-primary">Karya & Portofolio</div>
                            <h2 className="text-3xl md:text-4xl font-bold mt-2">Output yang bisa ditunjukkan</h2>
                            <p className="mt-3 text-base-content/70 max-w-3xl">
                                Siswa membangun portofolio dari berbagai jenis output komunikasi visual. Fokusnya: karya rapi, alasan desain jelas, dan siap dipublikasikan.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Link to="/blog" className="btn btn-primary">
                                Lihat dokumentasi di Blog
                            </Link>
                            <a
                                className="btn btn-outline"
                                href="https://www.instagram.com/tefadkvskensa/"
                                target="_blank"
                                rel="noreferrer"
                            >
                                Instagram <ArrowUpRight className="w-4 h-4" />
                            </a>
                        </div>
                    </div>

                    <motion.div
                        className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
                        variants={stagger}
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true, amount: 0.2 }}
                    >
                        {showcase.map((it) => (
                            <motion.div
                                key={it.title}
                                variants={cardFade}
                                whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                                className="card bg-base-100 shadow"
                            >
                                <div className="card-body">
                                    <h3 className="card-title">{it.title}</h3>
                                    <p className="text-base-content/70">{it.desc}</p>
                                </div>
                            </motion.div>
                        ))}
                    </motion.div>
                </div>
            </motion.section>

            {/* CTA */}
            <motion.section
                id="partisipasi"
                className="py-18 md:py-24 px-6 bg-base-200"
                variants={sectionFade}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.5, ease: "easeOut" }}
            >
                <div className="max-w-7xl mx-auto">
                    <div className="card bg-base-100 shadow">
                        <div className="card-body md:flex-row md:items-center md:justify-between gap-5">
                            <div>
                                <h2 className="text-2xl md:text-3xl font-bold">Ingin bertanya atau memberi masukan?</h2>
                                <p className="mt-2 text-base-content/70 max-w-2xl">
                                    Kami terbuka untuk pertanyaan dari calon siswa/orang tua/pendidik, dan masukan dari pelanggan terkait layanan TEFA DKV.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Link to="/feedback" className="btn btn-primary">
                                    Isi Feedback
                                </Link>
                                <a
                                    className="btn btn-outline"
                                    href="#about"
                                >
                                    Tentang TEFA
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </motion.section>
        </div >
    )
}
