import { motion } from "framer-motion"
import { Home, FileText, Book, BarChart3, User } from "lucide-react"
import { useLocation, useNavigate } from "react-router-dom"

export default function SiswaBottomNav() {
    const navigate = useNavigate()
    const location = useLocation()

    const navItems = [
        { id: "dashboard", label: "Dashboard", icon: Home, href: "/siswa/dashboard" },
        { id: "jobsheet", label: "Jobsheet", icon: FileText, href: "/siswa/jobsheet" },
        { id: "logbook", label: "Logbook", icon: Book, href: "/siswa/logbook" },
        { id: "qc", label: "Quality", icon: BarChart3, href: "/siswa/qc" },
        { id: "profile", label: "Profile", icon: User, href: "/siswa/profile" },
    ]

    const isActive = (href) => location.pathname === href || location.pathname.startsWith(href)

    return (
        <div
            className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-2xl z-50 md:hidden"
        >
            <div className="dock">
                {navItems.map((item) => {
                    const Icon = item.icon
                    const active = isActive(item.href)
                    return (
                        <motion.button
                            key={item.id}
                            onClick={() => navigate(item.href)}
                            className={`flex flex-col items-center justify-center gap-0.5 py-2 px-3 rounded-lg transition-all relative ${active
                                ? "text-blue-600 bg-blue-50"
                                : "text-gray-600 hover:bg-gray-50"
                                }`}
                        >
                            <Icon className="w-6 h-6" />
                            <span className="text-xs font-medium truncate">{item.label}</span>
                            {active && (
                                <motion.div
                                    layoutId="activeIndicator"
                                    className="absolute bottom-0 w-8 h-1 bg-blue-600 rounded-t-full"
                                />
                            )}
                        </motion.button>
                    )
                })}
            </div>
        </div>
    )
}
