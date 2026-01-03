import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { motion } from "framer-motion"
import { Users, FileText, BarChart3, TrendingUp, CheckCircle } from "lucide-react"
import { Line, Bar, Doughnut, Pie } from "react-chartjs-2"
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, } from "chart.js"
import AdminSidebar from "@/components/admin/AdminSidebar"
import AdminTopbar from "@/components/admin/AdminTopbar"
import API_CONFIG from "@/config/api"
import axios from "axios"

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend)

const DASHBOARD_TTL_MS = 5 * 60 * 1000
const dashboardCache = new Map()

const getCacheScope = (user) => {
    try {
        const token = localStorage.getItem("token")
        if (token) return `t_${token.slice(0, 12)}`
    } catch {
        // ignore
    }
    return String(user?.id || user?.username || user?.namaLengkap || "").trim()
}

const readDashboardCache = (scope) => {
    const key = `adminDashboard:${String(scope || "").trim()}`
    const cached = dashboardCache.get(key)
    if (!cached?.ts) return null
    if (Date.now() - cached.ts > DASHBOARD_TTL_MS) return null
    return cached.data || null
}

const writeDashboardCache = (scope, data) => {
    const key = `adminDashboard:${String(scope || "").trim()}`
    dashboardCache.set(key, { ts: Date.now(), data })
}

export default function AdminDashboard() {
    const { user, logout } = useAuth()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)

    const initialScope = getCacheScope(user)
    const initialCached = readDashboardCache(initialScope)

    const [dashboardLoading, setDashboardLoading] = useState(!initialCached)
    const [dashboardError, setDashboardError] = useState("")
    const [siswa, setSiswa] = useState(initialCached?.siswaData || [])
    const [logbooks, setLogbooks] = useState(initialCached?.logbookData || [])
    const [jobsheets, setJobsheets] = useState(initialCached?.jobsheetData || [])
    const [jobsheetJawaban, setJobsheetJawaban] = useState(initialCached?.jobsheetJawabanData || [])
    const [qualityControls, setQualityControls] = useState(initialCached?.qcData || [])
    const [pasporSkills, setPasporSkills] = useState(initialCached?.pasporData || [])
    const [kehadiranKinerjas, setKehadiranKinerjas] = useState(initialCached?.kehadiranData || [])
    const [feedbacks, setFeedbacks] = useState(initialCached?.feedbackData || [])

    const handleLogout = (e) => {
        e?.preventDefault?.()
        try {
            logout()
            window.location.assign("/")
        } catch (error) {
            console.error("Error during logout:", error)
        }
    }

    const cacheScope = useMemo(() => {
        return getCacheScope(user)
    }, [user])

    useEffect(() => {
        const fetchDashboard = async () => {
            try {
                const token = localStorage.getItem("token")
                const headers = token ? { Authorization: `Bearer ${token}` } : {}

                const cached = readDashboardCache(cacheScope)
                if (cached) {
                    setSiswa(cached.siswaData)
                    setLogbooks(cached.logbookData)
                    setJobsheets(cached.jobsheetData)
                    setJobsheetJawaban(cached.jobsheetJawabanData)
                    setQualityControls(cached.qcData)
                    setPasporSkills(cached.pasporData)
                    setKehadiranKinerjas(cached.kehadiranData)
                    setFeedbacks(cached.feedbackData)
                    setDashboardLoading(false)
                    return
                }

                setDashboardLoading(true)
                setDashboardError("")

                const safeGet = async (url) => {
                    try {
                        const res = await axios.get(url, { headers })
                        return Array.isArray(res?.data?.data) ? res.data.data : []
                    } catch (e) {
                        console.warn("Dashboard fetch failed:", url, e?.response?.status, e?.response?.data?.message || e?.message)
                        return []
                    }
                }

                const [
                    siswaData,
                    logbookData,
                    jobsheetData,
                    jobsheetJawabanData,
                    qcData,
                    pasporData,
                    kehadiranData,
                    feedbackData,
                ] = await Promise.all([
                    safeGet(`${API_CONFIG.BASE_URL}/users/siswa`),
                    safeGet(`${API_CONFIG.BASE_URL}/logbook/all`),
                    safeGet(`${API_CONFIG.BASE_URL}/jobsheet`),
                    safeGet(`${API_CONFIG.BASE_URL}/jobsheet/jawaban`),
                    safeGet(`${API_CONFIG.BASE_URL}/qualitycontrol`),
                    safeGet(`${API_CONFIG.BASE_URL}/pasporskill`),
                    safeGet(`${API_CONFIG.BASE_URL}/kehadirankinerja`),
                    safeGet(`${API_CONFIG.BASE_URL}/feedback`),
                ])

                setSiswa(siswaData)
                setLogbooks(logbookData)
                setJobsheets(jobsheetData)
                setJobsheetJawaban(jobsheetJawabanData)
                setQualityControls(qcData)
                setPasporSkills(pasporData)
                setKehadiranKinerjas(kehadiranData)
                setFeedbacks(feedbackData)

                if (token) {
                    writeDashboardCache(cacheScope, {
                        siswaData,
                        logbookData,
                        jobsheetData,
                        jobsheetJawabanData,
                        qcData,
                        pasporData,
                        kehadiranData,
                        feedbackData,
                    })
                }
            } catch (error) {
                console.error("Error fetching admin dashboard:", error)
                setDashboardError(error?.response?.data?.message || error?.message || "Gagal memuat data dashboard")
            } finally {
                setDashboardLoading(false)
            }
        }

        fetchDashboard()
    }, [cacheScope])

    const stats = useMemo(() => {
        const totalSiswa = siswa.length
        const totalJobsheet = jobsheets.length
        const totalQc = qualityControls.length

        return [
            { label: "Total Siswa", value: String(totalSiswa), icon: Users, color: "bg-blue-500", trend: "" },
            { label: "Total Jobsheet", value: String(totalJobsheet), icon: FileText, color: "bg-green-500", trend: "" },
            { label: "Quality Control", value: String(totalQc), icon: BarChart3, color: "bg-purple-500", trend: "" },
        ]
    }, [siswa.length, jobsheets.length, qualityControls.length])

    const siswaAktifHariIni = useMemo(() => {
        const start = new Date()
        start.setHours(0, 0, 0, 0)
        const end = new Date()
        end.setHours(23, 59, 59, 999)

        const ids = new Set()

        const addIfInRange = (dateValue, id) => {
            const d = dateValue ? new Date(dateValue) : null
            if (!d || Number.isNaN(d.getTime())) return
            if (d < start || d > end) return
            if (id) ids.add(id)
        }

        // Logbook
        for (const lb of logbooks) addIfInRange(lb?.tanggal, lb?.userId ?? lb?.user?.id)

        // Paspor Skill
        for (const ps of pasporSkills) addIfInRange(ps?.tanggal, ps?.userId ?? ps?.user?.id)

        // Jobsheet Jawaban (kalau tabel jawaban ada)
        for (const jw of jobsheetJawaban) addIfInRange(jw?.tanggal, jw?.userId)

        return ids.size
    }, [logbooks, pasporSkills, jobsheetJawaban])

    const studentProgressChart = useMemo(() => {
        return {
            labels: ["Hari ini"],
            datasets: [
                {
                    label: "Siswa aktif hari ini",
                    data: [siswaAktifHariIni],
                    borderColor: "#3b82f6",
                    backgroundColor: "rgba(59, 130, 246, 0.1)",
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: "#3b82f6",
                    pointBorderColor: "#fff",
                    pointBorderWidth: 2,
                    pointRadius: 6,
                },
            ],
        }
    }, [siswaAktifHariIni])

    const jobsheetStatusChart = useMemo(() => {
        const normalize = (status) => {
            const s = String(status || "").toLowerCase()
            if (s.includes("selesai") || s.includes("done") || s.includes("finish")) return "Selesai"
            if (s.includes("progress") || s.includes("proses") || s.includes("jalan")) return "Dalam Progress"
            return "Pending"
        }

        const counts = { Selesai: 0, "Dalam Progress": 0, Pending: 0 }
        for (const j of jobsheets) {
            counts[normalize(j?.status)] += 1
        }

        return {
            labels: ["Selesai", "Dalam Progress", "Pending"],
            datasets: [
                {
                    label: "Jobsheet Status",
                    data: [counts.Selesai, counts["Dalam Progress"], counts.Pending],
                    backgroundColor: ["#10b981", "#f59e0b", "#ef4444"],
                    borderColor: ["#059669", "#d97706", "#dc2626"],
                    borderWidth: 2,
                },
            ],
        }
    }, [jobsheets])

    const submissionTrendChart = useMemo(() => {
        // Tren aktivitas 7 hari terakhir dari semua modul admin
        const now = new Date()
        const days = Array.from({ length: 7 }, (_, idx) => {
            const d = new Date(now)
            d.setDate(d.getDate() - (6 - idx))
            d.setHours(0, 0, 0, 0)
            return d
        })

        const labels = days.map((d) => d.toLocaleDateString("en-US", { weekday: "short" }))

        const inDay = (dateValue, dayStart) => {
            const dt = dateValue ? new Date(dateValue) : null
            if (!dt || Number.isNaN(dt.getTime())) return false
            const end = new Date(dayStart)
            end.setHours(23, 59, 59, 999)
            return dt >= dayStart && dt <= end
        }

        const countBy = (arr, getDate) => {
            return days.map((d) => arr.filter((x) => inDay(getDate(x), d)).length)
        }

        const logbookCounts = countBy(logbooks, (lb) => lb?.tanggal)
        const pasporCounts = countBy(pasporSkills, (ps) => ps?.tanggal)
        const jobsheetJawabanCounts = countBy(jobsheetJawaban, (jw) => jw?.tanggal)
        const qcCounts = countBy(qualityControls, (qc) => qc?.tanggal)

        const feedbackCounts = countBy(feedbacks, (fb) => fb?.createdAt || fb?.tanggal)

        const kehadiranItems = kehadiranKinerjas.flatMap((k) => (Array.isArray(k?.kehadiranItems) ? k.kehadiranItems : []))
        const kehadiranCounts = countBy(kehadiranItems, (it) => it?.tanggal)

        return {
            labels,
            datasets: [
                {
                    label: "Logbook",
                    data: logbookCounts,
                    backgroundColor: "#3b82f6",
                    borderColor: "#1e40af",
                    borderRadius: 8,
                    borderWidth: 0,
                },
                {
                    label: "Paspor Skill",
                    data: pasporCounts,
                    backgroundColor: "#10b981",
                    borderColor: "#059669",
                    borderRadius: 8,
                    borderWidth: 0,
                },
                {
                    label: "Jobsheet Siswa",
                    data: jobsheetJawabanCounts,
                    backgroundColor: "#f59e0b",
                    borderColor: "#d97706",
                    borderRadius: 8,
                    borderWidth: 0,
                },
                {
                    label: "Kehadiran Item",
                    data: kehadiranCounts,
                    backgroundColor: "#8b5cf6",
                    borderColor: "#7c3aed",
                    borderRadius: 8,
                    borderWidth: 0,
                },
                {
                    label: "Feedback",
                    data: feedbackCounts,
                    backgroundColor: "#ef4444",
                    borderColor: "#dc2626",
                    borderRadius: 8,
                    borderWidth: 0,
                },
                {
                    label: "Quality Control",
                    data: qcCounts,
                    backgroundColor: "#06b6d4",
                    borderColor: "#0891b2",
                    borderRadius: 8,
                    borderWidth: 0,
                },
            ],
        }
    }, [logbooks, pasporSkills, jobsheetJawaban, qualityControls, kehadiranKinerjas, feedbacks])

    const kehadiranStatusChart = useMemo(() => {
        const items = kehadiranKinerjas.flatMap((k) => (Array.isArray(k?.kehadiranItems) ? k.kehadiranItems : []))
        const now = new Date()
        const start = new Date(now)
        start.setDate(start.getDate() - 6)
        start.setHours(0, 0, 0, 0)
        const end = new Date(now)
        end.setHours(23, 59, 59, 999)

        const counts = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0 }
        for (const it of items) {
            const d = it?.tanggal ? new Date(it.tanggal) : null
            if (!d || Number.isNaN(d.getTime())) continue
            if (d < start || d > end) continue
            if (it?.hadir) counts.Hadir += 1
            else if (it?.izin) counts.Izin += 1
            else if (it?.sakit) counts.Sakit += 1
            else if (it?.alpa) counts.Alpa += 1
        }

        return {
            labels: ["Hadir", "Izin", "Sakit", "Alpa"],
            datasets: [
                {
                    label: "Kehadiran (7 hari)",
                    data: [counts.Hadir, counts.Izin, counts.Sakit, counts.Alpa],
                    backgroundColor: ["#10b981", "#f59e0b", "#3b82f6", "#ef4444"],
                    borderColor: ["#059669", "#d97706", "#1e40af", "#dc2626"],
                    borderWidth: 2,
                },
            ],
        }
    }, [kehadiranKinerjas])

    const feedbackStatusChart = useMemo(() => {
        const counts = { Baru: 0, Ditanggapi: 0 }
        for (const f of feedbacks) {
            const s = String(f?.status || "baru").toLowerCase()
            if (s === "ditanggapi") counts.Ditanggapi += 1
            else counts.Baru += 1
        }

        return {
            labels: ["Baru", "Ditanggapi"],
            datasets: [
                {
                    label: "Feedback",
                    data: [counts.Baru, counts.Ditanggapi],
                    backgroundColor: ["#f59e0b", "#10b981"],
                    borderColor: ["#d97706", "#059669"],
                    borderWidth: 2,
                },
            ],
        }
    }, [feedbacks])

    // QC sudah direpresentasikan di tren aktivitas (jumlah QC per hari)

    const recentActivity = useMemo(() => {
        const timeAgo = (dateValue) => {
            const d = dateValue ? new Date(dateValue) : null
            if (!d || Number.isNaN(d.getTime())) return ""
            const diffMs = Date.now() - d.getTime()
            const diffMin = Math.floor(diffMs / 60000)
            if (diffMin < 60) return `${diffMin} menit lalu`
            const diffH = Math.floor(diffMin / 60)
            if (diffH < 24) return `${diffH} jam lalu`
            const diffD = Math.floor(diffH / 24)
            return `${diffD} hari lalu`
        }

        const latestLogbooks = [...logbooks]
            .sort((a, b) => new Date(b?.tanggal || 0) - new Date(a?.tanggal || 0))
            .slice(0, 3)
            .map((lb, idx) => ({
                id: `lb-${idx}-${lb?.id || ""}`,
                user: lb?.user?.namaLengkap || "Siswa",
                action: "submit logbook",
                time: timeAgo(lb?.tanggal),
            }))

        const latestQc = [...qualityControls]
            .sort((a, b) => new Date(b?.tanggal || 0) - new Date(a?.tanggal || 0))
            .slice(0, 2)
            .map((qc, idx) => ({
                id: `qc-${idx}-${qc?.id || ""}`,
                user: qc?.pemeriksa || "Pemeriksa",
                action: `buat quality control (${qc?.nomorQc || ""})`,
                time: timeAgo(qc?.tanggal),
            }))

        const latestPaspor = [...pasporSkills]
            .sort((a, b) => new Date(b?.tanggal || 0) - new Date(a?.tanggal || 0))
            .slice(0, 2)
            .map((ps, idx) => ({
                id: `ps-${idx}-${ps?.id || ""}`,
                user: ps?.user?.namaLengkap || "Siswa",
                action: `tambah paspor skill (${ps?.tipe || ""})`,
                time: timeAgo(ps?.tanggal),
            }))

        const latestFeedback = [...feedbacks]
            .sort((a, b) => new Date(b?.createdAt || b?.tanggal || 0) - new Date(a?.createdAt || a?.tanggal || 0))
            .slice(0, 2)
            .map((fb, idx) => ({
                id: `fb-${idx}-${fb?.id || ""}`,
                user: fb?.nama || "Pelanggan",
                action: `submit feedback (${fb?.status || "baru"})`,
                time: timeAgo(fb?.createdAt || fb?.tanggal),
            }))

        return [...latestLogbooks, ...latestQc, ...latestPaspor, ...latestFeedback].slice(0, 6)
    }, [logbooks, qualityControls, pasporSkills, feedbacks])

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
        <div className="drawer lg:drawer-open h-screen overflow-hidden bg-linear-to-br from-gray-50 to-blue-50 no-scrollbar">
            <input
                id="my-drawer-2"
                type="checkbox"
                className="drawer-toggle"
                checked={isDrawerOpen}
                onChange={(e) => setIsDrawerOpen(e.target.checked)}
            />

            <div className="drawer-content flex flex-col h-screen overflow-hidden no-scrollbar">
                {/* Topbar */}
                <AdminTopbar
                    user={user}
                    title="Admin Dashboard"
                    subtitle={`Selamat datang, ${user?.namaLengkap || ""}`}
                    onLogout={handleLogout}
                >
                    <li>
                        <a href="#profile" className="hover:bg-blue-50 text-gray-700">Profil</a>
                    </li>
                </AdminTopbar>

                {/* Main Content */}
                <main className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 max-w-7xl mx-auto w-full">
                    {/* Stats Cards */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8"
                    >
                        {stats.map((stat, idx) => {
                            const Icon = stat.icon
                            return (
                                <motion.div
                                    key={idx}
                                    whileHover={{ translateY: -5 }}
                                    className="card bg-white shadow-md border border-gray-100 hover:shadow-xl transition-all"
                                >
                                    <div className="card-body">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <p className="text-gray-600 text-sm font-medium">{stat.label}</p>
                                                <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">
                                                    {stat.value}
                                                </h3>
                                                {stat.trend ? (
                                                    <div className="flex items-center gap-1 mt-2">
                                                        <TrendingUp className="w-4 h-4 text-green-500" />
                                                        <p className="text-xs sm:text-sm text-green-600 font-semibold">{stat.trend}</p>
                                                    </div>
                                                ) : null}
                                            </div>
                                            <div className={`${stat.color} p-4 rounded-full shadow-lg`}>
                                                <Icon className="w-8 h-8 text-white" />
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            )
                        })}
                    </motion.div>

                    {/* Charts Section */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8"
                    >
                        <motion.div
                            whileHover={{ boxShadow: "0 10px 30px rgba(0,0,0,0.1)" }}
                            className="card bg-white shadow-md border border-gray-100 p-4 sm:p-6"
                        >
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Siswa Aktif Hari Ini</h2>
                            <div className="h-48 sm:h-64">
                                {dashboardLoading ? (
                                    <div className="flex w-full flex-col gap-4">
                                        <div className="skeleton h-32 w-full"></div>
                                        <div className="skeleton h-4 w-28"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                    </div>
                                ) : (
                                    <Line data={studentProgressChart} options={chartOptions} />
                                )}
                            </div>
                        </motion.div>

                        <motion.div
                            whileHover={{ boxShadow: "0 10px 30px rgba(0,0,0,0.1)" }}
                            className="card bg-white shadow-md border border-gray-100 p-4 sm:p-6"
                        >
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Status Jobsheet</h2>
                            <div className="h-48 sm:h-64 flex items-center justify-center">
                                {dashboardLoading ? (
                                    <div className="flex w-full flex-col gap-4">
                                        <div className="skeleton h-32 w-full"></div>
                                        <div className="skeleton h-4 w-28"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                    </div>
                                ) : (
                                    <Doughnut data={jobsheetStatusChart} options={chartOptions} />
                                )}
                            </div>
                        </motion.div>

                        <motion.div
                            whileHover={{ boxShadow: "0 10px 30px rgba(0,0,0,0.1)" }}
                            className="card bg-white shadow-md border border-gray-100 p-4 sm:p-6"
                        >
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Pengumpulan selama (7 hari)</h2>
                            <div className="h-48 sm:h-64">
                                {dashboardLoading ? (
                                    <div className="flex w-full flex-col gap-4">
                                        <div className="skeleton h-32 w-full"></div>
                                        <div className="skeleton h-4 w-28"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                    </div>
                                ) : (
                                    <Bar data={submissionTrendChart} options={chartOptions} />
                                )}
                            </div>
                        </motion.div>

                        <motion.div
                            whileHover={{ boxShadow: "0 10px 30px rgba(0,0,0,0.1)" }}
                            className="card bg-white shadow-md border border-gray-100 p-4 sm:p-6"
                        >
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Kehadiran (7 hari)</h2>
                            <div className="h-48 sm:h-64 flex items-center justify-center">
                                {dashboardLoading ? (
                                    <div className="flex w-full flex-col gap-4">
                                        <div className="skeleton h-32 w-full"></div>
                                        <div className="skeleton h-4 w-28"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                    </div>
                                ) : (
                                    <Pie data={kehadiranStatusChart} options={chartOptions} />
                                )}
                            </div>
                        </motion.div>

                        <motion.div
                            whileHover={{ boxShadow: "0 10px 30px rgba(0,0,0,0.1)" }}
                            className="card bg-white shadow-md border border-gray-100 p-4 sm:p-6"
                        >
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Feedback Status</h2>
                            <div className="h-48 sm:h-64 flex items-center justify-center">
                                {dashboardLoading ? (
                                    <div className="flex w-full flex-col gap-4">
                                        <div className="skeleton h-32 w-full"></div>
                                        <div className="skeleton h-4 w-28"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                    </div>
                                ) : (
                                    <Doughnut data={feedbackStatusChart} options={chartOptions} />
                                )}
                            </div>
                        </motion.div>
                    </motion.div>

                    {/* Recent Activity */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="card bg-white shadow-md border border-gray-100"
                    >
                        <div className="card-body">
                            <h2 className="card-title text-gray-900 text-lg">Aktivitas Terbaru</h2>
                            <div className="divider my-2"></div>
                            {dashboardError ? (
                                <p className="text-sm text-red-600">{dashboardError}</p>
                            ) : (
                                <div className="space-y-3">
                                    {recentActivity.map((item) => (
                                        <motion.div
                                            key={item.id}
                                            whileHover={{ backgroundColor: "#f0f9ff" }}
                                            className="flex items-center gap-4 p-3 sm:p-4 hover:bg-blue-50 rounded-lg transition border border-transparent hover:border-blue-200"
                                        >
                                            <div className="avatar placeholder">
                                                <div className="bg-linear-to-br from-blue-500 to-indigo-600 text-white rounded-full w-10 sm:w-12 font-bold text-sm">
                                                    <span>{item.user.charAt(0)}</span>
                                                </div>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-semibold text-gray-900 text-sm">{item.user}</p>
                                                <p className="text-xs sm:text-sm text-gray-600 truncate">{item.action}</p>
                                                <p className="text-xs text-gray-500 mt-1">{item.time}</p>
                                            </div>
                                            <div className="badge badge-sm badge-success text-white shrink-0">
                                                <CheckCircle className="w-3 h-3" />
                                            </div>
                                        </motion.div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </motion.div>
                </main>
            </div>

            {/* Sidebar */}
            <AdminSidebar isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
        </div>
    )
}
