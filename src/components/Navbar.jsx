import { useEffect, useMemo, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { motion } from "framer-motion"
import { Menu, ArrowUpRight } from "lucide-react"
import { navMenu } from "@/data/navMenu"
import MobileMenu from "./MobileMenu"
import { useAuth } from "@/context/AuthContext"
import API_CONFIG from "@/config/api"
import logoDark from "@/assets/img/logo-dkv-dark.png"
import logoLight from "@/assets/img/logo-dkv-light.png"

const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1,
            delayChildren: 0.2,
        },
    },
}

const itemVariants = {
    hidden: { opacity: 0, y: -10 },
    visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.3, ease: "easeOut" },
    },
}

const MotionLink = motion.create(Link)

const isExternalHref = (href) => /^(https?:\/\/|mailto:|tel:)/i.test(String(href || "").trim())
const isHashHref = (href) => String(href || "").trim().startsWith("#")
const isInternalRoute = (href) => String(href || "").trim().startsWith("/")

export default function Navbar() {
    const [scrollY, setScrollY] = useState(0)
    const [open, setOpen] = useState(false)
    const [openIdx, setOpenIdx] = useState(null)
    const [hoveredIdx, setHoveredIdx] = useState(null)
    const { pathname } = useLocation()
    const { user, isAuthenticated, logout } = useAuth()
    const [avatarError, setAvatarError] = useState(false)

    const serverBaseUrl = useMemo(() => {
        const base = String(API_CONFIG?.BASE_URL || "").trim()
        if (!base) return ""
        return base.endsWith("/api") ? base.slice(0, -4) : base
    }, [])

    const imageUrl = (rawPath) => {
        if (!rawPath) return ""
        const raw = String(rawPath).trim()
        if (!raw) return ""
        if (/^(https?:\/\/|data:)/i.test(raw)) return raw
        if (!serverBaseUrl) return ""
        const normalized = raw.replaceAll("\\", "/").replace(/^\/+/, "")
        return `${serverBaseUrl}/${normalized}`
    }

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    // Hero section height = 100vh (screen height)
    const heroHeight = typeof window !== "undefined" ? window.innerHeight : 100
    const isInHeroSection = scrollY < heroHeight - 80
    const isHomePage = pathname === "/"

    // Transparent hanya di home page saat di hero section
    // Di halaman lain selalu solid white
    const isLight = !isHomePage || !isInHeroSection

    useEffect(() => {
        const onScroll = () => setScrollY(window.scrollY)
        window.addEventListener("scroll", onScroll)
        return () => window.removeEventListener("scroll", onScroll)
    }, [])

    return (
        <>
            <motion.header
                initial={{ y: -80 }}
                animate={{ y: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
            >
                <motion.div
                    animate={{
                        backgroundColor: isLight ? "rgba(255, 255, 255, 0.8)" : "rgba(0, 0, 0, 0)",
                        boxShadow: isLight
                            ? "0 0 1px rgba(0, 0, 0, 0.2), 0 4px 12px rgba(0, 0, 0, 0.1)"
                            : "none",
                    }}
                    transition={{ duration: 0.4, ease: "easeInOut" }}
                    className={`fixed top-0 w-full z-50`}
                    style={{
                        backdropFilter: isLight ? "blur(12px)" : "none",
                    }}
                >
                    <div className="max-w-7xl mx-auto px-6 h-17 flex items-center justify-between">

                        {/* LOGO */}
                        <motion.div
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            transition={{ type: "spring", stiffness: 400, damping: 10 }}
                        >
                            <Link to="/">
                                <motion.img
                                    src={isLight ? logoLight : logoDark}
                                    alt="TEFA DKV Logo"
                                    className="h-10"
                                    animate={{
                                        filter: isLight ? "brightness(1)" : "brightness(1.1)",
                                    }}
                                    transition={{ duration: 0.3 }}
                                />
                            </Link>
                        </motion.div>

                        {/* MENU DESKTOP */}
                        <motion.nav
                            className="hidden md:flex gap-8"
                            variants={containerVariants}
                            initial="hidden"
                            animate="visible"
                        >
                            {navMenu.map((item, idx) => {
                                const hasChildren = !!item.children?.length
                                const isOpen = openIdx === idx
                                const isHovered = hoveredIdx === idx
                                const href = String(item.href || "").trim()
                                const isInternal = isInternalRoute(href)
                                const isExternal = isExternalHref(href)
                                const isHash = isHashHref(href)

                                return (
                                    <motion.div
                                        key={item.label}
                                        className="relative group"
                                        onMouseEnter={() => {
                                            hasChildren && setOpenIdx(idx)
                                            setHoveredIdx(idx)
                                        }}
                                        onMouseLeave={() => {
                                            hasChildren && setOpenIdx(null)
                                            setHoveredIdx(null)
                                        }}
                                        variants={itemVariants}
                                    >
                                        {hasChildren ? (
                                            <motion.button
                                                type="button"
                                                className={`text-sm font-medium relative block py-2 ${isLight ? "text-black" : "text-white"}`}
                                                onClick={(e) => {
                                                    e.preventDefault()
                                                    setOpenIdx(isOpen ? null : idx)
                                                }}
                                                whileHover={{ x: 2 }}
                                                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                                            >
                                                {item.label}
                                                <motion.span
                                                    className="absolute bottom-0 left-0 h-0.5 bg-blue-500"
                                                    animate={{ width: isHovered ? "100%" : "0%" }}
                                                    transition={{ duration: 0.3, ease: "easeInOut" }}
                                                />
                                            </motion.button>
                                        ) : isInternal ? (
                                            <MotionLink
                                                to={href}
                                                className={`text-sm font-medium relative block py-2 ${isLight ? "text-black" : "text-white"}`}
                                                onClick={() => {
                                                    setOpenIdx(null)
                                                    setHoveredIdx(null)
                                                }}
                                                whileHover={{ x: 2 }}
                                                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                                            >
                                                {item.label}
                                                <motion.span
                                                    className="absolute bottom-0 left-0 h-0.5 bg-blue-500"
                                                    animate={{ width: isHovered ? "100%" : "0%" }}
                                                    transition={{ duration: 0.3, ease: "easeInOut" }}
                                                />
                                            </MotionLink>
                                        ) : (
                                            <motion.a
                                                href={href || (isHash ? href : "#")}
                                                target={isExternal ? "_blank" : undefined}
                                                rel={isExternal ? "noreferrer" : undefined}
                                                className={`text-sm font-medium relative block py-2 ${isLight ? "text-black" : "text-white"}`}
                                                whileHover={{ x: 2 }}
                                                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                                            >
                                                {item.label}
                                                <motion.span
                                                    className="absolute bottom-0 left-0 h-0.5 bg-blue-500"
                                                    animate={{ width: isHovered ? "100%" : "0%" }}
                                                    transition={{ duration: 0.3, ease: "easeInOut" }}
                                                />
                                            </motion.a>
                                        )}

                                        {/* DROPDOWN */}
                                        {hasChildren && (
                                            <motion.div
                                                className={`absolute left-0 top-full pt-3 pointer-events-none`}
                                                initial={{ opacity: 0, y: -10 }}
                                                animate={
                                                    isOpen
                                                        ? { opacity: 1, y: 0, pointerEvents: "auto" }
                                                        : { opacity: 0, y: -10, pointerEvents: "none" }
                                                }
                                                transition={{ duration: 0.2, ease: "easeOut" }}
                                            >
                                                <motion.div
                                                    className="min-w-70 rounded-xl border border-slate-200 bg-white/95 backdrop-blur shadow-xl p-4"
                                                    initial={{ y: -10 }}
                                                    animate={isOpen ? { y: 0 } : { y: -10 }}
                                                    transition={{ duration: 0.2 }}
                                                >
                                                    <motion.ul
                                                        className="grid gap-2"
                                                        variants={containerVariants}
                                                        initial="hidden"
                                                        animate={isOpen ? "visible" : "hidden"}
                                                    >
                                                        {item.children.map((child) => (
                                                            <motion.li
                                                                key={child.label}
                                                                variants={itemVariants}
                                                            >
                                                                {isInternalRoute(child.href) ? (
                                                                    <MotionLink
                                                                        to={child.href}
                                                                        className="block rounded-lg px-4 py-2.5 text-slate-900 transition"
                                                                        onClick={() => {
                                                                            setOpenIdx(null)
                                                                            setHoveredIdx(null)
                                                                        }}
                                                                        whileHover={{
                                                                            backgroundColor: "rgba(226, 232, 240, 0.8)",
                                                                            x: 4,
                                                                        }}
                                                                        transition={{ type: "spring", stiffness: 300 }}
                                                                    >
                                                                        <motion.div className="text-sm font-semibold text-slate-900">
                                                                            {child.label}
                                                                        </motion.div>
                                                                        {child.description && (
                                                                            <motion.div
                                                                                className="text-xs text-slate-500 mt-1"
                                                                                initial={{ opacity: 0 }}
                                                                                animate={{ opacity: 1 }}
                                                                                transition={{ delay: 0.1 }}
                                                                            >
                                                                                {child.description}
                                                                            </motion.div>
                                                                        )}
                                                                    </MotionLink>
                                                                ) : (
                                                                    <motion.a
                                                                        href={child.href}
                                                                        target={isExternalHref(child.href) ? "_blank" : undefined}
                                                                        rel={isExternalHref(child.href) ? "noreferrer" : undefined}
                                                                        className="block rounded-lg px-4 py-2.5 text-slate-900 transition"
                                                                        whileHover={{
                                                                            backgroundColor: "rgba(226, 232, 240, 0.8)",
                                                                            x: 4,
                                                                        }}
                                                                        transition={{ type: "spring", stiffness: 300 }}
                                                                    >
                                                                        <motion.div className="text-sm font-semibold text-slate-900">
                                                                            {child.label}
                                                                        </motion.div>
                                                                        {child.description && (
                                                                            <motion.div
                                                                                className="text-xs text-slate-500 mt-1"
                                                                                initial={{ opacity: 0 }}
                                                                                animate={{ opacity: 1 }}
                                                                                transition={{ delay: 0.1 }}
                                                                            >
                                                                                {child.description}
                                                                            </motion.div>
                                                                        )}
                                                                    </motion.a>
                                                                )}
                                                            </motion.li>
                                                        ))}
                                                    </motion.ul>
                                                </motion.div>
                                            </motion.div>
                                        )}
                                    </motion.div>
                                )
                            })}
                        </motion.nav>

                        {/* ACTION */}
                        <motion.div
                            className="hidden md:flex gap-4"
                            variants={containerVariants}
                            initial="hidden"
                            animate="visible"
                        >
                            {isAuthenticated && user ? (
                                <motion.div variants={itemVariants}>
                                    <div className="dropdown dropdown-end">
                                        <motion.button
                                            type="button"
                                            whileHover={{ scale: 1.05 }}
                                            whileTap={{ scale: 0.95 }}
                                            transition={{ type: "spring", stiffness: 400, damping: 15 }}
                                            className={`w-10 h-10 rounded-full overflow-hidden grid place-items-center ring-1 ${isLight
                                                ? "bg-blue-600 ring-blue-200"
                                                : "bg-white/20 ring-white/30"
                                                }`}
                                            title={user?.namaLengkap || "Akun"}
                                        >
                                            {user?.image && !avatarError ? (
                                                <img
                                                    src={imageUrl(user.image)}
                                                    alt={user?.namaLengkap || "User"}
                                                    className="w-full h-full object-cover"
                                                    onError={() => setAvatarError(true)}
                                                />
                                            ) : (
                                                <span className="text-white font-bold text-sm">
                                                    {String(user?.namaLengkap || "?").charAt(0).toUpperCase()}
                                                </span>
                                            )}
                                        </motion.button>

                                        <ul className="dropdown-content menu p-2 shadow bg-base-100 rounded-box w-56 text-sm">
                                            <li className="menu-title">
                                                <span className="text-xs truncate">{user?.namaLengkap || "User"}</span>
                                            </li>
                                            <li className="text-xs">
                                                <span className="truncate">@{user?.username || "-"}</span>
                                            </li>
                                            <li>
                                                <button type="button" onClick={handleLogout} className="text-xs">Logout</button>
                                            </li>
                                        </ul>
                                    </div>
                                </motion.div>
                            ) : (
                                <motion.div variants={itemVariants}>
                                    <motion.div
                                        whileHover={{ scale: 1.08 }}
                                        whileTap={{ scale: 0.95 }}
                                        transition={{ type: "spring", stiffness: 400, damping: 15 }}
                                    >
                                        <Link
                                            to="/login"
                                            className={`px-5 py-2 rounded-full text-sm font-semibold inline-flex items-center gap-1 transition ${isLight
                                                ? "bg-blue-600 text-white hover:bg-blue-700"
                                                : "bg-white/20 text-white hover:bg-white/30"
                                                }`}
                                        >
                                            Login
                                            <motion.span
                                                animate={{ x: [0, 3, 0] }}
                                                transition={{ duration: 2, repeat: Infinity }}
                                            >
                                                <ArrowUpRight className="w-5 h-5" />
                                            </motion.span>
                                        </Link>
                                    </motion.div>
                                </motion.div>
                            )}
                        </motion.div>

                        {/* MOBILE BUTTON */}
                        <motion.button
                            onClick={() => setOpen(true)}
                            className={`md:hidden ${isLight ? "text-black" : "text-white"}`}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.95 }}
                            transition={{ type: "spring", stiffness: 400, damping: 10 }}
                        >
                            <Menu className="w-6 h-6" />
                        </motion.button>
                    </div>
                </motion.div>
            </motion.header>

            <MobileMenu open={open} setOpen={setOpen} />
        </>
    )
}
