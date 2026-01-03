import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { motion } from "framer-motion"
import { CheckCircle, Clock, AlertCircle, LogOut, BookCheck, FileText, Users, Award, BarChart3 } from "lucide-react"
import { Line, Bar, Doughnut } from "react-chartjs-2"
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    ArcElement,
    Tooltip,
    Legend,
} from "chart.js"
import StudentBottomNav from "@/components/siswa/SiswaBottomNav"
import API_CONFIG from "@/config/api"
import axios from "axios"

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend)

// eslint in this repo sometimes doesn't detect JSX member usage
void motion

const CACHE_TTL_MS = 5 * 60 * 1000

export default function StudentDashboard() {
    const { user, logout } = useAuth()

    const cacheKey = useMemo(() => {
        const id = user?.id
        const username = user?.username
        if (!id && !username) return ""
        return `studentDashboardCache:${id || username}`
    }, [user?.id, user?.username])

    const [avatarError, setAvatarError] = useState(false)

    const [dashboardLoading, setDashboardLoading] = useState(true)
    const [dashboardError, setDashboardError] = useState("")
    const [logbooks, setLogbooks] = useState([])
    const [rekapSkill, setRekapSkill] = useState(null)
    const [pasporSkills, setPasporSkills] = useState([])
    const [kinerjaLatest, setKinerjaLatest] = useState(null)

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    useEffect(() => {
        const loadCache = () => {
            if (!cacheKey) return { hit: false, fresh: false }
            try {
                const raw = sessionStorage.getItem(cacheKey)
                if (!raw) return { hit: false, fresh: false }
                const parsed = JSON.parse(raw)
                const ts = Number(parsed?.ts || 0)
                const fresh = ts > 0 && Date.now() - ts < CACHE_TTL_MS

                if (parsed?.data) {
                    setLogbooks(Array.isArray(parsed.data.logbooks) ? parsed.data.logbooks : [])
                    setRekapSkill(parsed.data.rekapSkill || null)
                    setPasporSkills(Array.isArray(parsed.data.pasporSkills) ? parsed.data.pasporSkills : [])
                    setKinerjaLatest(parsed.data.kinerjaLatest || null)
                    setDashboardError("")
                    setDashboardLoading(false)
                    return { hit: true, fresh }
                }

                return { hit: false, fresh: false }
            } catch {
                return { hit: false, fresh: false }
            }
        }

        const saveCache = (data) => {
            if (!cacheKey) return
            try {
                sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data }))
            } catch {
                // ignore quota / JSON errors
            }
        }

        const fetchDashboard = async ({ showLoading } = { showLoading: true }) => {
            try {
                if (showLoading) setDashboardLoading(true)
                setDashboardError("")

                const token = localStorage.getItem("token")
                const headers = token ? { Authorization: `Bearer ${token}` } : {}
                const username = user?.username
                const userId = user?.id

                if (!username) {
                    setDashboardError("Username tidak ditemukan")
                    return
                }

                if (!userId) {
                    setDashboardError("User ID tidak ditemukan")
                    return
                }

                const [logbookRes, rekapRes, pasporRes, kinerjaRes] = await Promise.all([
                    axios.get(`${API_CONFIG.BASE_URL}/logbook/my-logbooks`, { headers }),
                    axios.get(`${API_CONFIG.BASE_URL}/pasporskill/rekap/${encodeURIComponent(username)}`, { headers }),
                    axios.get(`${API_CONFIG.BASE_URL}/pasporskill/siswa/${encodeURIComponent(username)}`, { headers }),
                    axios.get(`${API_CONFIG.BASE_URL}/kehadirankinerja/user/${encodeURIComponent(userId)}`, { headers }),
                ])

                const nextLogbooks = Array.isArray(logbookRes?.data?.data) ? logbookRes.data.data : []
                const nextRekapSkill = rekapRes?.data?.data || null
                const nextPasporSkills = Array.isArray(pasporRes?.data?.data) ? pasporRes.data.data : []

                const kinerjaRecords = Array.isArray(kinerjaRes?.data?.data) ? kinerjaRes.data.data : []
                const nextKinerjaLatest = kinerjaRecords.length > 0 ? kinerjaRecords[0] : null

                setLogbooks(nextLogbooks)
                setRekapSkill(nextRekapSkill)
                setPasporSkills(nextPasporSkills)
                setKinerjaLatest(nextKinerjaLatest)

                saveCache({
                    logbooks: nextLogbooks,
                    rekapSkill: nextRekapSkill,
                    pasporSkills: nextPasporSkills,
                    kinerjaLatest: nextKinerjaLatest,
                })
            } catch (error) {
                console.error("Error fetching student dashboard:", error)
                setDashboardError(error?.response?.data?.message || error?.message || "Gagal memuat data dashboard")
            } finally {
                if (showLoading) setDashboardLoading(false)
            }
        }

        if (!user?.username) return

        const { hit, fresh } = loadCache()
        if (fresh) return

        // If we had cached data, refresh silently in background.
        // Otherwise do the normal loading flow.
        fetchDashboard({ showLoading: !hit })
    }, [user?.username, user?.id, cacheKey])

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

    const nilaiKinerja = useMemo(() => {
        const fields = [
            kinerjaLatest?.nilaiDisiplin,
            kinerjaLatest?.nilaiApd,
            kinerjaLatest?.nilaiKerjasama,
            kinerjaLatest?.nilaiTeknis,
            kinerjaLatest?.nilaiHasilKerja,
        ]
        const nums = fields
            .map((v) => (typeof v === "number" ? v : null))
            .filter((v) => v !== null)

        if (nums.length === 0) return null
        const avg = nums.reduce((a, b) => a + b, 0) / nums.length
        return Math.round(avg * 10) / 10
    }, [kinerjaLatest])

    const kinerjaChartData = useMemo(() => {
        const labels = ["Disiplin", "APD", "Kerjasama", "Teknis", "Hasil Kerja"]
        const values = [
            typeof kinerjaLatest?.nilaiDisiplin === "number" ? kinerjaLatest.nilaiDisiplin : 0,
            typeof kinerjaLatest?.nilaiApd === "number" ? kinerjaLatest.nilaiApd : 0,
            typeof kinerjaLatest?.nilaiKerjasama === "number" ? kinerjaLatest.nilaiKerjasama : 0,
            typeof kinerjaLatest?.nilaiTeknis === "number" ? kinerjaLatest.nilaiTeknis : 0,
            typeof kinerjaLatest?.nilaiHasilKerja === "number" ? kinerjaLatest.nilaiHasilKerja : 0,
        ]

        return {
            labels,
            datasets: [
                {
                    label: "Nilai Kinerja",
                    data: values,
                    backgroundColor: "rgba(59, 130, 246, 0.25)",
                    borderColor: "#3b82f6",
                    borderWidth: 2,
                    borderRadius: 8,
                },
            ],
        }
    }, [kinerjaLatest])



    const stats = useMemo(() => {
        const totalLogbook = logbooks.length
        const teknis = rekapSkill?.detail?.jumlahTeknis ?? 0
        const soft = rekapSkill?.detail?.jumlahSoft ?? 0
        const portofolio = rekapSkill?.detail?.jumlahPortofolio ?? 0

        return [
            { label: "Logbook", value: String(totalLogbook), icon: BookCheck, textColor: "text-blue-600", iconBg: "bg-blue-600" },
            { label: "Teknis", value: String(teknis), icon: FileText, textColor: "text-emerald-600", iconBg: "bg-emerald-600" },
            { label: "Soft", value: String(soft), icon: Users, textColor: "text-amber-600", iconBg: "bg-amber-500" },
            { label: "Portofolio", value: String(portofolio), icon: Award, textColor: "text-rose-600", iconBg: "bg-rose-500" },
            { label: "Kinerja", value: nilaiKinerja === null ? "-" : String(nilaiKinerja), icon: BarChart3, textColor: "text-indigo-600", iconBg: "bg-indigo-600" },
        ]
    }, [logbooks.length, rekapSkill, nilaiKinerja])

    const progressChartData = useMemo(() => {
        // Progress mingguan: jumlah logbook per minggu (5 minggu terakhir)
        const now = new Date()
        const weekStarts = Array.from({ length: 5 }, (_, idx) => {
            const d = new Date(now)
            d.setHours(0, 0, 0, 0)
            d.setDate(d.getDate() - (7 * (4 - idx)))
            return d
        })

        const labels = weekStarts.map((_, idx) => `Week ${idx + 1}`)

        const values = weekStarts.map((start) => {
            const end = new Date(start)
            end.setDate(end.getDate() + 6)
            end.setHours(23, 59, 59, 999)
            return logbooks.filter((lb) => {
                const t = lb?.tanggal ? new Date(lb.tanggal) : null
                return t && t >= start && t <= end
            }).length
        })

        return {
            labels,
            datasets: [
                {
                    label: "Logbook / minggu",
                    data: values,
                    borderColor: "#3b82f6",
                    backgroundColor: "rgba(59, 130, 246, 0.1)",
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: "#3b82f6",
                    pointBorderColor: "#fff",
                    pointBorderWidth: 2,
                    pointRadius: 5,
                },
            ],
        }
    }, [logbooks])

    const subjectChartData = useMemo(() => {
        const teknis = rekapSkill?.detail?.jumlahTeknis ?? 0
        const soft = rekapSkill?.detail?.jumlahSoft ?? 0
        const portofolio = rekapSkill?.detail?.jumlahPortofolio ?? 0

        return {
            labels: ["TEKNIS", "SOFT", "PORTOFOLIO"],
            datasets: [
                {
                    label: "Paspor Skill",
                    data: [teknis, soft, portofolio],
                    backgroundColor: ["#10b981", "#f59e0b", "#3b82f6"],
                    borderColor: ["#059669", "#d97706", "#1e40af"],
                    borderWidth: 2,
                },
            ],
        }
    }, [rekapSkill])

    const workloadData = useMemo(() => {
        // Beban harian: logbook 5 hari terakhir
        const now = new Date()
        const days = Array.from({ length: 5 }, (_, idx) => {
            const d = new Date(now)
            d.setHours(0, 0, 0, 0)
            d.setDate(d.getDate() - (4 - idx))
            return d
        })

        const labels = days.map((d) => d.toLocaleDateString("en-US", { weekday: "short" }))
        const values = days.map((d) => {
            const end = new Date(d)
            end.setHours(23, 59, 59, 999)
            return logbooks.filter((lb) => {
                const t = lb?.tanggal ? new Date(lb.tanggal) : null
                return t && t >= d && t <= end
            }).length
        })

        return {
            labels,
            datasets: [
                {
                    label: "Logbook",
                    data: values,
                    backgroundColor: "#3b82f6",
                    borderColor: "#1e40af",
                    borderRadius: 8,
                    borderWidth: 0,
                },
            ],
        }
    }, [logbooks])

    const tasks = useMemo(() => {
        const clamp = (text, max = 40) => {
            const t = String(text || "")
            if (t.length <= max) return t
            return `${t.slice(0, max - 1)}…`
        }

        const statusFromSkill = (status) => {
            const s = String(status || "").toLowerCase()
            if (!s) return "completed"
            if (s.includes("baru") || s.includes("pending")) return "pending"
            if (s.includes("proses") || s.includes("progress")) return "in-progress"
            return "completed"
        }

        const logbookTasks = logbooks.slice(0, 5).map((lb) => ({
            id: `lb-${lb?.id}`,
            title: `Logbook - ${clamp(lb?.aktivitas || "Aktivitas")}`,
            status: "completed",
            dueDate: lb?.tanggal || new Date().toISOString(),
            progress: 100,
        }))

        const skillTasks = pasporSkills.slice(0, 5).map((ps) => {
            const level = typeof ps?.level === "number" ? ps.level : null
            const progress = level ? Math.min(100, Math.max(0, level * 20)) : 0
            return {
                id: `ps-${ps?.id}`,
                title: `Paspor Skill (${ps?.tipe || ""}) - ${clamp(ps?.nama || "Skill")}`,
                status: statusFromSkill(ps?.status),
                dueDate: ps?.tanggal || ps?.createdAt || new Date().toISOString(),
                progress,
            }
        })

        const combined = [...logbookTasks, ...skillTasks]
        combined.sort((a, b) => new Date(b.dueDate) - new Date(a.dueDate))
        return combined.slice(0, 6)
    }, [logbooks, pasporSkills])

    const getStatusBadge = (status) => {
        const statusConfig = {
            completed: {
                icon: <CheckCircle className="w-4 h-4" />,
                text: "Selesai",
                bgColor: "bg-green-50",
                textColor: "text-green-700",
                borderColor: "border-green-200",
            },
            "in-progress": {
                icon: <Clock className="w-4 h-4" />,
                text: "Progress",
                bgColor: "bg-yellow-50",
                textColor: "text-yellow-700",
                borderColor: "border-yellow-200",
            },
            pending: {
                icon: <AlertCircle className="w-4 h-4" />,
                text: "Pending",
                bgColor: "bg-red-50",
                textColor: "text-red-700",
                borderColor: "border-red-200",
            },
        }

        const config = statusConfig[status]
        return (
            <div
                className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border ${config.bgColor} ${config.textColor} ${config.borderColor}`}
            >
                {config.icon}
                {config.text}
            </div>
        )
    }

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            legend: {
                display: true,
                position: "bottom",
            },
        },
    }

    return (
        <div className="min-h-screen bg-linear-to-br from-gray-50 to-blue-50 pb-16 overflow-hidden">
            {/* Header */}
            <motion.header
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
            >
                <div className="w-screen">
                    <div className="overflow-hidden">
                        <div className="rounded-b-md inset-x-0 bg-linear-to-br from-indigo-500 to-blue-500 pb-24">
                            <div className="p-4 sm:p-6 pb-10 sm:pb-12">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-blue-100 text-xs sm:text-sm font-medium">
                                            Hari ini, {new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}
                                        </p>
                                        <h1 className="mt-1 text-white text-xl sm:text-2xl font-bold">
                                            Selamat datang, {user?.namaLengkap?.split(" ")[0]}
                                        </h1>
                                        <p className="mt-1 text-blue-100 text-xs sm:text-sm">Dashboard siswa TEFA</p>
                                    </div>

                                    <div className="dropdown dropdown-end">
                                        <button className="btn btn-ghost btn-sm sm:btn-md btn-circle avatar text-white hover:bg-white/10">
                                            <div className="w-10 h-10 rounded-full bg-white/15 ring-1 ring-white/50 overflow-hidden grid place-items-center">
                                                {user?.image && !avatarError ? (
                                                    <img
                                                        src={imageUrl(user.image)}
                                                        alt={user?.namaLengkap || "Siswa"}
                                                        className="w-full h-full object-cover"
                                                        onError={() => setAvatarError(true)}
                                                    />
                                                ) : (
                                                    <span className="text-white font-bold text-sm">
                                                        {String(user?.namaLengkap || "?").charAt(0).toUpperCase()}
                                                    </span>
                                                )}
                                            </div>
                                        </button>
                                        <ul className="dropdown-content menu p-2 shadow bg-base-100 rounded-box w-44 text-sm">
                                            <li className="menu-title">
                                                <span className="text-xs">{user?.namaLengkap}</span>
                                            </li>
                                            <li className="text-xs">
                                                <span>Kelas: {user?.kelas}</span>
                                            </li>
                                            <li>
                                                <a href="/siswa/profile" className="text-xs">
                                                    Profil
                                                </a>
                                            </li>
                                            <li>
                                                <a href="/" className="text-xs">Website</a>
                                            </li>
                                            <li>
                                                <button type="button" onClick={handleLogout} className="text-xs flex items-center gap-1">
                                                    <LogOut className="w-3 h-3" />
                                                    Logout
                                                </button>
                                            </li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="px-4 sm:px-6 -mt-30">
                            <div className="rounded-xl bg-white/85 backdrop-blur border border-white/30 shadow-sm p-3 sm:p-4">
                                {dashboardError ? (
                                    <div className="alert alert-error mb-4">
                                        <span className="text-sm">{dashboardError}</span>
                                    </div>
                                ) : null}

                                {/* Stats Grid */}
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3"
                                >
                                    {stats.map((stat, idx) => (
                                        <motion.div
                                            key={idx}
                                            whileHover={{ translateY: -4 }}
                                            className="group rounded-2xl p-2 sm:p-3 shadow-sm border border-white/40 bg-white/75 backdrop-blur transition-all hover:shadow-md hover:border-white/60"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className={`shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-2xl grid place-items-center border border-white/60 ring-1 ring-white/30 ${stat.iconBg || "bg-indigo-600"}`}
                                                >
                                                    {stat.icon ? <stat.icon className="w-5 h-5 sm:w-6 sm:h-6 text-white" /> : null}
                                                </div>

                                                <div className="min-w-0">
                                                    <p className="text-xs sm:text-sm text-gray-600 font-medium leading-tight">{stat.label}</p>
                                                    <p className={`text-xl sm:text-2xl font-bold leading-tight ${stat.textColor || "text-indigo-600"}`}>{stat.value}</p>
                                                </div>
                                            </div>
                                        </motion.div>
                                    ))}
                                </motion.div>
                            </div>
                        </div>
                    </div>
                </div>
            </motion.header>

            {/* Main Content */}
            <main className="px-4 py-6 sm:px-6 max-w-7xl mx-auto">
                <div className="h-6" />
                {/* Charts Section */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6"
                >
                    {/* Progress Chart */}
                    <motion.div
                        whileHover={{ boxShadow: "0 10px 30px rgba(0,0,0,0.1)" }}
                        className="bg-white/85 backdrop-blur rounded-lg p-4 sm:p-6 shadow-sm border border-white/40"
                    >
                        <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Progress Mingguan</h3>
                        <div className="h-48 sm:h-64">
                            {dashboardLoading ? (
                                <div className="flex w-full flex-col gap-4">
                                    <div className="skeleton h-32 w-full"></div>
                                    <div className="skeleton h-4 w-full"></div>
                                    <div className="skeleton h-4 w-full"></div>
                                </div>
                            ) : (
                                <Line data={progressChartData} options={chartOptions} />
                            )}
                        </div>
                    </motion.div>

                    {/* Paspor Skill */}
                    <motion.div
                        whileHover={{ boxShadow: "0 10px 30px rgba(0,0,0,0.1)" }}
                        className="bg-white/85 backdrop-blur rounded-lg p-4 sm:p-6 shadow-sm border border-white/40"
                    >
                        <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Paspor Skill</h3>
                        <div className="h-48 sm:h-64 flex items-center justify-center">
                            {dashboardLoading ? (
                                <div className="flex w-full flex-col gap-4">
                                    <div className="skeleton h-32 w-full"></div>
                                    <div className="skeleton h-4 w-28"></div>
                                </div>
                            ) : (
                                <Doughnut data={subjectChartData} options={chartOptions} />
                            )}
                        </div>
                    </motion.div>
                </motion.div>

                {/* Beban Kerja */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="bg-white/85 backdrop-blur rounded-lg p-4 sm:p-6 shadow-sm border border-white/40 mb-6"
                >
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Beban Kerja Harian</h3>
                    <div className="h-48 sm:h-56">
                        {dashboardLoading ? (
                            <div className="flex w-full flex-col gap-4">
                                <div className="skeleton h-4 w-28"></div>
                                <div className="skeleton h-4 w-full"></div>
                                <div className="skeleton h-4 w-full"></div>
                            </div>
                        ) : (
                            <Bar data={workloadData} options={chartOptions} />
                        )}
                    </div>
                </motion.div>

                {/* Nilai Kinerja */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                    className="bg-white/85 backdrop-blur rounded-lg p-4 sm:p-6 shadow-sm border border-white/40 mb-6"
                >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-4">
                        <div>
                            <h3 className="text-base sm:text-lg font-bold text-gray-900">Nilai Kinerja</h3>
                            <p className="text-xs sm:text-sm text-gray-600">Diisi oleh admin (periode & unit).</p>
                        </div>
                        <div className="text-sm text-gray-700">
                            <span className="font-semibold">Skor:</span> {nilaiKinerja === null ? "-" : nilaiKinerja}
                        </div>
                    </div>

                    {dashboardLoading ? (
                        <div className="h-24 flex items-center justify-center">
                            <span className="loading loading-spinner loading-lg text-blue-500"></span>
                        </div>
                    ) : !kinerjaLatest ? (
                        <div className="text-sm text-gray-600">Belum ada data kinerja untuk akun ini.</div>
                    ) : (
                        <div className="space-y-4">
                            <div className="h-56 sm:h-64">
                                <Bar
                                    data={kinerjaChartData}
                                    options={{
                                        ...chartOptions,
                                        plugins: {
                                            ...chartOptions.plugins,
                                            legend: { display: false },
                                        },
                                        scales: {
                                            y: {
                                                beginAtZero: true,
                                                ticks: { precision: 0 },
                                            },
                                        },
                                    }}
                                />
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                                <div className="rounded-lg border border-gray-200 p-3">
                                    <p className="text-xs text-gray-500">Disiplin</p>
                                    <p className="text-lg font-bold text-gray-900">{typeof kinerjaLatest?.nilaiDisiplin === "number" ? kinerjaLatest.nilaiDisiplin : "-"}</p>
                                </div>
                                <div className="rounded-lg border border-gray-200 p-3">
                                    <p className="text-xs text-gray-500">APD</p>
                                    <p className="text-lg font-bold text-gray-900">{typeof kinerjaLatest?.nilaiApd === "number" ? kinerjaLatest.nilaiApd : "-"}</p>
                                </div>
                                <div className="rounded-lg border border-gray-200 p-3">
                                    <p className="text-xs text-gray-500">Kerjasama</p>
                                    <p className="text-lg font-bold text-gray-900">{typeof kinerjaLatest?.nilaiKerjasama === "number" ? kinerjaLatest.nilaiKerjasama : "-"}</p>
                                </div>
                                <div className="rounded-lg border border-gray-200 p-3">
                                    <p className="text-xs text-gray-500">Teknis</p>
                                    <p className="text-lg font-bold text-gray-900">{typeof kinerjaLatest?.nilaiTeknis === "number" ? kinerjaLatest.nilaiTeknis : "-"}</p>
                                </div>
                                <div className="rounded-lg border border-gray-200 p-3">
                                    <p className="text-xs text-gray-500">Hasil Kerja</p>
                                    <p className="text-lg font-bold text-gray-900">{typeof kinerjaLatest?.nilaiHasilKerja === "number" ? kinerjaLatest.nilaiHasilKerja : "-"}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="rounded-lg border border-gray-200 p-3">
                                    <p className="text-xs text-gray-500">Periode</p>
                                    <p className="text-sm font-semibold text-gray-900">{kinerjaLatest?.periode || "-"}</p>
                                </div>
                                <div className="rounded-lg border border-gray-200 p-3">
                                    <p className="text-xs text-gray-500">Unit</p>
                                    <p className="text-sm font-semibold text-gray-900">{kinerjaLatest?.unit || "-"}</p>
                                </div>
                                <div className="rounded-lg border border-gray-200 p-3">
                                    <p className="text-xs text-gray-500">Pengawas</p>
                                    <p className="text-sm font-semibold text-gray-900">{kinerjaLatest?.pengawas || "-"}</p>
                                </div>
                            </div>

                            <div className="rounded-lg border border-gray-200 p-3">
                                <p className="text-xs text-gray-500">Rekomendasi</p>
                                <p className="text-sm text-gray-900 whitespace-pre-wrap">{kinerjaLatest?.rekomendasi || "-"}</p>
                            </div>
                        </div>
                    )}
                </motion.div>

                {/* Tasks List - Mobile Optimized */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="bg-white/85 backdrop-blur rounded-lg shadow-sm border border-white/40 p-4 sm:p-6"
                >
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-base sm:text-lg font-bold text-gray-900">Tugas Terbaru</h2>
                        <span className="text-xs sm:text-sm text-gray-600 font-medium">{tasks.length} tugas</span>
                    </div>
                    <div className="space-y-3 sm:space-y-4">
                        {tasks.map((task, idx) => (
                            <motion.div
                                key={idx}
                                whileHover={{ backgroundColor: "#f9fafb" }}
                                className="p-3 sm:p-4 rounded-lg border border-gray-200 hover:border-blue-300 transition-all cursor-pointer"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3 mb-2 sm:mb-3">
                                    <div className="flex-1 min-w-0">
                                        <h3 className="text-sm sm:text-base font-semibold text-gray-900 line-clamp-2">
                                            {task.title}
                                        </h3>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {new Date(task.dueDate).toLocaleDateString("id-ID", {
                                                month: "short",
                                                day: "numeric",
                                            })}
                                        </p>
                                    </div>
                                    <div className="shrink-0">{getStatusBadge(task.status)}</div>
                                </div>
                                {/* Progress Bar */}
                                <div className="w-full bg-gray-200 rounded-full h-2">
                                    <motion.div
                                        className="bg-linear-to-r from-blue-500 to-purple-500 h-2 rounded-full"
                                        animate={{ width: `${task.progress}%` }}
                                        transition={{ duration: 0.5 }}
                                    />
                                </div>
                                <p className="text-xs text-gray-600 mt-2 font-medium">{task.progress}% Selesai</p>
                            </motion.div>
                        ))}
                    </div>
                </motion.div>
            </main>

            {/* Bottom Navigation - Mobile Only */}
            <StudentBottomNav />
        </div>
    )
}
