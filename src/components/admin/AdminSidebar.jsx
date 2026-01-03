import PropTypes from "prop-types"
import { NavLink } from "react-router-dom"
import { BarChart3, Users, Settings, Sheet, ClipboardClock, ChartNoAxesCombined, Contact, MessageSquareMore, ShieldCheck, Newspaper } from "lucide-react"
import LogoTefaDkvLight from "@/assets/img/logo-dkv-light.png"

export default function AdminSidebar({ isOpen, onClose }) {
    void isOpen

    const menuItems = [
        { label: "Dashboard", href: "/admin/dashboard", icon: BarChart3 },
        { label: "Kelola Siswa", href: "/admin/kelola-siswa", icon: Users },
        { label: "Jobsheet", href: "/admin/jobsheet", icon: Sheet },
        { label: "Logbook Siswa", href: "/admin/logbook-siswa", icon: ClipboardClock },
        { label: "Paspor Skill Siswa", href: "/admin/paspor-skill-siswa", icon: ChartNoAxesCombined },
        { label: "Kehadiran & Kinerja", href: "/admin/kehadiran-kinerja-siswa", icon: Contact },
        { label: "Feedback Pelanggan", href: "/admin/feedback-pelanggan", icon: MessageSquareMore },
        { label: "Quality Control", href: "/admin/quality-control", icon: ShieldCheck },
        { label: "Blog / Berita", href: "/admin/blog", icon: Newspaper },
        { label: "Settings", href: "/admin/settings", icon: Settings },
    ]

    return (
        <div className="drawer-side no-scrollbar">
            <label htmlFor="my-drawer-2" className="drawer-overlay"></label>
            <div className="menu p-4 w-80 min-h-full bg-white text-base-content border-r border-gray-200">
                <div className="mb-6 ms-2">
                    <img src={LogoTefaDkvLight} alt="TEFA DKV Logo" />
                    <p className="text-sm text-gray-500 mt-1">Admin Panel</p>
                    <a href="https://github.com/zyXeevls" target="__blank" className="text-xs text-gray-400 hover:text-gray-300 hover:underline underline-offset-3">v1.0 - Muhamad Jaelani</a>
                </div>
                <div className="divider my-2"></div>
                <ul className="space-y-1">
                    {menuItems.map((item, idx) => {
                        const Icon = item.icon
                        return (
                            <li key={idx}>
                                <NavLink
                                    to={item.href}
                                    onClick={onClose}
                                    className={({ isActive }) =>
                                        [
                                            "w-full text-left gap-3 rounded-lg transition-all px-3 py-2",
                                            isActive ? "text-blue-500 font-semibold bg-base-200" : "text-gray-700 hover:bg-blue-50 hover:text-blue-600",
                                        ].join(" ")
                                    }
                                >
                                    <Icon className="w-5 h-5" />
                                    <span className="font-medium">{item.label}</span>
                                </NavLink>
                            </li>
                        )
                    })}
                </ul>
                <div className="divider my-4"></div>
                <div className="p-4 bg-linear-to-br from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
                    <p className="text-xs font-semibold text-gray-900">Quick Stats</p>
                    <div className="mt-3 space-y-2">
                        <div className="flex justify-between text-xs">
                            <span className="text-gray-600">Active Users</span>
                            <span className="font-bold text-blue-600">235</span>
                        </div>
                        <div className="flex justify-between text-xs">
                            <span className="text-gray-600">Pending Tasks</span>
                            <span className="font-bold text-yellow-600">12</span>
                        </div>
                        <div className="flex justify-between text-xs">
                            <span className="text-gray-600">System Health</span>
                            <span className="font-bold text-green-600">98%</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

AdminSidebar.propTypes = {
    isOpen: PropTypes.bool,
    onClose: PropTypes.func.isRequired,
}
