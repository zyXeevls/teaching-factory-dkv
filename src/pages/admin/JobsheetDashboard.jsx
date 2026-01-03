import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { motion } from "framer-motion"
import { FileText, TrendingUp, AlertCircle, Plus, Pencil, Trash2, Download, Eye } from "lucide-react"
import { Bar, Doughnut } from "react-chartjs-2"
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend, } from "chart.js"
import AdminSidebar from "@/components/admin/AdminSidebar"
import AdminTopbar from "@/components/admin/AdminTopbar"
import { jobsheetService } from "@/services/jobsheetService"
import { jobsheetJawabanService } from "@/services/jobsheetJawabanService"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend)

export default function JobsheetDashboard() {
    const { user, logout } = useAuth()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [jobsheets, setJobsheets] = useState([])

    const [jawabanLoading, setJawabanLoading] = useState(true)
    const [jawabanError, setJawabanError] = useState("")
    const [jawabanList, setJawabanList] = useState([])

    const [jawabanDetailOpen, setJawabanDetailOpen] = useState(false)
    const [jawabanDetailLoading, setJawabanDetailLoading] = useState(false)
    const [jawabanDetailError, setJawabanDetailError] = useState("")
    const [jawabanDetailData, setJawabanDetailData] = useState(null) // { jawaban, jobsheet }

    const [isFormOpen, setIsFormOpen] = useState(false)
    const [formMode, setFormMode] = useState("create") // create | edit
    const [activeId, setActiveId] = useState(null)
    const [saving, setSaving] = useState(false)
    const [formError, setFormError] = useState("")
    const [fieldErrors, setFieldErrors] = useState([])
    const [form, setForm] = useState({
        jurusan: "",
        kompetensiDasar: "",
        judul: "",
        tujuan: "",
        periode: "",
        unit: "",
        instruksi: "",
        apd: "",
        potensiBahaya: "",
        mitigasi: "",
        bukti: "",
        tanggal: "",
        refleksiDipelajari: "",
        refleksiKendala: "",
        refleksiSaran: "",
        verifikasi: "",
        level: "",
        status: "",
        alatBahan: [{ nama: "", jumlah: "", keterangan: "" }],
        nilaiRubrik: [{ kriteria: "", standar: "", bobot: "", skala: "", catatan: "" }],
    })

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    const fetchJobsheets = async ({ force = false } = {}) => {
        try {
            setLoading(true)
            setError("")
            const data = await jobsheetService.list({ force, ttlMs: 2 * 60 * 1000 })
            setJobsheets(data)
        } catch (e) {
            console.error("Error fetching jobsheets:", e)
            setJobsheets([])
            setError(e?.response?.data?.message || e?.message || "Gagal memuat data jobsheet")
        } finally {
            setLoading(false)
        }
    }

    const fetchJawabanList = async () => {
        try {
            setJawabanLoading(true)
            setJawabanError("")
            const data = await jobsheetJawabanService.list()
            setJawabanList(data)
        } catch (e) {
            console.error("Error fetching jawaban jobsheet:", e)
            setJawabanList([])
            setJawabanError(e?.response?.data?.message || e?.message || "Gagal memuat jobsheet siswa")
        } finally {
            setJawabanLoading(false)
        }
    }

    useEffect(() => {
        fetchJobsheets()
        fetchJawabanList()

    }, [])

    const jawabanStats = useMemo(() => {
        const total = jawabanList.length
        const avgScoreArr = jawabanList
            .map((j) => (typeof j?.totalSkorAkhir === "number" ? j.totalSkorAkhir : null))
            .filter((n) => n !== null)
        const avgScore = avgScoreArr.length ? (avgScoreArr.reduce((a, b) => a + b, 0) / avgScoreArr.length).toFixed(2) : "0.00"
        const uniqueSiswa = new Set(jawabanList.map((j) => j?.userId).filter(Boolean)).size
        return { total, avgScore, uniqueSiswa }
    }, [jawabanList])

    const openJawabanDetail = async (id) => {
        try {
            setJawabanDetailOpen(true)
            setJawabanDetailLoading(true)
            setJawabanDetailError("")
            setJawabanDetailData(null)
            const data = await jobsheetJawabanService.detail(id)
            setJawabanDetailData(data)
        } catch (e) {
            console.error("Error fetching detail jawaban jobsheet:", e)
            setJawabanDetailError(e?.response?.data?.message || e?.message || "Gagal memuat detail")
        } finally {
            setJawabanDetailLoading(false)
        }
    }

    const exportJawabanExcel = () => {
        // No-deps Excel export via HTML-based .xls (can be opened by Excel)
        const escape = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        const rows = jawabanList
            .map((r) => {
                const tanggal = r.tanggal ? new Date(r.tanggal).toLocaleDateString("id-ID") : ""
                const skor = typeof r.totalSkorAkhir === "number" ? r.totalSkorAkhir.toFixed(2) : (r.totalSkorAkhir ?? "")
                return `
                    <tr>
                        <td>${escape(r.id)}</td>
                        <td>${escape(r.namaLengkap || "")}</td>
                        <td>${escape(r.username || "")}</td>
                        <td>${escape(r.kelas || "")}</td>
                        <td>${escape(r.judul || "")}</td>
                        <td>${escape(r.jurusan || "")}</td>
                        <td>${escape(r.periode || "")}</td>
                        <td>${escape(r.unit || "")}</td>
                        <td>${escape(tanggal)}</td>
                        <td>${escape(r.level ?? "")}</td>
                        <td>${escape(r.status ?? "")}</td>
                        <td>${escape(skor)}</td>
                    </tr>`
            })
            .join("")

        const html = `
            <html>
                <head>
                    <meta charset="utf-8" />
                </head>
                <body>
                    <table border="1">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Siswa</th>
                                <th>Username</th>
                                <th>Kelas</th>
                                <th>Judul Jobsheet</th>
                                <th>Jurusan</th>
                                <th>Periode</th>
                                <th>Unit</th>
                                <th>Tanggal</th>
                                <th>Level</th>
                                <th>Status</th>
                                <th>Total Skor Akhir</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                        </tbody>
                    </table>
                </body>
            </html>`

        const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8" })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `jobsheet_siswa_${new Date().toISOString().slice(0, 10)}.xls`
        document.body.appendChild(a)
        a.click()
        a.remove()
        URL.revokeObjectURL(url)
    }

    const printJawabanDetailPdf = (data) => {
        const jawaban = data?.jawaban
        const jobsheet = data?.jobsheet

        const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" })
        doc.setFontSize(14)
        doc.text("Detail Jobsheet Siswa", 40, 40)

        doc.setFontSize(10)
        doc.text(`Export: ${new Date().toLocaleString("id-ID")}`, 40, 58)

        const meta = [
            ["Siswa", `${jawaban?.namaLengkap || "-"} (${jawaban?.username || "-"})`],
            ["Kelas", jawaban?.kelas || "-"],
            ["Judul Jobsheet", jawaban?.judul || jobsheet?.judul || "-"],
            ["Jurusan", jawaban?.jurusan || jobsheet?.jurusan || "-"],
            ["Periode", jawaban?.periode || jobsheet?.periode || "-"],
            ["Unit", jawaban?.unit || jobsheet?.unit || "-"],
            [
                "Tanggal Jobsheet",
                (jawaban?.tanggal || jobsheet?.tanggal)
                    ? new Date(jawaban?.tanggal || jobsheet?.tanggal).toLocaleDateString("id-ID")
                    : "-",
            ],
            [
                "Total Skor Akhir",
                typeof jawaban?.totalSkorAkhir === "number"
                    ? jawaban.totalSkorAkhir.toFixed(2)
                    : jawaban?.totalSkorAkhir ?? "-",
            ],
        ]

        autoTable(doc, {
            startY: 75,
            head: [["Field", "Value"]],
            body: meta,
            styles: { fontSize: 9 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
        })

        let y = (doc.lastAutoTable?.finalY || 75) + 16
        doc.setFontSize(11)
        doc.text("Refleksi", 40, y)
        y += 10

        const refleksiRows = [
            ["Dipelajari", jawaban?.refleksiDipelajari || "-"],
            ["Kendala", jawaban?.refleksiKendala || "-"],
            ["Saran", jawaban?.refleksiSaran || "-"],
        ]

        autoTable(doc, {
            startY: y,
            head: [["Bagian", "Isi"]],
            body: refleksiRows,
            styles: { fontSize: 9, cellWidth: "wrap" },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
            columnStyles: {
                0: { cellWidth: 120 },
                1: { cellWidth: 380 },
            },
        })

        y = (doc.lastAutoTable?.finalY || y) + 16

        const alatBahan = Array.isArray(jobsheet?.alatBahan) ? jobsheet.alatBahan : []
        if (alatBahan.length) {
            doc.setFontSize(11)
            doc.text("Alat & Bahan (Template)", 40, y)
            y += 10
            autoTable(doc, {
                startY: y,
                head: [["Nama", "Jumlah", "Keterangan"]],
                body: alatBahan.map((ab) => [ab?.nama || "-", ab?.jumlah || "-", ab?.keterangan || "-"]),
                styles: { fontSize: 9 },
                headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
            })
            y = (doc.lastAutoTable?.finalY || y) + 16
        }

        const rubrik = Array.isArray(jobsheet?.nilaiRubrik) ? jobsheet.nilaiRubrik : []
        if (rubrik.length) {
            doc.setFontSize(11)
            doc.text("Rubrik Penilaian (Template)", 40, y)
            y += 10
            autoTable(doc, {
                startY: y,
                head: [["Kriteria", "Standar", "Bobot", "Skala", "Skor Akhir"]],
                body: rubrik.map((r) => [
                    r?.kriteria || "-",
                    r?.standar || "-",
                    r?.bobot ?? "-",
                    r?.skala ?? "-",
                    typeof r?.skorAkhir === "number" ? r.skorAkhir.toFixed(2) : r?.skorAkhir ?? "-",
                ]),
                styles: { fontSize: 8 },
                headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
            })
        }

        doc.save(`jobsheet_siswa_${jawaban?.username || jawaban?.userId || "detail"}_${new Date().toISOString().slice(0, 10)}.pdf`)
    }

    const handlePrintJawabanFromList = async (id) => {
        try {
            setJawabanError("")
            setJawabanDetailLoading(true)
            const data = await jobsheetJawabanService.detail(id)
            if (!data) throw new Error("Detail tidak ditemukan")
            printJawabanDetailPdf(data)
        } catch (e) {
            setJawabanError(e?.response?.data?.message || e?.message || "Gagal cetak PDF")
        } finally {
            setJawabanDetailLoading(false)
        }
    }

    const resetForm = () => {
        setFormError("")
        setFieldErrors([])
        setForm({
            jurusan: "",
            kompetensiDasar: "",
            judul: "",
            tujuan: "",
            periode: "",
            unit: "",
            instruksi: "",
            apd: "",
            potensiBahaya: "",
            mitigasi: "",
            bukti: "",
            tanggal: "",
            refleksiDipelajari: "",
            refleksiKendala: "",
            refleksiSaran: "",
            verifikasi: "",
            level: "",
            status: "",
            alatBahan: [{ nama: "", jumlah: "", keterangan: "" }],
            nilaiRubrik: [{ kriteria: "", standar: "", bobot: "", skala: "", catatan: "" }],
        })
    }

    const openCreate = () => {
        setFormMode("create")
        setActiveId(null)
        resetForm()
        setIsFormOpen(true)
    }

    const openEdit = (jobsheet) => {
        setFormMode("edit")
        setActiveId(jobsheet?.id)
        setFormError("")
        setFieldErrors([])

        const toDateInput = (value) => {
            if (!value) return ""
            const d = new Date(value)
            if (Number.isNaN(d.getTime())) return ""
            const yyyy = d.getFullYear()
            const mm = String(d.getMonth() + 1).padStart(2, "0")
            const dd = String(d.getDate()).padStart(2, "0")
            return `${yyyy}-${mm}-${dd}`
        }

        setForm({
            jurusan: jobsheet?.jurusan || "",
            kompetensiDasar: jobsheet?.kompetensiDasar || "",
            judul: jobsheet?.judul || "",
            tujuan: jobsheet?.tujuan || "",
            periode: jobsheet?.periode || "",
            unit: jobsheet?.unit || "",
            instruksi: jobsheet?.instruksi || "",
            apd: jobsheet?.apd || "",
            potensiBahaya: jobsheet?.potensiBahaya || "",
            mitigasi: jobsheet?.mitigasi || "",
            bukti: jobsheet?.bukti || "",
            tanggal: toDateInput(jobsheet?.tanggal),
            refleksiDipelajari: jobsheet?.refleksiDipelajari || "",
            refleksiKendala: jobsheet?.refleksiKendala || "",
            refleksiSaran: jobsheet?.refleksiSaran || "",
            verifikasi: jobsheet?.verifikasi || "",
            level: jobsheet?.level ?? "",
            status: jobsheet?.status || "",
            alatBahan:
                Array.isArray(jobsheet?.alatBahan) && jobsheet.alatBahan.length
                    ? jobsheet.alatBahan.map((ab) => ({
                        nama: ab?.nama || "",
                        jumlah: ab?.jumlah || "",
                        keterangan: ab?.keterangan || "",
                    }))
                    : [{ nama: "", jumlah: "", keterangan: "" }],
            nilaiRubrik:
                Array.isArray(jobsheet?.nilaiRubrik) && jobsheet.nilaiRubrik.length
                    ? jobsheet.nilaiRubrik.map((r) => ({
                        kriteria: r?.kriteria || "",
                        standar: r?.standar || "",
                        bobot: r?.bobot ?? "",
                        skala: r?.skala ?? "",
                        catatan: r?.catatan || "",
                    }))
                    : [{ kriteria: "", standar: "", bobot: "", skala: "", catatan: "" }],
        })

        setIsFormOpen(true)
    }

    const buildPayload = () => {
        return {
            jurusan: String(form.jurusan || "").trim(),
            kompetensiDasar: String(form.kompetensiDasar || "").trim(),
            judul: String(form.judul || "").trim(),
            tujuan: String(form.tujuan || "").trim(),
            periode: String(form.periode || "").trim(),
            unit: String(form.unit || "").trim(),
            alatBahan: (form.alatBahan || []).map((ab) => ({
                nama: String(ab?.nama || "").trim(),
                jumlah: ab?.jumlah,
                keterangan: String(ab?.keterangan || "").trim() || undefined,
            })),
            instruksi: String(form.instruksi || "").trim(),
            apd: String(form.apd || "").trim(),
            potensiBahaya: String(form.potensiBahaya || "").trim(),
            mitigasi: String(form.mitigasi || "").trim(),
            nilaiRubrik: (form.nilaiRubrik || []).map((r) => ({
                kriteria: String(r?.kriteria || "").trim(),
                standar: String(r?.standar || "").trim(),
                bobot: r?.bobot,
                skala: r?.skala,
                catatan: String(r?.catatan || "").trim() || undefined,
            })),
            bukti: String(form.bukti || "").trim() || undefined,
            tanggal: form.tanggal,
            refleksiDipelajari: String(form.refleksiDipelajari || "").trim() || undefined,
            refleksiKendala: String(form.refleksiKendala || "").trim() || undefined,
            refleksiSaran: String(form.refleksiSaran || "").trim() || undefined,
            verifikasi: String(form.verifikasi || "").trim() || undefined,
            level: form.level === "" ? undefined : Number(form.level),
            status: String(form.status || "").trim() || undefined,
        }
    }

    const submitForm = async (e) => {
        e.preventDefault()
        try {
            setSaving(true)
            setFormError("")
            setFieldErrors([])

            const payload = buildPayload()

            if (formMode === "create") {
                await jobsheetService.create(payload)
            } else {
                await jobsheetService.update(activeId, payload)
            }

            setIsFormOpen(false)
            await fetchJobsheets()
        } catch (err) {
            const message = err?.response?.data?.message || err?.message || "Gagal menyimpan jobsheet"
            setFormError(message)
            setFieldErrors(Array.isArray(err?.response?.data?.errors) ? err.response.data.errors : [])
        } finally {
            setSaving(false)
        }
    }

    const deleteJobsheet = async (jobsheet) => {
        const ok = window.confirm(`Hapus jobsheet: ${jobsheet?.judul || "(tanpa judul)"}?`)
        if (!ok) return
        try {
            setError("")
            await jobsheetService.remove(jobsheet?.id)
            await fetchJobsheets()
        } catch (err) {
            setError(err?.response?.data?.message || err?.message || "Gagal menghapus jobsheet")
        }
    }

    const exportExcel = () => {
        // No-deps Excel export via HTML-based .xls (can be opened by Excel)
        const escape = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        const rows = jobsheets
            .map((j) => {
                const tanggal = j.tanggal ? new Date(j.tanggal).toLocaleDateString("id-ID") : ""
                const skor = typeof j.totalSkorAkhir === "number" ? j.totalSkorAkhir.toFixed(2) : ""
                return `
                    <tr>
                        <td>${escape(j.judul)}</td>
                        <td>${escape(j.jurusan)}</td>
                        <td>${escape(j.periode)}</td>
                        <td>${escape(j.unit)}</td>
                        <td>${escape(tanggal)}</td>
                        <td>${escape(j.level ?? "")}</td>
                        <td>${escape(j.status || "Pending")}</td>
                        <td>${escape(skor)}</td>
                    </tr>`
            })
            .join("")

        const html = `
            <html>
                <head>
                    <meta charset="utf-8" />
                </head>
                <body>
                    <table border="1">
                        <thead>
                            <tr>
                                <th>Judul</th>
                                <th>Jurusan</th>
                                <th>Periode</th>
                                <th>Unit</th>
                                <th>Tanggal</th>
                                <th>Level</th>
                                <th>Status</th>
                                <th>Skor</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                        </tbody>
                    </table>
                </body>
            </html>`

        const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8" })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `jobsheet_${new Date().toISOString().slice(0, 10)}.xls`
        document.body.appendChild(a)
        a.click()
        a.remove()
        URL.revokeObjectURL(url)
    }

    const exportPdf = () => {
        // No-deps PDF export via print dialog (user can Save as PDF)
        const escape = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        const rows = jobsheets
            .map((j) => {
                const tanggal = j.tanggal ? new Date(j.tanggal).toLocaleDateString("id-ID") : ""
                const skor = typeof j.totalSkorAkhir === "number" ? j.totalSkorAkhir.toFixed(2) : ""
                return `
                    <tr>
                        <td>${escape(j.judul)}</td>
                        <td>${escape(j.jurusan)}</td>
                        <td>${escape(j.periode)}</td>
                        <td>${escape(j.unit)}</td>
                        <td>${escape(tanggal)}</td>
                        <td>${escape(j.level ?? "")}</td>
                        <td>${escape(j.status || "Pending")}</td>
                        <td style="text-align:right">${escape(skor)}</td>
                    </tr>`
            })
            .join("")

        const html = `
            <html>
                <head>
                    <meta charset="utf-8" />
                    <title>Data Jobsheet</title>
                    <style>
                        body{font-family:Arial, sans-serif; padding:16px;}
                        h1{font-size:16px; margin:0 0 8px;}
                        .meta{font-size:12px; margin:0 0 12px;}
                        table{width:100%; border-collapse:collapse;}
                        th,td{border:1px solid #ddd; padding:6px; font-size:11px;}
                        th{background:#f5f5f5; text-align:left;}
                    </style>
                </head>
                <body>
                    <h1>Data Jobsheet</h1>
                    <p class="meta">Tanggal export: ${escape(new Date().toLocaleString("id-ID"))}</p>
                    <table>
                        <thead>
                            <tr>
                                <th>Judul</th>
                                <th>Jurusan</th>
                                <th>Periode</th>
                                <th>Unit</th>
                                <th>Tanggal</th>
                                <th>Level</th>
                                <th>Status</th>
                                <th>Skor</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows}
                        </tbody>
                    </table>
                    <script>
                        window.onload = () => { window.print(); };
                    </script>
                </body>
            </html>`

        const w = window.open("", "_blank")
        if (!w) return
        w.document.open()
        w.document.write(html)
        w.document.close()
    }

    const stats = useMemo(() => {
        const total = jobsheets.length
        const avgScoreRaw = jobsheets
            .map((j) => (typeof j?.totalSkorAkhir === "number" ? j.totalSkorAkhir : null))
            .filter((n) => n !== null)

        const avgScore = avgScoreRaw.length
            ? (avgScoreRaw.reduce((a, b) => a + b, 0) / avgScoreRaw.length).toFixed(2)
            : "0.00"

        const normalize = (status) => {
            const s = String(status || "").toLowerCase()
            if (s.includes("selesai") || s.includes("done") || s.includes("finish")) return "Selesai"
            if (s.includes("progress") || s.includes("proses") || s.includes("jalan")) return "Dalam Progress"
            return "Pending"
        }

        const counts = { Selesai: 0, "Dalam Progress": 0, Pending: 0 }
        for (const j of jobsheets) counts[normalize(j?.status)] += 1

        return { total, avgScore, counts }
    }, [jobsheets])

    const statusChartData = useMemo(() => {
        return {
            labels: ["Selesai", "Dalam Progress", "Pending"],
            datasets: [
                {
                    label: "Status",
                    data: [stats.counts.Selesai, stats.counts["Dalam Progress"], stats.counts.Pending],
                    backgroundColor: ["#10b981", "#f59e0b", "#ef4444"],
                    borderColor: ["#059669", "#d97706", "#dc2626"],
                    borderWidth: 2,
                },
            ],
        }
    }, [stats])

    const levelChartData = useMemo(() => {
        const levels = [1, 2, 3, 4, 5]
        const counts = levels.map((lv) => jobsheets.filter((j) => j?.level === lv).length)

        return {
            labels: levels.map((lv) => `Level ${lv}`),
            datasets: [
                {
                    label: "Jumlah Jobsheet",
                    data: counts,
                    backgroundColor: "#3b82f6",
                    borderColor: "#1e40af",
                    borderRadius: 8,
                    borderWidth: 0,
                },
            ],
        }
    }, [jobsheets])

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            legend: { display: true, position: "bottom" },
        },
    }

    return (
        <div className="drawer lg:drawer-open h-screen overflow-hidden bg-linear-to-br from-gray-50 to-blue-50">
            <input
                id="my-drawer-2"
                type="checkbox"
                className="drawer-toggle"
                checked={isDrawerOpen}
                onChange={(e) => setIsDrawerOpen(e.target.checked)}
            />

            <div className="drawer-content flex flex-col h-screen overflow-hidden">
                {/* Topbar */}
                <AdminTopbar
                    user={user}
                    title="Jobsheet Tefa DKV"
                    subtitle={`Selamat datang, ${user?.namaLengkap || ""}`}
                    onLogout={handleLogout}
                >
                    <li>
                        <a href="#profile" className="hover:bg-blue-50 text-gray-700">Profil</a>
                    </li>
                </AdminTopbar>

                {/* Main Content */}
                <main className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 max-w-7xl mx-auto w-full">
                    {error ? (
                        <div className="alert alert-error mb-4">
                            <AlertCircle className="w-5 h-5" />
                            <span className="text-sm">{error}</span>
                        </div>
                    ) : null}

                    {/* Stats */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-6"
                    >
                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Total Jobsheet</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.total}</h3>
                                    </div>
                                    <div className="bg-blue-500 p-4 rounded-full shadow-lg">
                                        <FileText className="w-8 h-8 text-white" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Rata-rata Skor Akhir</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.avgScore}</h3>
                                    </div>
                                    <div className="bg-green-500 p-4 rounded-full shadow-lg">
                                        <TrendingUp className="w-8 h-8 text-white" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <p className="text-gray-600 text-sm font-medium">Status</p>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <span className="badge badge-success">Selesai: {stats.counts.Selesai}</span>
                                    <span className="badge badge-warning">Progress: {stats.counts["Dalam Progress"]}</span>
                                    <span className="badge badge-error">Pending: {stats.counts.Pending}</span>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* Jawaban Siswa */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.25 }}
                        className="card bg-white shadow-md border border-gray-100 overflow-hidden mt-6"
                    >
                        <div className="px-4 sm:px-6 pt-4 sm:pt-6 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-base sm:text-lg font-bold text-gray-900">Jobsheet Siswa</h2>
                                <p className="text-sm text-gray-600">Daftar pengumpulan jobsheet dari siswa</p>
                                <p className="text-xs text-gray-500 mt-1">Total: {jawabanStats.total} • Siswa: {jawabanStats.uniqueSiswa} • Rata-rata skor: {jawabanStats.avgScore}</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    className="btn btn-outline"
                                    onClick={exportJawabanExcel}
                                    disabled={jawabanLoading || jawabanList.length === 0}
                                >
                                    <Download className="w-4 h-4" />
                                    Excel
                                </button>
                                <button type="button" className="btn btn-outline" onClick={fetchJawabanList} disabled={jawabanLoading}>
                                    Refresh
                                </button>
                            </div>
                        </div>

                        {jawabanError ? (
                            <div className="px-4 sm:px-6 pt-4">
                                <div className="alert alert-error">
                                    <AlertCircle className="w-5 h-5" />
                                    <span className="text-sm">{jawabanError}</span>
                                </div>
                            </div>
                        ) : null}

                        {jawabanLoading ? (
                            <div className="card-body flex items-center justify-center h-48">
                                <span className="loading loading-spinner loading-lg text-blue-500"></span>
                            </div>
                        ) : jawabanList.length === 0 ? (
                            <div className="card-body text-center py-12">
                                <p className="text-gray-500 text-lg">Belum ada pengumpulan jobsheet</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="table table-zebra w-full">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="text-gray-700 font-semibold">Siswa</th>
                                            <th className="text-gray-700 font-semibold">Kelas</th>
                                            <th className="text-gray-700 font-semibold">Judul Jobsheet</th>
                                            <th className="text-gray-700 font-semibold">Tanggal</th>
                                            <th className="text-gray-700 font-semibold">Skor</th>
                                            <th className="text-gray-700 font-semibold text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {jawabanList.map((r) => (
                                            <tr key={r.id}>
                                                <td className="text-gray-900 font-medium text-sm">{r.namaLengkap || r.username}</td>
                                                <td className="text-gray-600 text-sm">{r.kelas || "-"}</td>
                                                <td className="text-gray-600 text-sm">{r.judul || "-"}</td>
                                                <td className="text-gray-600 text-sm">{r.tanggal ? new Date(r.tanggal).toLocaleDateString("id-ID") : "-"}</td>
                                                <td className="text-gray-600 text-sm">
                                                    {typeof r.totalSkorAkhir === "number" ? r.totalSkorAkhir.toFixed(2) : r.totalSkorAkhir ?? "-"}
                                                </td>
                                                <td className="text-right">
                                                    <div className="inline-flex gap-2">
                                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => openJawabanDetail(r.id)}>
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-ghost btn-sm"
                                                            onClick={() => handlePrintJawabanFromList(r.id)}
                                                            disabled={jawabanDetailLoading}
                                                        >
                                                            <Download className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </motion.div>

                    {/* Charts */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6"
                    >
                        <div className="card bg-white shadow-md border border-gray-100 p-4 sm:p-6">
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Status Jobsheet</h2>
                            <div className="h-48 sm:h-64 flex items-center justify-center">
                                {loading ? (
                                    <span className="loading loading-spinner loading-lg text-blue-500"></span>
                                ) : (
                                    <Doughnut data={statusChartData} options={chartOptions} />
                                )}
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100 p-4 sm:p-6">
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Distribusi Level</h2>
                            <div className="h-48 sm:h-64">
                                {loading ? (
                                    <div className="h-full flex items-center justify-center">
                                        <span className="loading loading-spinner loading-lg text-blue-500"></span>
                                    </div>
                                ) : (
                                    <Bar data={levelChartData} options={chartOptions} />
                                )}
                            </div>
                        </div>
                    </motion.div>

                    {/* Table */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="card bg-white shadow-md border border-gray-100 overflow-hidden"
                    >
                        <div className="px-4 sm:px-6 pt-4 sm:pt-6 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-base sm:text-lg font-bold text-gray-900">Data Jobsheet</h2>
                                <p className="text-sm text-gray-600">Jobsheet dibuat & dikelola oleh admin</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <button type="button" className="btn btn-outline" onClick={() => fetchJobsheets({ force: true })} disabled={loading}>
                                    Muat ulang
                                </button>
                                <button type="button" className="btn btn-outline" onClick={exportPdf} disabled={loading || jobsheets.length === 0}>
                                    <Download className="w-4 h-4" />
                                    PDF
                                </button>
                                <button type="button" className="btn btn-outline" onClick={exportExcel} disabled={loading || jobsheets.length === 0}>
                                    <Download className="w-4 h-4" />
                                    Excel
                                </button>
                                <button type="button" className="btn btn-primary" onClick={openCreate}>
                                    <Plus className="w-4 h-4" />
                                    Tambah Jobsheet
                                </button>
                            </div>
                        </div>

                        {loading ? (
                            <div className="card-body flex items-center justify-center h-64">
                                <span className="loading loading-spinner loading-lg text-blue-500"></span>
                            </div>
                        ) : jobsheets.length === 0 ? (
                            <div className="card-body text-center py-12">
                                <p className="text-gray-500 text-lg">Belum ada jobsheet</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="table table-zebra w-full">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="text-gray-700 font-semibold">Judul</th>
                                            <th className="text-gray-700 font-semibold">Jurusan</th>
                                            <th className="text-gray-700 font-semibold">Periode</th>
                                            <th className="text-gray-700 font-semibold">Unit</th>
                                            <th className="text-gray-700 font-semibold">Tanggal</th>
                                            <th className="text-gray-700 font-semibold">Level</th>
                                            <th className="text-gray-700 font-semibold">Status</th>
                                            <th className="text-gray-700 font-semibold">Skor</th>
                                            <th className="text-gray-700 font-semibold text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {jobsheets.map((j) => (
                                            <tr key={j.id}>
                                                <td className="text-gray-900 font-medium text-sm">{j.judul}</td>
                                                <td className="text-gray-600 text-sm">{j.jurusan}</td>
                                                <td className="text-gray-600 text-sm">{j.periode}</td>
                                                <td className="text-gray-600 text-sm">{j.unit}</td>
                                                <td className="text-gray-600 text-sm">
                                                    {j.tanggal ? new Date(j.tanggal).toLocaleDateString("id-ID") : "-"}
                                                </td>
                                                <td className="text-gray-600 text-sm">{j.level ?? "-"}</td>
                                                <td>
                                                    <span className="badge badge-ghost badge-sm">{j.status || "Pending"}</span>
                                                </td>
                                                <td className="text-gray-600 text-sm">
                                                    {typeof j.totalSkorAkhir === "number" ? j.totalSkorAkhir.toFixed(2) : "-"}
                                                </td>
                                                <td className="text-right">
                                                    <div className="inline-flex gap-2">
                                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(j)}>
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-ghost btn-sm text-red-600"
                                                            onClick={() => deleteJobsheet(j)}
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </motion.div>

                    {/* Modal Form */}
                    {isFormOpen ? (
                        <div className="modal modal-open">
                            <div className="modal-box max-w-4xl">
                                <h3 className="font-bold text-lg text-gray-900">
                                    {formMode === "create" ? "Tambah Jobsheet" : "Edit Jobsheet"}
                                </h3>

                                {formError ? (
                                    <div className="alert alert-error mt-4">
                                        <AlertCircle className="w-5 h-5" />
                                        <span className="text-sm">{formError}</span>
                                    </div>
                                ) : null}

                                {fieldErrors.length ? (
                                    <div className="alert mt-4">
                                        <span className="text-sm">
                                            {fieldErrors
                                                .map((e) => e?.message)
                                                .filter(Boolean)
                                                .slice(0, 5)
                                                .join(" • ")}
                                        </span>
                                    </div>
                                ) : null}

                                <form onSubmit={submitForm} className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <label className="form-control">
                                        <div className="label">
                                            <span className="label-text">Jurusan</span>
                                        </div>
                                        <input
                                            className="input input-bordered"
                                            value={form.jurusan}
                                            onChange={(e) => setForm((p) => ({ ...p, jurusan: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <label className="form-control">
                                        <div className="label">
                                            <span className="label-text">Kompetensi Dasar</span>
                                        </div>
                                        <input
                                            className="input input-bordered"
                                            value={form.kompetensiDasar}
                                            onChange={(e) => setForm((p) => ({ ...p, kompetensiDasar: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <label className="form-control md:col-span-2">
                                        <div className="label">
                                            <span className="label-text">Judul</span>
                                        </div>
                                        <input
                                            className="input input-bordered"
                                            value={form.judul}
                                            onChange={(e) => setForm((p) => ({ ...p, judul: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <label className="form-control md:col-span-2">
                                        <div className="label">
                                            <span className="label-text">Tujuan</span>
                                        </div>
                                        <textarea
                                            className="textarea textarea-bordered"
                                            rows={3}
                                            value={form.tujuan}
                                            onChange={(e) => setForm((p) => ({ ...p, tujuan: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <label className="form-control">
                                        <div className="label">
                                            <span className="label-text">Periode</span>
                                        </div>
                                        <input
                                            className="input input-bordered"
                                            value={form.periode}
                                            onChange={(e) => setForm((p) => ({ ...p, periode: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <label className="form-control">
                                        <div className="label">
                                            <span className="label-text">Unit</span>
                                        </div>
                                        <input
                                            className="input input-bordered"
                                            value={form.unit}
                                            onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <label className="form-control">
                                        <div className="label">
                                            <span className="label-text">Tanggal</span>
                                        </div>
                                        <input
                                            type="date"
                                            className="input input-bordered"
                                            value={form.tanggal}
                                            onChange={(e) => setForm((p) => ({ ...p, tanggal: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <label className="form-control">
                                        <div className="label">
                                            <span className="label-text">Level (1-5)</span>
                                        </div>
                                        <input
                                            type="number"
                                            min={1}
                                            max={5}
                                            className="input input-bordered"
                                            value={form.level}
                                            onChange={(e) => setForm((p) => ({ ...p, level: e.target.value }))}
                                        />
                                    </label>

                                    <label className="form-control">
                                        <div className="label">
                                            <span className="label-text">Status</span>
                                        </div>
                                        <input
                                            className="input input-bordered"
                                            placeholder="Pending / Progress / Selesai"
                                            value={form.status}
                                            onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                                        />
                                    </label>

                                    <label className="form-control">
                                        <div className="label">
                                            <span className="label-text">Bukti (opsional)</span>
                                        </div>
                                        <input
                                            className="input input-bordered"
                                            value={form.bukti}
                                            onChange={(e) => setForm((p) => ({ ...p, bukti: e.target.value }))}
                                        />
                                    </label>

                                    <label className="form-control md:col-span-2">
                                        <div className="label">
                                            <span className="label-text">Langkah Kerja</span>
                                        </div>
                                        <textarea
                                            className="textarea textarea-bordered"
                                            rows={3}
                                            value={form.instruksi}
                                            onChange={(e) => setForm((p) => ({ ...p, instruksi: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <label className="form-control">
                                        <div className="label">
                                            <span className="label-text">APD (Alat Pelindung Diri)</span>
                                        </div>
                                        <input
                                            className="input input-bordered"
                                            value={form.apd}
                                            onChange={(e) => setForm((p) => ({ ...p, apd: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <label className="form-control">
                                        <div className="label">
                                            <span className="label-text">Potensi Bahaya</span>
                                        </div>
                                        <input
                                            className="input input-bordered"
                                            value={form.potensiBahaya}
                                            onChange={(e) => setForm((p) => ({ ...p, potensiBahaya: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <label className="form-control md:col-span-2">
                                        <div className="label">
                                            <span className="label-text">Mitigasi</span>
                                        </div>
                                        <textarea
                                            className="textarea textarea-bordered"
                                            rows={2}
                                            value={form.mitigasi}
                                            onChange={(e) => setForm((p) => ({ ...p, mitigasi: e.target.value }))}
                                            required
                                        />
                                    </label>

                                    <div className="md:col-span-2 border rounded-lg p-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="font-semibold text-gray-900">Alat & Bahan</h4>
                                            <button
                                                type="button"
                                                className="btn btn-xs btn-outline"
                                                onClick={() =>
                                                    setForm((p) => ({
                                                        ...p,
                                                        alatBahan: [...p.alatBahan, { nama: "", jumlah: "", keterangan: "" }],
                                                    }))
                                                }
                                            >
                                                <Plus className="w-3 h-3" />
                                                Tambah
                                            </button>
                                        </div>
                                        <div className="mt-3 space-y-3">
                                            {form.alatBahan.map((ab, idx) => (
                                                <div key={idx} className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Nama"
                                                        value={ab.nama}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                alatBahan: p.alatBahan.map((x, i) =>
                                                                    i === idx ? { ...x, nama: e.target.value } : x
                                                                ),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Jumlah"
                                                        value={ab.jumlah}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                alatBahan: p.alatBahan.map((x, i) =>
                                                                    i === idx ? { ...x, jumlah: e.target.value } : x
                                                                ),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <div className="flex gap-2">
                                                        <input
                                                            className="input input-bordered input-sm flex-1"
                                                            placeholder="Keterangan (opsional)"
                                                            value={ab.keterangan}
                                                            onChange={(e) =>
                                                                setForm((p) => ({
                                                                    ...p,
                                                                    alatBahan: p.alatBahan.map((x, i) =>
                                                                        i === idx ? { ...x, keterangan: e.target.value } : x
                                                                    ),
                                                                }))
                                                            }
                                                        />
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-ghost text-red-600"
                                                            disabled={form.alatBahan.length === 1}
                                                            onClick={() =>
                                                                setForm((p) => ({
                                                                    ...p,
                                                                    alatBahan: p.alatBahan.filter((_, i) => i !== idx),
                                                                }))
                                                            }
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="md:col-span-2 border rounded-lg p-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="font-semibold text-gray-900">Nilai Rubrik</h4>
                                            <button
                                                type="button"
                                                className="btn btn-xs btn-outline"
                                                onClick={() =>
                                                    setForm((p) => ({
                                                        ...p,
                                                        nilaiRubrik: [
                                                            ...p.nilaiRubrik,
                                                            { kriteria: "", standar: "", bobot: "", skala: "", catatan: "" },
                                                        ],
                                                    }))
                                                }
                                            >
                                                <Plus className="w-3 h-3" />
                                                Tambah
                                            </button>
                                        </div>
                                        <div className="mt-3 space-y-3">
                                            {form.nilaiRubrik.map((r, idx) => (
                                                <div key={idx} className="grid grid-cols-1 md:grid-cols-5 gap-2">
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Kriteria"
                                                        value={r.kriteria}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                nilaiRubrik: p.nilaiRubrik.map((x, i) =>
                                                                    i === idx ? { ...x, kriteria: e.target.value } : x
                                                                ),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Standar"
                                                        value={r.standar}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                nilaiRubrik: p.nilaiRubrik.map((x, i) =>
                                                                    i === idx ? { ...x, standar: e.target.value } : x
                                                                ),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        max={100}
                                                        className="input input-bordered input-sm"
                                                        placeholder="Bobot"
                                                        value={r.bobot}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                nilaiRubrik: p.nilaiRubrik.map((x, i) =>
                                                                    i === idx ? { ...x, bobot: e.target.value } : x
                                                                ),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        max={4}
                                                        className="input input-bordered input-sm"
                                                        placeholder="Skala"
                                                        value={r.skala}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                nilaiRubrik: p.nilaiRubrik.map((x, i) =>
                                                                    i === idx ? { ...x, skala: e.target.value } : x
                                                                ),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <div className="flex gap-2">
                                                        <input
                                                            className="input input-bordered input-sm flex-1"
                                                            placeholder="Catatan"
                                                            value={r.catatan}
                                                            onChange={(e) =>
                                                                setForm((p) => ({
                                                                    ...p,
                                                                    nilaiRubrik: p.nilaiRubrik.map((x, i) =>
                                                                        i === idx ? { ...x, catatan: e.target.value } : x
                                                                    ),
                                                                }))
                                                            }
                                                        />
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-ghost text-red-600"
                                                            disabled={form.nilaiRubrik.length === 1}
                                                            onClick={() =>
                                                                setForm((p) => ({
                                                                    ...p,
                                                                    nilaiRubrik: p.nilaiRubrik.filter((_, i) => i !== idx),
                                                                }))
                                                            }
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <label className="form-control md:col-span-2">
                                        <div className="label">
                                            <span className="label-text">Verifikasi (opsional)</span>
                                        </div>
                                        <input
                                            className="input input-bordered"
                                            value={form.verifikasi}
                                            onChange={(e) => setForm((p) => ({ ...p, verifikasi: e.target.value }))}
                                        />
                                    </label>

                                    <label className="form-control md:col-span-2">
                                        <div className="label">
                                            <span className="label-text">Refleksi - Dipelajari (opsional)</span>
                                        </div>
                                        <textarea
                                            className="textarea textarea-bordered"
                                            rows={2}
                                            value={form.refleksiDipelajari}
                                            onChange={(e) => setForm((p) => ({ ...p, refleksiDipelajari: e.target.value }))}
                                        />
                                    </label>

                                    <label className="form-control md:col-span-2">
                                        <div className="label">
                                            <span className="label-text">Refleksi - Kendala (opsional)</span>
                                        </div>
                                        <textarea
                                            className="textarea textarea-bordered"
                                            rows={2}
                                            value={form.refleksiKendala}
                                            onChange={(e) => setForm((p) => ({ ...p, refleksiKendala: e.target.value }))}
                                        />
                                    </label>

                                    <label className="form-control md:col-span-2">
                                        <div className="label">
                                            <span className="label-text">Refleksi - Saran (opsional)</span>
                                        </div>
                                        <textarea
                                            className="textarea textarea-bordered"
                                            rows={2}
                                            value={form.refleksiSaran}
                                            onChange={(e) => setForm((p) => ({ ...p, refleksiSaran: e.target.value }))}
                                        />
                                    </label>

                                    <div className="modal-action md:col-span-2">
                                        <button
                                            type="button"
                                            className="btn"
                                            onClick={() => setIsFormOpen(false)}
                                            disabled={saving}
                                        >
                                            Batal
                                        </button>
                                        <button type="submit" className="btn btn-primary" disabled={saving}>
                                            {saving ? <span className="loading loading-spinner"></span> : null}
                                            Simpan
                                        </button>
                                    </div>
                                </form>
                            </div>
                            <div className="modal-backdrop" onClick={() => (saving ? null : setIsFormOpen(false))} />
                        </div>
                    ) : null}

                    {jawabanDetailOpen ? (
                        <div className="modal modal-open">
                            <div className="modal-box max-w-5xl">
                                <h3 className="font-bold text-lg text-gray-900">Detail Jobsheet Siswa</h3>

                                {jawabanDetailError ? (
                                    <div className="alert alert-error mt-4">
                                        <AlertCircle className="w-5 h-5" />
                                        <span className="text-sm">{jawabanDetailError}</span>
                                    </div>
                                ) : null}

                                {jawabanDetailLoading ? (
                                    <div className="py-10 flex items-center justify-center">
                                        <span className="loading loading-spinner loading-lg text-blue-500"></span>
                                    </div>
                                ) : jawabanDetailData ? (
                                    <div className="mt-4 space-y-4">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="p-3 border rounded-lg">
                                                <p className="text-xs text-gray-500">Siswa</p>
                                                <p className="font-semibold text-gray-900">{jawabanDetailData.jawaban?.namaLengkap || "-"}</p>
                                                <p className="text-sm text-gray-600">{jawabanDetailData.jawaban?.username || "-"} • {jawabanDetailData.jawaban?.kelas || "-"}</p>
                                            </div>
                                            <div className="p-3 border rounded-lg">
                                                <p className="text-xs text-gray-500">Jobsheet</p>
                                                <p className="font-semibold text-gray-900">{jawabanDetailData.jawaban?.judul || jawabanDetailData.jobsheet?.judul || "-"}</p>
                                                <p className="text-sm text-gray-600">
                                                    {jawabanDetailData.jawaban?.jurusan || jawabanDetailData.jobsheet?.jurusan || "-"} • {jawabanDetailData.jawaban?.unit || jawabanDetailData.jobsheet?.unit || "-"}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="p-3 border rounded-lg">
                                            <p className="font-semibold text-gray-900 mb-2">Refleksi</p>
                                            <div className="space-y-2">
                                                <div>
                                                    <p className="text-xs text-gray-500">Dipelajari</p>
                                                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{jawabanDetailData.jawaban?.refleksiDipelajari || "-"}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500">Kendala</p>
                                                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{jawabanDetailData.jawaban?.refleksiKendala || "-"}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500">Saran</p>
                                                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{jawabanDetailData.jawaban?.refleksiSaran || "-"}</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="modal-action">
                                            <button type="button" className="btn btn-outline" onClick={() => printJawabanDetailPdf(jawabanDetailData)}>
                                                <Download className="w-4 h-4" />
                                                Cetak PDF
                                            </button>
                                            <button type="button" className="btn" onClick={() => setJawabanDetailOpen(false)}>
                                                Tutup
                                            </button>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                            <div className="modal-backdrop" onClick={() => setJawabanDetailOpen(false)} />
                        </div>
                    ) : null}
                </main>
            </div>

            {/* Sidebar */}
            <AdminSidebar isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
        </div>
    )
}
