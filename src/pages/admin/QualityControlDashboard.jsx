import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { motion } from "framer-motion"
import { AlertCircle, Plus, Pencil, Trash2, Download, ClipboardCheck, BadgeCheck, BadgeX, X, Eye, PrinterIcon, } from "lucide-react"
import { Bar, Doughnut } from "react-chartjs-2"
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend, } from "chart.js"
import AdminSidebar from "@/components/admin/AdminSidebar"
import AdminTopbar from "@/components/admin/AdminTopbar"
import { qualityControlService } from "@/services/qualityControlService"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import * as XLSX from "xlsx"

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend)

const newIqc = () => ({ bahan: "", spesifikasi: "", jumlahDiterima: "", jumlahCek: "", hasil: "", catatan: "", tindakLanjut: "" })
const newIpqc = () => ({
    tahapProses: "",
    parameter: "",
    standar: "",
    hasil: "",
    status: "",
    catatan: "",
    tindakLanjut: "",
})
const newOqc = () => ({ item: "", parameter: "", standar: "", hasil: "", status: "", catatan: "", tindakLanjut: "" })

export default function QualityControlDashboard() {
    const { user, logout } = useAuth()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [qcs, setQcs] = useState([])

    const [isFormOpen, setIsFormOpen] = useState(false)
    const [formMode, setFormMode] = useState("create") // create | edit
    const [activeId, setActiveId] = useState(null)
    const [saving, setSaving] = useState(false)
    const [formError, setFormError] = useState("")
    const [fieldErrors, setFieldErrors] = useState([])

    const [detailOpen, setDetailOpen] = useState(false)
    const [detailLoading, setDetailLoading] = useState(false)
    const [detailError, setDetailError] = useState("")
    const [detailQc, setDetailQc] = useState(null)

    const [form, setForm] = useState({
        nomorQc: "",
        tanggal: "",
        produk: "",
        batch: "",
        pemeriksa: "",
        jumlahDiperiksa: "",
        jumlahGood: "",
        jumlahNotGood: "",
        firstPassYield: "",
        iqc: [newIqc()],
        ipqc: [newIpqc()],
        oqc: [newOqc()],
    })

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    const fetchQcs = async ({ force = false } = {}) => {
        try {
            setLoading(true)
            setError("")
            const data = await qualityControlService.list({ force, ttlMs: 2 * 60 * 1000 })
            setQcs(data)
        } catch (e) {
            console.error("Error fetching quality control:", e)
            setQcs([])
            setError(e?.response?.data?.message || e?.message || "Gagal memuat data quality control")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchQcs()

    }, [])

    const stats = useMemo(() => {
        const total = qcs.length
        const avgFpyArr = qcs.map((q) => (typeof q?.firstPassYield === "number" ? q.firstPassYield : null)).filter((n) => n !== null)
        const avgFpy = avgFpyArr.length ? (avgFpyArr.reduce((a, b) => a + b, 0) / avgFpyArr.length).toFixed(2) : "0.00"

        const sumGood = qcs.reduce((sum, q) => sum + (Number.isFinite(q?.jumlahGood) ? q.jumlahGood : 0), 0)
        const sumNotGood = qcs.reduce((sum, q) => sum + (Number.isFinite(q?.jumlahNotGood) ? q.jumlahNotGood : 0), 0)

        const pass = qcs.filter((q) => (q?.jumlahNotGood ?? 0) === 0).length
        const fail = total - pass

        return { total, avgFpy, sumGood, sumNotGood, pass, fail }
    }, [qcs])

    const passFailChart = useMemo(() => {
        return {
            labels: ["Lulus (NG=0)", "Temuan (NG>0)"],
            datasets: [
                {
                    label: "QC",
                    data: [stats.pass, stats.fail],
                    backgroundColor: ["#10b981", "#ef4444"],
                    borderColor: ["#059669", "#dc2626"],
                    borderWidth: 2,
                },
            ],
        }
    }, [stats])

    const itemsChart = useMemo(() => {
        const totalIqc = qcs.reduce((sum, q) => sum + (Array.isArray(q?.iqcItems) ? q.iqcItems.length : 0), 0)
        const totalIpqc = qcs.reduce((sum, q) => sum + (Array.isArray(q?.ipqcItems) ? q.ipqcItems.length : 0), 0)
        const totalOqc = qcs.reduce((sum, q) => sum + (Array.isArray(q?.oqcItems) ? q.oqcItems.length : 0), 0)

        return {
            labels: ["IQC Items", "IPQC Items", "OQC Items"],
            datasets: [
                {
                    label: "Jumlah Item",
                    data: [totalIqc, totalIpqc, totalOqc],
                    backgroundColor: ["#3b82f6", "#f59e0b", "#8b5cf6"],
                    borderRadius: 8,
                },
            ],
        }
    }, [qcs])

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
            legend: { display: true, position: "bottom" },
        },
    }

    const resetForm = () => {
        setFormError("")
        setFieldErrors([])
        setForm({
            nomorQc: "",
            tanggal: "",
            produk: "",
            batch: "",
            pemeriksa: "",
            jumlahDiperiksa: "",
            jumlahGood: "",
            jumlahNotGood: "",
            firstPassYield: "",
            iqc: [newIqc()],
            ipqc: [newIpqc()],
            oqc: [newOqc()],
        })
    }

    const openCreate = () => {
        setFormMode("create")
        setActiveId(null)
        resetForm()
        setIsFormOpen(true)
    }

    const toDateInput = (value) => {
        if (!value) return ""
        const d = new Date(value)
        if (Number.isNaN(d.getTime())) return ""
        const yyyy = d.getFullYear()
        const mm = String(d.getMonth() + 1).padStart(2, "0")
        const dd = String(d.getDate()).padStart(2, "0")
        return `${yyyy}-${mm}-${dd}`
    }

    const openEdit = (qc) => {
        setFormMode("edit")
        setActiveId(qc?.id)
        setFormError("")
        setFieldErrors([])
        setForm({
            nomorQc: qc?.nomorQc || "",
            tanggal: toDateInput(qc?.tanggal),
            produk: qc?.produk || "",
            batch: qc?.batch || "",
            pemeriksa: qc?.pemeriksa || "",
            jumlahDiperiksa: qc?.jumlahDiperiksa ?? "",
            jumlahGood: qc?.jumlahGood ?? "",
            jumlahNotGood: qc?.jumlahNotGood ?? "",
            firstPassYield: qc?.firstPassYield ?? "",
            iqc:
                Array.isArray(qc?.iqcItems) && qc.iqcItems.length
                    ? qc.iqcItems.map((i) => ({
                        bahan: i?.bahan || "",
                        spesifikasi: i?.spesifikasi || "",
                        jumlahDiterima: i?.jumlahDiterima ?? "",
                        jumlahCek: i?.jumlahCek ?? "",
                        hasil: i?.hasil || "",
                        catatan: i?.catatan || "",
                        tindakLanjut: i?.tindakLanjut || "",
                    }))
                    : [newIqc()],
            ipqc:
                Array.isArray(qc?.ipqcItems) && qc.ipqcItems.length
                    ? qc.ipqcItems.map((i) => ({
                        tahapProses: i?.tahapProses || "",
                        parameter: i?.parameter || "",
                        standar: i?.standar || "",
                        hasil: i?.hasil || "",
                        status: i?.status || "",
                        catatan: i?.catatan || "",
                        tindakLanjut: i?.tindakLanjut || "",
                    }))
                    : [newIpqc()],
            oqc:
                Array.isArray(qc?.oqcItems) && qc.oqcItems.length
                    ? qc.oqcItems.map((i) => ({
                        item: i?.item || "",
                        parameter: i?.parameter || "",
                        standar: i?.standar || "",
                        hasil: i?.hasil || "",
                        status: i?.status || "",
                        catatan: i?.catatan || "",
                        tindakLanjut: i?.tindakLanjut || "",
                    }))
                    : [newOqc()],
        })
        setIsFormOpen(true)
    }

    const buildPayload = () => {
        const toNum = (v) => (v === "" || v === null || v === undefined ? undefined : Number(v))

        return {
            nomorQc: String(form.nomorQc || "").trim(),
            tanggal: form.tanggal,
            produk: String(form.produk || "").trim(),
            batch: String(form.batch || "").trim(),
            pemeriksa: String(form.pemeriksa || "").trim(),
            jumlahDiperiksa: toNum(form.jumlahDiperiksa),
            jumlahGood: toNum(form.jumlahGood) ?? 0,
            jumlahNotGood: toNum(form.jumlahNotGood) ?? 0,
            firstPassYield: toNum(form.firstPassYield),
            iqc: (form.iqc || []).map((i) => ({
                bahan: String(i?.bahan || "").trim(),
                spesifikasi: String(i?.spesifikasi || "").trim(),
                jumlahDiterima: toNum(i?.jumlahDiterima),
                jumlahCek: toNum(i?.jumlahCek),
                hasil: String(i?.hasil || "").trim(),
                catatan: String(i?.catatan || "").trim() || undefined,
                tindakLanjut: String(i?.tindakLanjut || "").trim() || undefined,
            })),
            ipqc: (form.ipqc || []).map((i) => ({
                tahapProses: String(i?.tahapProses || "").trim(),
                parameter: String(i?.parameter || "").trim(),
                standar: String(i?.standar || "").trim(),
                hasil: String(i?.hasil || "").trim(),
                status: String(i?.status || "").trim(),
                catatan: String(i?.catatan || "").trim() || undefined,
                tindakLanjut: String(i?.tindakLanjut || "").trim() || undefined,
            })),
            oqc: (form.oqc || []).map((i) => ({
                item: String(i?.item || "").trim(),
                parameter: String(i?.parameter || "").trim(),
                standar: String(i?.standar || "").trim(),
                hasil: String(i?.hasil || "").trim(),
                status: String(i?.status || "").trim(),
                catatan: String(i?.catatan || "").trim() || undefined,
                tindakLanjut: String(i?.tindakLanjut || "").trim() || undefined,
            })),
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
                await qualityControlService.create(payload)
            } else {
                await qualityControlService.update(activeId, payload)
            }

            setIsFormOpen(false)
            await fetchQcs()
        } catch (err) {
            const message = err?.response?.data?.message || err?.message || "Gagal menyimpan quality control"
            setFormError(message)
            setFieldErrors(Array.isArray(err?.response?.data?.errors) ? err.response.data.errors : [])
        } finally {
            setSaving(false)
        }
    }

    const deleteQc = async (qc) => {
        const ok = window.confirm(`Hapus QC: ${qc?.nomorQc || "(tanpa nomor)"}?`)
        if (!ok) return
        try {
            setError("")
            await qualityControlService.remove(qc?.id)
            await fetchQcs()
        } catch (err) {
            setError(err?.response?.data?.message || err?.message || "Gagal menghapus quality control")
        }
    }

    const exportExcel = () => {
        const rows = qcs.map((q) => ({
            ID: q.id,
            NomorQC: q.nomorQc,
            Tanggal: q.tanggal ? new Date(q.tanggal).toLocaleDateString("id-ID") : "",
            Produk: q.produk,
            Batch: q.batch,
            Pemeriksa: q.pemeriksa,
            JumlahDiperiksa: q.jumlahDiperiksa,
            JumlahGood: q.jumlahGood,
            JumlahNotGood: q.jumlahNotGood,
            FirstPassYield: q.firstPassYield,
            IQC_Items: Array.isArray(q.iqcItems) ? q.iqcItems.length : 0,
            IPQC_Items: Array.isArray(q.ipqcItems) ? q.ipqcItems.length : 0,
            OQC_Items: Array.isArray(q.oqcItems) ? q.oqcItems.length : 0,
        }))

        const ws = XLSX.utils.json_to_sheet(rows)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "QualityControl")
        XLSX.writeFile(wb, `quality_control_${new Date().toISOString().slice(0, 10)}.xlsx`)
    }

    const exportPdf = () => {
        const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" })
        doc.setFontSize(14)
        doc.text("Data Quality Control", 40, 40)
        doc.setFontSize(10)
        doc.text(`Tanggal export: ${new Date().toLocaleString("id-ID")}`, 40, 60)

        const head = [["Nomor QC", "Produk", "Batch", "Tanggal", "Pemeriksa", "Diperiksa", "Good", "NG", "FPY"]]
        const body = qcs.map((q) => [
            q.nomorQc || "",
            q.produk || "",
            q.batch || "",
            q.tanggal ? new Date(q.tanggal).toLocaleDateString("id-ID") : "",
            q.pemeriksa || "",
            q.jumlahDiperiksa ?? "",
            q.jumlahGood ?? "",
            q.jumlahNotGood ?? "",
            typeof q.firstPassYield === "number" ? q.firstPassYield.toFixed(2) : q.firstPassYield ?? "",
        ])

        autoTable(doc, {
            head,
            body,
            startY: 80,
            styles: { fontSize: 9 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
        })

        doc.save(`quality_control_${new Date().toISOString().slice(0, 10)}.pdf`)
    }

    // function untuk membuka detail qc
    const openDetail = async (qc) => {
        try {
            setDetailError("")
            setDetailQc(qc || null)
            setDetailOpen(true)

            const hasItems =
                Array.isArray(qc?.iqcItems) ||
                Array.isArray(qc?.ipqcItems) ||
                Array.isArray(qc?.oqcItems)

            if (!qc?.id || hasItems) return

            setDetailLoading(true)
            const fresh = await qualityControlService.detail(qc.id)
            setDetailQc(fresh || qc)
        } catch (e) {
            setDetailError(e?.response?.data?.message || e?.message || "Gagal memuat detail quality control")
        } finally {
            setDetailLoading(false)
        }
    }

    const closeDetail = () => {
        if (detailLoading) return
        setDetailOpen(false)
        setDetailLoading(false)
        setDetailError("")
        setDetailQc(null)
    }

    const printDetailPdf = (qc) => {
        const data = qc || detailQc
        if (!data) return

        const iqcItems = Array.isArray(data?.iqcItems) ? data.iqcItems : []
        const ipqcItems = Array.isArray(data?.ipqcItems) ? data.ipqcItems : []
        const oqcItems = Array.isArray(data?.oqcItems) ? data.oqcItems : []

        const doc = new jsPDF({ unit: "pt", format: "a4" })
        doc.setFontSize(14)
        doc.text("Detail Quality Control", 40, 40)
        doc.setFontSize(10)
        doc.text(`Tanggal export: ${new Date().toLocaleString("id-ID")}`, 40, 58)

        autoTable(doc, {
            head: [["Field", "Value"]],
            body: [
                ["Nomor QC", data?.nomorQc || "-"],
                ["Tanggal", data?.tanggal ? new Date(data.tanggal).toLocaleDateString("id-ID") : "-"],
                ["Produk", data?.produk || "-"],
                ["Batch", data?.batch || "-"],
                ["Pemeriksa", data?.pemeriksa || "-"],
                ["Jumlah Diperiksa", data?.jumlahDiperiksa ?? "-"],
                ["Jumlah Good", data?.jumlahGood ?? "-"],
                ["Jumlah Not Good", data?.jumlahNotGood ?? "-"],
                [
                    "First Pass Yield",
                    typeof data?.firstPassYield === "number" ? data.firstPassYield.toFixed(2) : data?.firstPassYield ?? "-",
                ],
            ],
            startY: 75,
            styles: { fontSize: 9 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
            columnStyles: { 0: { cellWidth: 140 }, 1: { cellWidth: 380 } },
        })

        let cursorY = (doc.lastAutoTable?.finalY || 75) + 18

        if (iqcItems.length) {
            doc.setFontSize(12)
            doc.text("IQC", 40, cursorY)
            cursorY += 8
            autoTable(doc, {
                head: [["Bahan", "Spesifikasi", "Diterima", "Cek", "Hasil", "Catatan", "Tindak Lanjut"]],
                body: iqcItems.map((i) => [
                    i?.bahan || "",
                    i?.spesifikasi || "",
                    i?.jumlahDiterima ?? "",
                    i?.jumlahCek ?? "",
                    i?.hasil || "",
                    i?.catatan || "",
                    i?.tindakLanjut || "",
                ]),
                startY: cursorY + 8,
                styles: { fontSize: 8 },
                headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
            })
            cursorY = (doc.lastAutoTable?.finalY || cursorY) + 18
        }

        if (ipqcItems.length) {
            doc.setFontSize(12)
            doc.text("IPQC", 40, cursorY)
            cursorY += 8
            autoTable(doc, {
                head: [["Tahap", "Parameter", "Standar", "Hasil", "Status", "Catatan", "Tindak Lanjut"]],
                body: ipqcItems.map((i) => [
                    i?.tahapProses || "",
                    i?.parameter || "",
                    i?.standar || "",
                    i?.hasil || "",
                    i?.status || "",
                    i?.catatan || "",
                    i?.tindakLanjut || "",
                ]),
                startY: cursorY + 8,
                styles: { fontSize: 8 },
                headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
            })
            cursorY = (doc.lastAutoTable?.finalY || cursorY) + 18
        }

        if (oqcItems.length) {
            doc.setFontSize(12)
            doc.text("OQC", 40, cursorY)
            cursorY += 8
            autoTable(doc, {
                head: [["Item", "Parameter", "Standar", "Hasil", "Status", "Catatan", "Tindak Lanjut"]],
                body: oqcItems.map((i) => [
                    i?.item || "",
                    i?.parameter || "",
                    i?.standar || "",
                    i?.hasil || "",
                    i?.status || "",
                    i?.catatan || "",
                    i?.tindakLanjut || "",
                ]),
                startY: cursorY + 8,
                styles: { fontSize: 8 },
                headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
            })
            cursorY = (doc.lastAutoTable?.finalY || cursorY) + 18
        }

        const safeNo = String(data?.nomorQc || data?.id || "qc").replace(/[^a-z0-9_-]+/gi, "_")
        doc.save(`qc_detail_${safeNo}_${new Date().toISOString().slice(0, 10)}.pdf`)
    }

    return (
        <div className="drawer lg:drawer-open min-h-screen bg-linear-to-br from-gray-50 to-blue-50">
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
                    title="Quality Control Tefa"
                    subtitle={`Selamat datang, ${user?.namaLengkap || ""}`}
                    onLogout={handleLogout}
                >
                    <li>
                        <a href="#profile" className="hover:bg-blue-50 text-gray-700">Profil</a>
                    </li>
                </AdminTopbar>

                {/* main content */}
                <main className="flex-1 p-4 sm:p-6 max-w-7xl mx-auto w-full overflow-y-auto no-scrollbar">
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
                        className="grid grid-cols-1 md:grid-cols-4 gap-4 sm:gap-6 mb-6"
                    >
                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Total QC</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.total}</h3>
                                    </div>
                                    <div className="bg-blue-500 p-4 rounded-full shadow-lg">
                                        <ClipboardCheck className="w-8 h-8 text-white" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Rata-rata FPY</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.avgFpy}</h3>
                                    </div>
                                    <div className="bg-green-500 p-4 rounded-full shadow-lg">
                                        <BadgeCheck className="w-8 h-8 text-white" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Total Good</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.sumGood}</h3>
                                    </div>
                                    <div className="bg-emerald-500 p-4 rounded-full shadow-lg">
                                        <BadgeCheck className="w-8 h-8 text-white" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Total Not Good</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.sumNotGood}</h3>
                                    </div>
                                    <div className="bg-red-500 p-4 rounded-full shadow-lg">
                                        <BadgeX className="w-8 h-8 text-white" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* Charts */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 mb-6"
                    >
                        <div className="card bg-white shadow-md border border-gray-100 p-4 sm:p-6">
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Hasil QC</h2>
                            <div className="h-48 sm:h-64 flex items-center justify-center">
                                {loading ? (
                                    <div className="flex w-full p-10 flex-col gap-4">
                                        <div className="skeleton h-32 w-full"></div>
                                        <div className="skeleton h-4 w-28"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                    </div>
                                ) : (
                                    <Doughnut data={passFailChart} options={chartOptions} />
                                )}
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100 p-4 sm:p-6">
                            <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Total Item Pemeriksaan</h2>
                            <div className="h-48 sm:h-64">
                                {loading ? (
                                    <div className="flex w-full p-10 flex-col gap-4">
                                        <div className="skeleton h-32 w-full"></div>
                                        <div className="skeleton h-4 w-28"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                    </div>
                                ) : (
                                    <Bar data={itemsChart} options={chartOptions} />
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
                                <h2 className="text-base sm:text-lg font-bold text-gray-900">Data Quality Control</h2>
                                <p className="text-sm text-gray-600">Quality Control dibuat & dikelola oleh admin</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <button type="button" className="btn btn-outline" onClick={() => fetchQcs({ force: true })} disabled={loading}>
                                    Muat ulang
                                </button>
                                <button type="button" className="btn btn-secondary" onClick={exportPdf} disabled={loading || qcs.length === 0}>
                                    <PrinterIcon className="w-4 h-4" />
                                    PDF
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-success"
                                    onClick={exportExcel}
                                    disabled={loading || qcs.length === 0}
                                >
                                    <Download className="w-4 h-4" />
                                    Excel
                                </button>
                                <button type="button" className="btn btn-primary" onClick={openCreate}>
                                    <Plus className="w-4 h-4" />
                                    Tambah QC
                                </button>
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex w-full p-10 flex-col gap-4">
                                <div className="skeleton h-32 w-full"></div>
                                <div className="skeleton h-4 w-28"></div>
                                <div className="skeleton h-4 w-full"></div>
                                <div className="skeleton h-4 w-full"></div>
                            </div>
                        ) : qcs.length === 0 ? (
                            <div className="card-body text-center py-12">
                                <p className="text-gray-500 text-lg">Belum ada data quality control</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="table table-zebra w-full">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="text-gray-700 font-semibold">Nomor QC</th>
                                            <th className="text-gray-700 font-semibold">Produk</th>
                                            <th className="text-gray-700 font-semibold">Batch</th>
                                            <th className="text-gray-700 font-semibold">Tanggal</th>
                                            <th className="text-gray-700 font-semibold">Pemeriksa</th>
                                            <th className="text-gray-700 font-semibold">Good</th>
                                            <th className="text-gray-700 font-semibold">NG</th>
                                            <th className="text-gray-700 font-semibold">FPY</th>
                                            <th className="text-gray-700 font-semibold text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {qcs.map((q) => (
                                            <tr key={q.id}>
                                                <td className="text-gray-900 font-medium text-sm">{q.nomorQc}</td>
                                                <td className="text-gray-600 text-sm">{q.produk}</td>
                                                <td className="text-gray-600 text-sm">{q.batch}</td>
                                                <td className="text-gray-600 text-sm">
                                                    {q.tanggal ? new Date(q.tanggal).toLocaleDateString("id-ID") : "-"}
                                                </td>
                                                <td className="text-gray-600 text-sm">{q.pemeriksa}</td>
                                                <td className="text-gray-600 text-sm">{q.jumlahGood ?? "-"}</td>
                                                <td className="text-gray-600 text-sm">{q.jumlahNotGood ?? "-"}</td>
                                                <td className="text-gray-600 text-sm">
                                                    {typeof q.firstPassYield === "number" ? q.firstPassYield.toFixed(2) : q.firstPassYield ?? "-"}
                                                </td>
                                                <td className="text-right">
                                                    <div className="inline-flex gap-2">
                                                        <button
                                                            type="button"
                                                            className="btn btn-ghost btn-xs"
                                                            onClick={() => openDetail(q)}
                                                            title="Lihat detail"
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-ghost btn-xs"
                                                            onClick={() => printDetailPdf(q)}
                                                            title="Cetak PDF"
                                                        >
                                                            <PrinterIcon className="w-4 h-4" />
                                                        </button>
                                                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => openEdit(q)} title="Edit">
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-xs"
                                                            onClick={() => deleteQc(q)}
                                                            title="Hapus"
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

                    {/* Modal Form tambah/edit */}
                    {isFormOpen ? (
                        <div className="modal modal-open">
                            <div className="modal-box max-w-5xl">
                                <h3 className="font-bold text-lg text-gray-900">
                                    {formMode === "create" ? "Tambah Quality Control" : "Edit Quality Control"}
                                </h3>
                                <div>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-circle absolute right-4 top-4"
                                        onClick={() => setIsFormOpen(false)} disabled={saving}
                                    >
                                        <X />
                                    </button>
                                </div>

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
                                                .slice(0, 6)
                                                .join(" • ")}
                                        </span>
                                    </div>
                                ) : null}

                                <form onSubmit={submitForm} className="mt-4 space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Nomor QC</span>
                                            </div>
                                            <input
                                                className="input input-bordered"
                                                value={form.nomorQc}
                                                onChange={(e) => setForm((p) => ({ ...p, nomorQc: e.target.value }))}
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
                                                <span className="label-text">Pemeriksa</span>
                                            </div>
                                            <input
                                                className="input input-bordered"
                                                value={form.pemeriksa}
                                                onChange={(e) => setForm((p) => ({ ...p, pemeriksa: e.target.value }))}
                                                required
                                            />
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Produk</span>
                                            </div>
                                            <input
                                                className="input input-bordered cols-span-2"
                                                value={form.produk}
                                                onChange={(e) => setForm((p) => ({ ...p, produk: e.target.value }))}
                                                required
                                            />
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Batch</span>
                                            </div>
                                            <input
                                                className="input input-bordered"
                                                value={form.batch}
                                                onChange={(e) => setForm((p) => ({ ...p, batch: e.target.value }))}
                                                required
                                            />
                                        </label>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Jumlah Diperiksa</span>
                                            </div>
                                            <input
                                                type="number"
                                                min={1}
                                                className="input input-bordered"
                                                value={form.jumlahDiperiksa}
                                                onChange={(e) => setForm((p) => ({ ...p, jumlahDiperiksa: e.target.value }))}
                                                required
                                            />
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Jumlah Good</span>
                                            </div>
                                            <input
                                                type="number"
                                                min={0}
                                                className="input input-bordered"
                                                value={form.jumlahGood}
                                                onChange={(e) => setForm((p) => ({ ...p, jumlahGood: e.target.value }))}
                                                required
                                            />
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Jumlah Not Good</span>
                                            </div>
                                            <input
                                                type="number"
                                                min={0}
                                                className="input input-bordered"
                                                value={form.jumlahNotGood}
                                                onChange={(e) => setForm((p) => ({ ...p, jumlahNotGood: e.target.value }))}
                                                required
                                            />
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">First Pass Yield</span>
                                            </div>
                                            <input
                                                type="number"
                                                min={0}
                                                step={0.01}
                                                className="input input-bordered"
                                                value={form.firstPassYield}
                                                onChange={(e) => setForm((p) => ({ ...p, firstPassYield: e.target.value }))}
                                                required
                                            />
                                        </label>
                                    </div>

                                    {/* IQC */}
                                    <div className="border rounded-lg p-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="font-semibold text-gray-900">IQC</h4>
                                            <div className="tooltip" data-tip="tambah row">
                                                <button
                                                    type="button"
                                                    className="btn btn-xs btn-warning"
                                                    onClick={() => setForm((p) => ({ ...p, iqc: [...p.iqc, newIqc()] }))}
                                                >
                                                    <Plus className="w-3 h-3" />
                                                    Tambah
                                                </button>
                                            </div>
                                        </div>
                                        {/* tabel iqc */}
                                        <div className="mt-3 space-y-3">
                                            {form.iqc.map((i, idx) => (
                                                <div key={idx} className="grid grid-cols-1 md:grid-cols-6 gap-2">
                                                    <input
                                                        className="input input-sm"
                                                        placeholder="Bahan"
                                                        value={i.bahan}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                iqc: p.iqc.map((x, k) => (k === idx ? { ...x, bahan: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Spesifikasi"
                                                        value={i.spesifikasi}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                iqc: p.iqc.map((x, k) => (k === idx ? { ...x, spesifikasi: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        className="input input-bordered input-sm"
                                                        placeholder="Diterima"
                                                        value={i.jumlahDiterima}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                iqc: p.iqc.map((x, k) => (k === idx ? { ...x, jumlahDiterima: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        className="input input-bordered input-sm"
                                                        placeholder="Cek"
                                                        value={i.jumlahCek}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                iqc: p.iqc.map((x, k) => (k === idx ? { ...x, jumlahCek: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Hasil"
                                                        value={i.hasil}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                iqc: p.iqc.map((x, k) => (k === idx ? { ...x, hasil: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <div className="flex gap-2">
                                                        <input
                                                            className="input input-bordered input-sm flex-1"
                                                            placeholder="Catatan"
                                                            value={i.catatan}
                                                            onChange={(e) =>
                                                                setForm((p) => ({
                                                                    ...p,
                                                                    iqc: p.iqc.map((x, k) => (k === idx ? { ...x, catatan: e.target.value } : x)),
                                                                }))
                                                            }
                                                        />
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-ghost text-red-600"
                                                            disabled={form.iqc.length === 1}
                                                            onClick={() => setForm((p) => ({ ...p, iqc: p.iqc.filter((_, k) => k !== idx) }))}
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                    <input
                                                        className="input input-bordered input-sm md:col-span-6"
                                                        placeholder="Tindak Lanjut (opsional)"
                                                        value={i.tindakLanjut}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                iqc: p.iqc.map((x, k) => (k === idx ? { ...x, tindakLanjut: e.target.value } : x)),
                                                            }))
                                                        }
                                                    />
                                                    <div className="divider col-span-6"></div>
                                                </div>
                                            ))}
                                            <div role="alert" className="alert">
                                                <AlertCircle />
                                                <span>Jika ingin menambah row tabel tekan tombol +tambah</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* IPQC */}
                                    <div className="border rounded-lg p-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="font-semibold text-gray-900">IPQC</h4>
                                            <div className="tooltip" data-tip="tambah row">
                                                <button
                                                    type="button"
                                                    className="btn btn-xs btn-warning"
                                                    onClick={() => setForm((p) => ({ ...p, ipqc: [...p.ipqc, newIpqc()] }))}
                                                >
                                                    <Plus className="w-3 h-3" />
                                                    Tambah
                                                </button>
                                            </div>
                                        </div>
                                        {/* tabel ipqc */}
                                        <div className="mt-3 space-y-3">
                                            {form.ipqc.map((i, idx) => (
                                                <div key={idx} className="grid grid-cols-1 md:grid-cols-6 gap-2">
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Tahap Proses"
                                                        value={i.tahapProses}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                ipqc: p.ipqc.map((x, k) => (k === idx ? { ...x, tahapProses: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Parameter"
                                                        value={i.parameter}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                ipqc: p.ipqc.map((x, k) => (k === idx ? { ...x, parameter: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Standar"
                                                        value={i.standar}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                ipqc: p.ipqc.map((x, k) => (k === idx ? { ...x, standar: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Hasil"
                                                        value={i.hasil}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                ipqc: p.ipqc.map((x, k) => (k === idx ? { ...x, hasil: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Status"
                                                        value={i.status}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                ipqc: p.ipqc.map((x, k) => (k === idx ? { ...x, status: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <div className="flex gap-2">
                                                        <input
                                                            className="input input-bordered input-sm flex-1"
                                                            placeholder="Catatan"
                                                            value={i.catatan}
                                                            onChange={(e) =>
                                                                setForm((p) => ({
                                                                    ...p,
                                                                    ipqc: p.ipqc.map((x, k) => (k === idx ? { ...x, catatan: e.target.value } : x)),
                                                                }))
                                                            }
                                                        />
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-ghost text-red-600"
                                                            disabled={form.ipqc.length === 1}
                                                            onClick={() => setForm((p) => ({ ...p, ipqc: p.ipqc.filter((_, k) => k !== idx) }))}
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                    <input
                                                        className="input input-bordered input-sm md:col-span-6"
                                                        placeholder="Tindak Lanjut (opsional)"
                                                        value={i.tindakLanjut}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                ipqc: p.ipqc.map((x, k) => (k === idx ? { ...x, tindakLanjut: e.target.value } : x)),
                                                            }))
                                                        }
                                                    />
                                                    <div className="divider col-span-6"></div>
                                                </div>
                                            ))}
                                            <div role="alert" className="alert">
                                                <AlertCircle />
                                                <span>Jika ingin menambah row tabel tekan tombol +tambah</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* OQC */}
                                    <div className="border rounded-lg p-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="font-semibold text-gray-900">OQC</h4>
                                            <div className="tooltip" data-tip="tambah row">
                                                <button
                                                    type="button"
                                                    className="btn btn-xs btn-warning"
                                                    onClick={() => setForm((p) => ({ ...p, oqc: [...p.oqc, newOqc()] }))}
                                                >
                                                    <Plus className="w-3 h-3" />
                                                    Tambah
                                                </button>
                                            </div>
                                        </div>
                                        {/* tabel oqc */}
                                        <div className="mt-3 space-y-3">
                                            {form.oqc.map((i, idx) => (
                                                <div key={idx} className="grid grid-cols-1 md:grid-cols-6 gap-2">
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Item"
                                                        value={i.item}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                oqc: p.oqc.map((x, k) => (k === idx ? { ...x, item: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Parameter"
                                                        value={i.parameter}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                oqc: p.oqc.map((x, k) => (k === idx ? { ...x, parameter: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Standar"
                                                        value={i.standar}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                oqc: p.oqc.map((x, k) => (k === idx ? { ...x, standar: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Hasil"
                                                        value={i.hasil}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                oqc: p.oqc.map((x, k) => (k === idx ? { ...x, hasil: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm"
                                                        placeholder="Status"
                                                        value={i.status}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                oqc: p.oqc.map((x, k) => (k === idx ? { ...x, status: e.target.value } : x)),
                                                            }))
                                                        }
                                                        required
                                                    />
                                                    <div className="flex gap-2">
                                                        <input
                                                            className="input input-bordered input-sm flex-1"
                                                            placeholder="Catatan"
                                                            value={i.catatan}
                                                            onChange={(e) =>
                                                                setForm((p) => ({
                                                                    ...p,
                                                                    oqc: p.oqc.map((x, k) => (k === idx ? { ...x, catatan: e.target.value } : x)),
                                                                }))
                                                            }
                                                        />
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-ghost text-red-600"
                                                            disabled={form.oqc.length === 1}
                                                            onClick={() => setForm((p) => ({ ...p, oqc: p.oqc.filter((_, k) => k !== idx) }))}
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                    <input
                                                        className="input input-bordered input-sm md:col-span-10"
                                                        placeholder="Tindak Lanjut (opsional)"
                                                        value={i.tindakLanjut}
                                                        onChange={(e) =>
                                                            setForm((p) => ({
                                                                ...p,
                                                                oqc: p.oqc.map((x, k) => (k === idx ? { ...x, tindakLanjut: e.target.value } : x)),
                                                            }))
                                                        }
                                                    />
                                                    <div className="divider divider-screen col-span-6"></div>
                                                </div>
                                            ))}
                                            <div role="alert" className="alert">
                                                <AlertCircle />
                                                <span>Jika ingin menambah row tabel tekan tombol +tambah</span>
                                            </div>
                                        </div>
                                    </div>
                                    {/* action sumbit */}
                                    <div className="modal-action">
                                        <button type="button" className="btn" onClick={() => setIsFormOpen(false)} disabled={saving}>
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

                    {/* Modal Detail */}
                    {detailOpen ? (
                        <div className="modal modal-open">
                            <div className="modal-box max-w-6xl">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <h3 className="font-bold text-lg text-gray-900">Detail Quality Control</h3>
                                        <p className="text-sm text-gray-600">{detailQc?.nomorQc ? `Nomor: ${detailQc.nomorQc}` : ""}</p>
                                    </div>
                                    <button type="button" className="btn btn-sm btn-circle" onClick={closeDetail} disabled={detailLoading}>
                                        <X />
                                    </button>
                                </div>

                                {detailError ? (
                                    <div className="alert alert-error mt-4">
                                        <AlertCircle className="w-5 h-5" />
                                        <span className="text-sm">{detailError}</span>
                                    </div>
                                ) : null}

                                {detailLoading ? (
                                    <div className="flex w-full p-10 flex-col gap-4">
                                        <div className="skeleton h-32 w-full"></div>
                                        <div className="skeleton h-4 w-28"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                        <div className="skeleton h-4 w-full"></div>
                                    </div>
                                ) : detailQc ? (
                                    <div className="mt-4 space-y-4">
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                            <div className="p-3 rounded-lg border bg-white">
                                                <p className="text-xs text-gray-500">Tanggal</p>
                                                <p className="text-sm font-semibold text-gray-900">
                                                    {detailQc?.tanggal ? new Date(detailQc.tanggal).toLocaleDateString("id-ID") : "-"}
                                                </p>
                                            </div>
                                            <div className="p-3 rounded-lg border bg-white">
                                                <p className="text-xs text-gray-500">Produk</p>
                                                <p className="text-sm font-semibold text-gray-900">{detailQc?.produk || "-"}</p>
                                            </div>
                                            <div className="p-3 rounded-lg border bg-white">
                                                <p className="text-xs text-gray-500">Batch</p>
                                                <p className="text-sm font-semibold text-gray-900">{detailQc?.batch || "-"}</p>
                                            </div>
                                            <div className="p-3 rounded-lg border bg-white">
                                                <p className="text-xs text-gray-500">Pemeriksa</p>
                                                <p className="text-sm font-semibold text-gray-900">{detailQc?.pemeriksa || "-"}</p>
                                            </div>
                                            <div className="p-3 rounded-lg border bg-white">
                                                <p className="text-xs text-gray-500">Good / NG</p>
                                                <p className="text-sm font-semibold text-gray-900">
                                                    {(detailQc?.jumlahGood ?? "-") + " / " + (detailQc?.jumlahNotGood ?? "-")}
                                                </p>
                                            </div>
                                            <div className="p-3 rounded-lg border bg-white">
                                                <p className="text-xs text-gray-500">FPY</p>
                                                <p className="text-sm font-semibold text-gray-900">
                                                    {typeof detailQc?.firstPassYield === "number"
                                                        ? detailQc.firstPassYield.toFixed(2)
                                                        : detailQc?.firstPassYield ?? "-"}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="space-y-4">
                                            <div>
                                                <div className="flex items-center justify-between">
                                                    <h4 className="font-semibold text-gray-900">IQC</h4>
                                                    <span className="text-xs text-gray-500">
                                                        {Array.isArray(detailQc?.iqcItems) ? detailQc.iqcItems.length : 0} item
                                                    </span>
                                                </div>
                                                <div className="mt-2 overflow-x-auto border rounded-lg">
                                                    <table className="table table-sm">
                                                        <thead>
                                                            <tr>
                                                                <th>Bahan</th>
                                                                <th>Spesifikasi</th>
                                                                <th>Diterima</th>
                                                                <th>Cek</th>
                                                                <th>Hasil</th>
                                                                <th>Catatan</th>
                                                                <th>Tindak Lanjut</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {Array.isArray(detailQc?.iqcItems) && detailQc.iqcItems.length ? (
                                                                detailQc.iqcItems.map((i, idx) => (
                                                                    <tr key={i?.id ?? `iqc-${idx}`}>
                                                                        <td>{i?.bahan || ""}</td>
                                                                        <td>{i?.spesifikasi || ""}</td>
                                                                        <td>{i?.jumlahDiterima ?? ""}</td>
                                                                        <td>{i?.jumlahCek ?? ""}</td>
                                                                        <td>{i?.hasil || ""}</td>
                                                                        <td>{i?.catatan || ""}</td>
                                                                        <td>{i?.tindakLanjut || ""}</td>
                                                                    </tr>
                                                                ))
                                                            ) : (
                                                                <tr>
                                                                    <td colSpan={7} className="text-center text-sm text-gray-500 py-4">
                                                                        Tidak ada data
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>

                                            <div>
                                                <div className="flex items-center justify-between">
                                                    <h4 className="font-semibold text-gray-900">IPQC</h4>
                                                    <span className="text-xs text-gray-500">
                                                        {Array.isArray(detailQc?.ipqcItems) ? detailQc.ipqcItems.length : 0} item
                                                    </span>
                                                </div>
                                                <div className="mt-2 overflow-x-auto border rounded-lg">
                                                    <table className="table table-sm">
                                                        <thead>
                                                            <tr>
                                                                <th>Tahap</th>
                                                                <th>Parameter</th>
                                                                <th>Standar</th>
                                                                <th>Hasil</th>
                                                                <th>Status</th>
                                                                <th>Catatan</th>
                                                                <th>Tindak Lanjut</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {Array.isArray(detailQc?.ipqcItems) && detailQc.ipqcItems.length ? (
                                                                detailQc.ipqcItems.map((i, idx) => (
                                                                    <tr key={i?.id ?? `ipqc-${idx}`}>
                                                                        <td>{i?.tahapProses || ""}</td>
                                                                        <td>{i?.parameter || ""}</td>
                                                                        <td>{i?.standar || ""}</td>
                                                                        <td>{i?.hasil || ""}</td>
                                                                        <td>{i?.status || ""}</td>
                                                                        <td>{i?.catatan || ""}</td>
                                                                        <td>{i?.tindakLanjut || ""}</td>
                                                                    </tr>
                                                                ))
                                                            ) : (
                                                                <tr>
                                                                    <td colSpan={7} className="text-center text-sm text-gray-500 py-4">
                                                                        Tidak ada data
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>

                                            <div>
                                                <div className="flex items-center justify-between">
                                                    <h4 className="font-semibold text-gray-900">OQC</h4>
                                                    <span className="text-xs text-gray-500">
                                                        {Array.isArray(detailQc?.oqcItems) ? detailQc.oqcItems.length : 0} item
                                                    </span>
                                                </div>
                                                <div className="mt-2 overflow-x-auto border rounded-lg">
                                                    <table className="table table-sm">
                                                        <thead>
                                                            <tr>
                                                                <th>Item</th>
                                                                <th>Parameter</th>
                                                                <th>Standar</th>
                                                                <th>Hasil</th>
                                                                <th>Status</th>
                                                                <th>Catatan</th>
                                                                <th>Tindak Lanjut</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {Array.isArray(detailQc?.oqcItems) && detailQc.oqcItems.length ? (
                                                                detailQc.oqcItems.map((i, idx) => (
                                                                    <tr key={i?.id ?? `oqc-${idx}`}>
                                                                        <td>{i?.item || ""}</td>
                                                                        <td>{i?.parameter || ""}</td>
                                                                        <td>{i?.standar || ""}</td>
                                                                        <td>{i?.hasil || ""}</td>
                                                                        <td>{i?.status || ""}</td>
                                                                        <td>{i?.catatan || ""}</td>
                                                                        <td>{i?.tindakLanjut || ""}</td>
                                                                    </tr>
                                                                ))
                                                            ) : (
                                                                <tr>
                                                                    <td colSpan={7} className="text-center text-sm text-gray-500 py-4">
                                                                        Tidak ada data
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="modal-action">
                                            <button type="button" className="btn" onClick={closeDetail} disabled={detailLoading}>
                                                Tutup
                                            </button>
                                            <button type="button" className="btn btn-secondary" onClick={() => printDetailPdf(detailQc)}>
                                                <Download className="w-4 h-4" />
                                                PDF
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center py-10 text-gray-500">Detail tidak ditemukan</div>
                                )}
                            </div>
                            <div className="modal-backdrop" onClick={closeDetail} />
                        </div>
                    ) : null}
                </main>
            </div>

            <AdminSidebar isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
        </div>
    )
}
