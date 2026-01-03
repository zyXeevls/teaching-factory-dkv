import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { motion, AnimatePresence } from "framer-motion"
import { X, ChevronDown } from "lucide-react"
import { navMenu } from "@/data/navMenu"
import { useAuth } from "@/context/AuthContext"
import API_CONFIG from "@/config/api"

// This repo doesn't use PropTypes or TS for props
// eslint-disable-next-line react/prop-types
export default function MobileMenu({ open, setOpen }) {
    const [openIdx, setOpenIdx] = useState(null)
    const { user, isAuthenticated, loading, logout } = useAuth()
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
        setOpen(false)
        logout()
        window.location.assign("/")
    }

    const toggleSubmenu = (idx) => {
        setOpenIdx(openIdx === idx ? null : idx)
    }

    const isExternalHref = (href) => /^(https?:\/\/|mailto:|tel:)/i.test(String(href || "").trim())
    const isHashHref = (href) => String(href || "").trim().startsWith("#")
    const isInternalRoute = (href) => String(href || "").trim().startsWith("/")

    return (
        <AnimatePresence>
            {open && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setOpen(false)}
                        className="fixed inset-0 bg-black/50 z-40"
                    />

                    {/* Sidebar */}
                    <motion.div
                        initial={{ x: -320 }}
                        animate={{ x: 0 }}
                        exit={{ x: -320 }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        className="fixed left-0 top-0 w-80 h-screen bg-white z-100 overflow-y-auto"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between p-6 border-b border-slate-100">
                            <h2 className="text-xl font-bold text-slate-900">Menu</h2>
                            <button
                                onClick={() => setOpen(false)}
                                className="p-2 hover:bg-slate-100 rounded-lg transition"
                            >
                                <X className="w-5 h-5 text-slate-600" />
                            </button>
                        </div>

                        {/* Navigation */}
                        <nav className="p-6">
                            <ul className="space-y-2">
                                {navMenu.map((item, idx) => {
                                    const hasChildren = !!item.children?.length
                                    const isOpen = openIdx === idx
                                    const href = String(item.href || "").trim()
                                    const isInternal = isInternalRoute(href)
                                    const isHash = isHashHref(href)
                                    const isExternal = isExternalHref(href)

                                    return (
                                        <li key={item.label}>
                                            <div className="flex items-center">
                                                {hasChildren ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleSubmenu(idx)}
                                                        className="flex-1 text-left px-4 py-3 rounded-lg text-slate-900 font-medium hover:bg-slate-100 transition"
                                                    >
                                                        {item.label}
                                                    </button>
                                                ) : isInternal ? (
                                                    <Link
                                                        to={href}
                                                        onClick={() => setOpen(false)}
                                                        className="flex-1 px-4 py-3 rounded-lg text-slate-900 font-medium hover:bg-slate-100 transition"
                                                    >
                                                        {item.label}
                                                    </Link>
                                                ) : (
                                                    <a
                                                        href={href || (isHash ? href : "#")}
                                                        onClick={() => setOpen(false)}
                                                        target={isExternal ? "_blank" : undefined}
                                                        rel={isExternal ? "noreferrer" : undefined}
                                                        className="flex-1 px-4 py-3 rounded-lg text-slate-900 font-medium hover:bg-slate-100 transition"
                                                    >
                                                        {item.label}
                                                    </a>
                                                )}
                                                {hasChildren && (
                                                    <button
                                                        onClick={() => toggleSubmenu(idx)}
                                                        className={`px-3 py-3 transition ${isOpen ? "rotate-180" : ""}`}
                                                    >
                                                        <ChevronDown className="w-5 h-5 text-slate-600" />
                                                    </button>
                                                )}
                                            </div>

                                            {/* Submenu */}
                                            <AnimatePresence>
                                                {hasChildren && isOpen && (
                                                    <motion.ul
                                                        initial={{ opacity: 0, height: 0 }}
                                                        animate={{ opacity: 1, height: "auto" }}
                                                        exit={{ opacity: 0, height: 0 }}
                                                        className="space-y-1 mt-1 ml-4 border-l border-slate-200 pl-4"
                                                    >
                                                        {item.children.map((child) => (
                                                            <li key={child.label}>
                                                                {isInternalRoute(child.href) ? (
                                                                    <Link
                                                                        to={child.href}
                                                                        onClick={() => setOpen(false)}
                                                                        className="block px-4 py-2 rounded-lg text-slate-700 text-sm hover:bg-slate-100 transition"
                                                                    >
                                                                        <div className="font-medium">{child.label}</div>
                                                                        {child.description && (
                                                                            <div className="text-xs text-slate-500 mt-0.5">
                                                                                {child.description}
                                                                            </div>
                                                                        )}
                                                                    </Link>
                                                                ) : (
                                                                    <a
                                                                        href={child.href}
                                                                        onClick={() => setOpen(false)}
                                                                        target={isExternalHref(child.href) ? "_blank" : undefined}
                                                                        rel={isExternalHref(child.href) ? "noreferrer" : undefined}
                                                                        className="block px-4 py-2 rounded-lg text-slate-700 text-sm hover:bg-slate-100 transition"
                                                                    >
                                                                        <div className="font-medium">{child.label}</div>
                                                                        {child.description && (
                                                                            <div className="text-xs text-slate-500 mt-0.5">
                                                                                {child.description}
                                                                            </div>
                                                                        )}
                                                                    </a>
                                                                )}
                                                            </li>
                                                        ))}
                                                    </motion.ul>
                                                )}
                                            </AnimatePresence>
                                        </li>
                                    )
                                })}
                            </ul>
                        </nav>

                        {/* Footer Action */}
                        <div className="p-6 border-t border-slate-100 mt-6">
                            {loading ? null : isAuthenticated && user ? (
                                <div className="flex items-center justify-between gap-3">
                                    <Link to="/siswa/dashboard" onClick={() => setOpen(false)}>
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-11 h-11 rounded-full overflow-hidden bg-blue-600 grid place-items-center ring-1 ring-blue-200 shrink-0">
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
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-sm font-semibold text-slate-900 truncate">{user?.namaLengkap || "User"}</div>
                                                <div className="text-xs text-slate-500 truncate">@{user?.username || "-"}</div>
                                            </div>
                                        </div>
                                    </Link>

                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="px-4 py-2 rounded-full bg-slate-100 text-slate-900 font-semibold hover:bg-slate-200 transition text-sm"
                                    >
                                        Logout
                                    </button>
                                </div>
                            ) : (
                                <Link
                                    to="/login"
                                    onClick={() => setOpen(false)}
                                    className="w-full block text-center px-5 py-3 bg-blue-600 text-white font-semibold rounded-full hover:bg-blue-700 transition"
                                >
                                    Login
                                </Link>
                            )}
                        </div>
                    </motion.div>
                </>
            )
            }
        </AnimatePresence >
    )
}
