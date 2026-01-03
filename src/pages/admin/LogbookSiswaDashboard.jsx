import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { motion } from "framer-motion"
import { AlertCircle, FileText, Eye, Download, Printer, UserCheck, BookCheck, RotateCcw, Search } from "lucide-react"
import AdminSidebar from "@/components/admin/AdminSidebar"
import AdminTopbar from "@/components/admin/AdminTopbar"
import { logbookAdminService } from "@/services/logbookAdminService"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import * as XLSX from "xlsx-js-style"

const formatTanggal = (value) => {
    if (!value) return "-"
    try {
        return new Date(value).toLocaleDateString("id-ID")
    } catch {
        return String(value)
    }
}

const toDateSafe = (value) => {
    if (!value) return null
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d
}

const pad2 = (n) => String(n).padStart(2, "0")

const monthLabelId = (date) => {
    if (!date) return "-"
    const y = date.getFullYear()
    const m = pad2(date.getMonth() + 1)
    return `${y}-${m}`
}

const BORDER_THIN = {
    top: { style: "thin", color: { rgb: "D1D5DB" } },
    bottom: { style: "thin", color: { rgb: "D1D5DB" } },
    left: { style: "thin", color: { rgb: "D1D5DB" } },
    right: { style: "thin", color: { rgb: "D1D5DB" } },
}

const styleCell = (ws, r, c, s) => {
    const addr = XLSX.utils.encode_cell({ r, c })
    if (!ws[addr]) ws[addr] = { t: "s", v: "" }
    ws[addr].s = { ...(ws[addr].s || {}), ...(s || {}) }
}

const normalizeUserKey = (userLike) => {
    if (!userLike) return "-"
    return userLike?.username || userLike?.user?.username || userLike?.userId || userLike?.id || "-"
}

const normalizeStatus = (value) => {
    const raw = value ?? ""
    const normalized = typeof raw === "string" ? raw.trim().toUpperCase() : ""

    if (normalized === "H" || normalized === "HADIR") return "HADIR"
    if (normalized === "I" || normalized === "IZIN") return "IZIN"
    if (normalized === "S" || normalized === "SAKIT") return "SAKIT"
    if (normalized === "A" || normalized === "ALPA" || normalized === "ALFA") return "ALPA"
    return ""
}

const statusFromLogbook = (logbook) => {
    // Backend mengirim `status` berdasarkan KehadiranItem
    const fromBackend = normalizeStatus(logbook?.status ?? logbook?.kehadiranStatus)
    if (fromBackend) return fromBackend

    // fallback (kalau suatu saat backend kirim boolean)
    if (logbook?.hadir) return "HADIR"
    if (logbook?.sakit) return "SAKIT"
    if (logbook?.izin) return "IZIN"
    if (logbook?.alpa) return "ALPA"

    return ""
}

const statusCode = (statusText) => {
    const s = normalizeStatus(statusText)
    if (s === "HADIR") return "H"
    if (s === "SAKIT") return "S"
    if (s === "IZIN") return "I"
    if (s === "ALPA") return "A"
    return ""
}

const statusRank = (statusText) => {
    const s = normalizeStatus(statusText)
    if (s === "HADIR") return 4
    if (s === "SAKIT") return 3
    if (s === "IZIN") return 2
    if (s === "ALPA") return 1
    return 0
}

export default function LogbookSiswaDashboard() {
    const { user, logout } = useAuth()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [logbookList, setLogbookList] = useState([])

    const [detailOpen, setDetailOpen] = useState(false)
    const [detailLoading, setDetailLoading] = useState(false)
    const [detailError, setDetailError] = useState("")
    const [detailData, setDetailData] = useState(null)

    // filter (DaisyUI)
    const [searchSiswa, setSearchSiswa] = useState("")
    const [statusFilter, setStatusFilter] = useState("")
    const [pilihKelas, setPilihKelas] = useState("")

    // pagination 
    const PAGE_SIZE = 10
    const [page, setPage] = useState(1)


    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    const fetchList = async ({ force = false } = {}) => {
        try {
            setLoading(true)
            setError("")
            const data = await logbookAdminService.listAll({ force, ttlMs: 5 * 60 * 1000 })
            setLogbookList(data)
        } catch (e) {
            console.error("Error fetching logbook admin list:", e)
            setLogbookList([])
            setError(e?.response?.data?.message || e?.message || "Gagal memuat logbook siswa")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchList()

    }, [])

    const getRowStatus = (lb) => {
        const fromLogbook = statusFromLogbook(lb)
        return fromLogbook || ""
    }

    //badge kehadiran berdasarkan kehadiranlist di kehadiran kinerja
    const statusBadgeClass = (s) => {
        const normalized = normalizeStatus(s)
        if (normalized === "HADIR") return "badge badge-success"
        if (normalized === "IZIN") return "badge badge-warning"
        if (normalized === "SAKIT") return "badge badge-info"
        if (normalized === "ALPA") return "badge badge-error"
        return "badge"
    }

    // statistik ringkas 
    const stats = useMemo(() => {
        const total = logbookList.length
        const uniqueSiswa = new Set(logbookList.map((l) => l?.userId).filter(Boolean)).size
        const hasilArr = logbookList
            .map((l) => (typeof l?.hasil === "number" ? l.hasil : null))
            .filter((n) => n !== null)
        const avgHasil = hasilArr.length ? (hasilArr.reduce((a, b) => a + b, 0) / hasilArr.length).toFixed(2) : "0.00"
        return { total, uniqueSiswa, avgHasil }
    }, [logbookList])

    // filtered list tabel
    const filteredLogbookList = useMemo(() => {
        const list = Array.isArray(logbookList) ? logbookList : []
        const q = (searchSiswa || "").trim().toLowerCase()
        const statusWanted = (statusFilter || "").trim().toUpperCase()
        const kelasWanted = (pilihKelas || "").trim().toUpperCase()

        return list.filter((lb) => {
            const siswaNama = (lb?.user?.namaLengkap || "").toLowerCase()
            const siswaUsername = (lb?.user?.username || "").toLowerCase()
            const siswaNisn = (lb?.user?.nisn || "").toLowerCase()

            const matchesSearch =
                !q ||
                siswaNama.includes(q) ||
                siswaUsername.includes(q) ||
                siswaNisn.includes(q)

            if (!matchesSearch) return false

            if (statusWanted) {
                const rowStatus = normalizeStatus(getRowStatus(lb))
                if (statusWanted === "TANPA_STATUS") {
                    if (rowStatus) return false
                } else if (rowStatus !== statusWanted) {
                    return false
                }
            }

            if (kelasWanted) {
                const rowKelas = String(lb?.user?.kelas || "")
                    .trim()
                    .toUpperCase()
                if (rowKelas !== kelasWanted) return false
            }

            return true
        })
    }, [logbookList, searchSiswa, statusFilter, pilihKelas])

    useEffect(() => {
        setPage(1)
    }, [searchSiswa, statusFilter, pilihKelas])

    const totalPages = useMemo(() => {
        return Math.max(1, Math.ceil(filteredLogbookList.length / PAGE_SIZE))
    }, [filteredLogbookList.length, PAGE_SIZE])

    useEffect(() => {
        if (page > totalPages) setPage(totalPages)
    }, [page, totalPages])

    const currentPage = Math.min(Math.max(1, page), totalPages)

    const pagedLogbookList = useMemo(() => {
        const start = (currentPage - 1) * PAGE_SIZE
        return filteredLogbookList.slice(start, start + PAGE_SIZE)
    }, [filteredLogbookList, currentPage, PAGE_SIZE])

    const pageItems = useMemo(() => {
        const items = []
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i += 1) items.push(i)
            return items
        }

        const add = (v) => items.push(v)
        const ellipsis = () => {
            if (items[items.length - 1] !== "…") items.push("…")
        }

        add(1)

        const start = Math.max(2, currentPage - 1)
        const end = Math.min(totalPages - 1, currentPage + 1)

        if (start > 2) ellipsis()
        for (let i = start; i <= end; i += 1) add(i)
        if (end < totalPages - 1) ellipsis()

        add(totalPages)
        return items
    }, [currentPage, totalPages])

    //handle buka detail logbook
    const openDetail = async (id) => {
        try {
            setDetailOpen(true)
            setDetailLoading(true)
            setDetailError("")
            setDetailData(null)

            const data = await logbookAdminService.detail(id)
            setDetailData(data)
        } catch (e) {
            console.error("Error fetching logbook detail:", e)
            setDetailError(e?.response?.data?.message || e?.message || "Gagal memuat detail")
        } finally {
            setDetailLoading(false)
        }
    }

    //function export ke excel rekap bulanan kehadiran
    const exportExcel = async () => {
        const items = Array.isArray(logbookList) ? logbookList : []
        const dated = items
            .map((r) => ({ r, d: toDateSafe(r?.tanggal) }))
            .filter((x) => x.d)

        const latest = dated.reduce((acc, x) => (!acc || x.d > acc ? x.d : acc), null)
        const refDate = latest || new Date()
        const targetYear = refDate.getFullYear()
        const targetMonth = refDate.getMonth() // 0-based
        const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate()
        const monthLabel = monthLabelId(new Date(targetYear, targetMonth, 1))

        const inMonth = dated.filter((x) => x.d.getFullYear() === targetYear && x.d.getMonth() === targetMonth)

        const byUser = new Map()
        for (const { r, d } of inMonth) {
            const key = normalizeUserKey(r)
            if (!byUser.has(key)) {
                byUser.set(key, {
                    meta: {
                        siswa: r?.user?.namaLengkap || "",
                        username: r?.user?.username || "",
                        nisn: r?.user?.nisn || "",
                        kelas: r?.user?.kelas || "",
                    },
                    days: new Set(),
                    logbookByDay: new Map(),
                })
            }

            const entry = byUser.get(key)
            const day = d.getDate()
            entry.days.add(day)

            const lbStatus = statusCode(statusFromLogbook(r))
            if (lbStatus) {
                const prev = entry.logbookByDay.get(day)
                if (statusRank(lbStatus) > statusRank(prev)) entry.logbookByDay.set(day, lbStatus)
            }
        }

        const header = [
            "Siswa",
            "Username",
            "NISN",
            "Kelas",
            "Bulan",
            ...Array.from({ length: daysInMonth }, (_, i) => pad2(i + 1)),
            "Total H",
            "Total S",
            "Total I",
            "Total A",
        ]

        const colCount = header.length
        const title = "REKAP ABSENSI LOGBOOK SISWA"
        const subtitle = `Bulan: ${monthLabel}`

        const body = Array.from(byUser.entries())
            .sort((a, b) => (a?.[1]?.meta?.siswa || "").localeCompare(b?.[1]?.meta?.siswa || "", "id-ID"))
            .map(([, { meta, days, logbookByDay }]) => {
                const row = [meta.siswa, meta.username, meta.nisn, meta.kelas, monthLabel]
                let totalH = 0
                let totalS = 0
                let totalI = 0
                let totalA = 0
                for (let day = 1; day <= daysInMonth; day += 1) {
                    const date = new Date(targetYear, targetMonth, day)
                    const isWeekend = date.getDay() === 0 || date.getDay() === 6

                    // status prioritas: status logbook -> ada logbook(H) -> weekend -> alfa
                    const fromLogbookStatus = logbookByDay?.get(day) || ""
                    const fromLogbookPresence = days.has(day) ? "H" : ""
                    const status = fromLogbookStatus || fromLogbookPresence || (isWeekend ? "-" : "A")

                    if (status === "H") totalH += 1
                    else if (status === "S") totalS += 1
                    else if (status === "I") totalI += 1
                    else if (status === "A") totalA += 1

                    row.push(status)
                }
                row.push(totalH)
                row.push(totalS)
                row.push(totalI)
                row.push(totalA)
                return row
            })

        const legend = "Keterangan: H = Hadir, S = Sakit, I = Izin, A = Alfa, - = Libur (Sabtu/Minggu). Prioritas status: Status Logbook > ada logbook(H) > libur > alfa."

        const aoa = [
            Array.from({ length: colCount }, (_, i) => (i === 0 ? title : "")),
            Array.from({ length: colCount }, (_, i) => (i === 0 ? subtitle : "")),
            header,
            ...body,
            Array.from({ length: colCount }, (_, i) => (i === 0 ? legend : "")),
        ]

        const ws = XLSX.utils.aoa_to_sheet(aoa)
        ws["!merges"] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
            { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
            { s: { r: aoa.length - 1, c: 0 }, e: { r: aoa.length - 1, c: colCount - 1 } },
        ]

        const weekendCols = new Set()
        for (let day = 1; day <= daysInMonth; day += 1) {
            const date = new Date(targetYear, targetMonth, day)
            const isWeekend = date.getDay() === 0 || date.getDay() === 6
            if (isWeekend) weekendCols.add(5 + (day - 1))
        }

        const titleStyle = {
            font: { bold: true, sz: 14, color: { rgb: "111827" } },
            alignment: { horizontal: "center", vertical: "center" },
        }

        const subtitleStyle = {
            font: { bold: true, sz: 11, color: { rgb: "374151" } },
            alignment: { horizontal: "center", vertical: "center" },
        }

        const headerStyleBase = {
            font: { bold: true, sz: 10, color: { rgb: "111827" } },
            alignment: { horizontal: "center", vertical: "center", wrapText: true },
            fill: { patternType: "solid", fgColor: { rgb: "F3F4F6" } },
            border: BORDER_THIN,
        }

        const headerWeekendStyle = {
            ...headerStyleBase,
            fill: { patternType: "solid", fgColor: { rgb: "E5E7EB" } },
        }

        const metaStyle = {
            font: { sz: 10, color: { rgb: "111827" } },
            alignment: { horizontal: "left", vertical: "center", wrapText: true },
            border: BORDER_THIN,
        }

        const statusStyle = (value, isWeekend) => {
            const base = {
                font: { bold: true, sz: 10, color: { rgb: "111827" } },
                alignment: { horizontal: "center", vertical: "center" },
                border: BORDER_THIN,
            }

            if (value === "H") {
                return { ...base, fill: { patternType: "solid", fgColor: { rgb: "DCFCE7" } } }
            }
            if (value === "A") {
                return { ...base, fill: { patternType: "solid", fgColor: { rgb: "FEE2E2" } } }
            }
            if (value === "I") {
                return { ...base, fill: { patternType: "solid", fgColor: { rgb: "FEF9C3" } } }
            }
            if (value === "S") {
                return { ...base, fill: { patternType: "solid", fgColor: { rgb: "DBEAFE" } } }
            }
            if (value === "-") {
                return { ...base, fill: { patternType: "solid", fgColor: { rgb: "F3F4F6" } } }
            }
            if (isWeekend) {
                return { ...base, fill: { patternType: "solid", fgColor: { rgb: "E5E7EB" } } }
            }
            return base
        }

        const totalStyle = {
            font: { bold: true, sz: 10, color: { rgb: "111827" } },
            alignment: { horizontal: "center", vertical: "center" },
            fill: { patternType: "solid", fgColor: { rgb: "EFF6FF" } },
            border: BORDER_THIN,
        }

        // row heights
        ws["!rows"] = [
            { hpt: 22 },
            { hpt: 18 },
            { hpt: 18 },
            ...Array.from({ length: body.length }, () => ({ hpt: 16 })),
            { hpt: 18 },
        ]

        // column widths
        ws["!cols"] = [
            { wch: 26 }, // Siswa
            { wch: 16 }, // Username
            { wch: 14 }, // NISN
            { wch: 12 }, // Kelas
            { wch: 10 }, // Bulan
            ...Array.from({ length: daysInMonth }, () => ({ wch: 4 })),
            { wch: 8 }, // Total H
            { wch: 8 }, // Total S
            { wch: 8 }, // Total I
            { wch: 8 }, // Total A
        ]

        // freeze header (title+subtitle+header) and meta columns
        ws["!sheetViews"] = [
            {
                state: "frozen",
                xSplit: 5,
                ySplit: 3,
                topLeftCell: "F4",
                activePane: "bottomRight",
            },
        ]

        // style title + subtitle rows
        for (let c = 0; c < colCount; c += 1) {
            styleCell(ws, 0, c, titleStyle)
            styleCell(ws, 1, c, subtitleStyle)
        }

        // style header row (row 2)
        for (let c = 0; c < colCount; c += 1) {
            const isWeekendCol = weekendCols.has(c)
            styleCell(ws, 2, c, isWeekendCol ? headerWeekendStyle : headerStyleBase)
        }

        // style data rows
        const dataStartRow = 3
        for (let r = 0; r < body.length; r += 1) {
            const sheetRow = dataStartRow + r
            // meta cols
            for (let c = 0; c < 5; c += 1) styleCell(ws, sheetRow, c, metaStyle)
            // day cols
            for (let day = 1; day <= daysInMonth; day += 1) {
                const c = 5 + (day - 1)
                const value = body[r]?.[c] // matches aoa index
                const isWeekendCol = weekendCols.has(c)
                styleCell(ws, sheetRow, c, statusStyle(value, isWeekendCol))
            }
            // totals
            styleCell(ws, sheetRow, colCount - 4, totalStyle)
            styleCell(ws, sheetRow, colCount - 3, totalStyle)
            styleCell(ws, sheetRow, colCount - 2, totalStyle)
            styleCell(ws, sheetRow, colCount - 1, totalStyle)
        }

        // style legend row
        const legendRow = aoa.length - 1
        for (let c = 0; c < colCount; c += 1) {
            styleCell(ws, legendRow, c, {
                font: { italic: true, sz: 9, color: { rgb: "374151" } },
                alignment: { horizontal: "left", vertical: "center", wrapText: true },
            })
        }

        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "RekapBulanan")
        XLSX.writeFile(wb, `logbook_rekap_${monthLabel}_${new Date().toISOString().slice(0, 10)}.xlsx`)
    }

    //function print detail logbook ke pdf
    const printDetailPdf = (logbook) => {
        const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" })
        doc.setFontSize(14)
        doc.text("Detail Logbook Siswa", 40, 40)

        doc.setFontSize(10)
        doc.text(`Export: ${new Date().toLocaleString("id-ID")}`, 40, 58)

        const meta = [
            ["Siswa", `${logbook?.user?.namaLengkap || "-"} (${logbook?.user?.username || "-"})`],
            ["Kelas", logbook?.user?.kelas || "-"],
            ["NISN", logbook?.user?.nisn || "-"],
            ["Tanggal", formatTanggal(logbook?.tanggal)],
            ["Blok", logbook?.blok || "-"],
            ["Pembimbing", logbook?.pembimbing || "-"],
            ["Hasil", typeof logbook?.hasil === "number" ? String(logbook.hasil) : logbook?.hasil ?? "-"],
        ]

        autoTable(doc, {
            startY: 75,
            head: [["Field", "Value"]],
            body: meta,
            styles: { fontSize: 9 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
        })

        let y = (doc.lastAutoTable?.finalY || 75) + 16

        const sections = [
            ["Aktivitas", logbook?.aktivitas || "-"],
            ["Kendala", logbook?.kendala || "-"],
            ["Tindak Lanjut", logbook?.tindakLanjut || "-"],
        ]

        autoTable(doc, {
            startY: y,
            head: [["Bagian", "Isi"]],
            body: sections,
            styles: { fontSize: 9, cellWidth: "wrap" },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
            columnStyles: {
                0: { cellWidth: 120 },
                1: { cellWidth: 380 },
            },
        })

        doc.save(`logbook_${logbook?.user?.username || logbook?.userId || "detail"}_${new Date().toISOString().slice(0, 10)}.pdf`)
    }

    //function pdf dari tabel list logbook
    const handlePrintFromList = async (id) => {
        try {
            setDetailError("")
            setDetailLoading(true)
            const data = await logbookAdminService.detail(id)
            if (!data) throw new Error("Detail tidak ditemukan")
            printDetailPdf(data)
        } catch (e) {
            setError(e?.response?.data?.message || e?.message || "Gagal cetak PDF")
        } finally {
            setDetailLoading(false)
        }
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
                    title="Logbook Harian Siswa"
                    subtitle={`Selamat datang, ${user?.namaLengkap || ""}`}
                    onLogout={handleLogout}
                >
                    <li>
                        <a href="#profile" className="hover:bg-blue-50 text-gray-700">Profil</a>
                    </li>
                </AdminTopbar>

                {/* main content  */}
                <main className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 max-w-7xl mx-auto w-full">
                    {error ? (
                        <div className="alert alert-error mb-4">
                            <AlertCircle className="w-5 h-5" />
                            <span className="text-sm">{error}</span>
                        </div>
                    ) : null}

                    {/* card statistik */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-6">
                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Total Logbook</p>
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
                                        <p className="text-gray-600 text-sm font-medium">Siswa Mengisi</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.uniqueSiswa}</h3>
                                    </div>
                                    <div className="bg-emerald-500 p-4 rounded-full shadow-lg">
                                        <UserCheck className="w-8 h-8 text-white" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Rata-rata Hasil</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.avgHasil}</h3>
                                    </div>
                                    <div className="bg-violet-500 p-4 rounded-full shadow-lg">
                                        <BookCheck className="w-8 h-8 text-white" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* daftar list logbook tabel */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card bg-white shadow-md border border-gray-100 overflow-hidden">
                        <div className="px-4 sm:px-6 pt-4 sm:pt-8 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-base sm:text-lg font-bold text-gray-900">Daftar Logbook Siswa</h2>
                                <p className="text-sm text-gray-600">Klik detail untuk melihat isi lengkap</p>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                                <label className="input input-validator flex items-center gap-2 bg-white">
                                    <Search className="w-5 h-5" />
                                    <input
                                        type="text"
                                        className="grow"
                                        placeholder="Cari siswa"
                                        value={searchSiswa}
                                        onChange={(e) => setSearchSiswa(e.target.value)}
                                    />
                                </label>

                                <select
                                    className="select bg-white w-26"
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                >
                                    <option value="">SEMUA</option>
                                    <option value="HADIR">HADIR</option>
                                    <option value="IZIN">IZIN</option>
                                    <option value="SAKIT">SAKIT</option>
                                    <option value="ALPA">ALPA</option>
                                </select>

                                <select
                                    className="select bg-white w-26"
                                    value={pilihKelas}
                                    onChange={(e) => setPilihKelas(e.target.value)}
                                >
                                    <option value="">KELAS</option>
                                    <option value="XI DKV 1">XI DKV 1</option>
                                    <option value="XI DKV 2">XI DKV 2</option>
                                </select>

                                <div className="tooltip" data-tip="export kehadiran siswa">
                                    <button type="button" className="btn btn-success" onClick={exportExcel} disabled={loading || logbookList.length === 0}>
                                        <Download className="w-4 h-4" />
                                        Excel
                                    </button>
                                </div>
                                <div className="tooltip" data-tip="refresh">
                                    <button type="button" className="btn btn-accent" onClick={() => fetchList({ force: true })} disabled={loading}>
                                        <RotateCcw className="w-4 h-4 " />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex w-full p-10 flex-col gap-4">
                                <div className="skeleton h-4 w-28"></div>
                                <div className="skeleton h-4 w-full"></div>
                                <div className="skeleton h-4 w-full"></div>
                            </div>
                        ) : logbookList.length === 0 ? (
                            <div className="card-body text-center py-12">
                                <p className="text-gray-500 text-lg">Belum ada logbook</p>
                                <p className="text-gray-500 text-sm mt-1">Pastikan siswa sudah membuat logbook harian</p>
                            </div>
                        ) : filteredLogbookList.length === 0 ? (
                            <div className="card-body text-center py-12">
                                <p className="text-gray-500 text-lg">Data tidak ditemukan</p>
                                <p className="text-gray-500 text-sm mt-1">Coba ubah pencarian atau filter status</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="table table-zebra w-full">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="text-gray-700 font-semibold">Tanggal</th>
                                            <th className="text-gray-700 font-semibold">Status</th>
                                            <th className="text-gray-700 font-semibold">Siswa</th>
                                            <th className="text-gray-700 font-semibold">Kelas</th>
                                            <th className="text-gray-700 font-semibold">Blok</th>
                                            <th className="text-gray-700 font-semibold">Pembimbing</th>
                                            <th className="text-gray-700 font-semibold">Hasil</th>
                                            <th className="text-gray-700 font-semibold text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pagedLogbookList.map((lb) => (
                                            <tr key={lb.id} className="hover:bg-blue-50 transition-colors">
                                                <td className="text-gray-600">{formatTanggal(lb?.tanggal)}</td>
                                                <td className="text-gray-600">
                                                    <span className={statusBadgeClass(getRowStatus(lb))}>{getRowStatus(lb)}</span>
                                                </td>
                                                <td className="text-gray-900 font-medium">{lb?.user?.namaLengkap || "-"}</td>
                                                <td className="text-gray-600">{lb?.user?.kelas || "-"}</td>
                                                <td className="text-gray-600">{lb?.blok || "-"}</td>
                                                <td className="text-gray-600">{lb?.pembimbing || "-"}</td>
                                                <td className="text-gray-600">{typeof lb?.hasil === "number" ? lb.hasil : lb?.hasil ?? "-"}</td>
                                                <td>
                                                    <div className="flex justify-end gap-2">
                                                        <button type="button" className="btn btn-xs" onClick={() => openDetail(lb.id)} title="Lihat Detail">
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-xs"
                                                            onClick={() => handlePrintFromList(lb.id)}
                                                            title="Cetak PDF"
                                                            disabled={detailLoading}
                                                        >
                                                            <Printer className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                <div className="flex flex-col sm:flex-row items-center justify-between gap-2 p-4">
                                    <div className="text-sm text-gray-600">
                                        Halaman <span className="font-semibold">{currentPage}</span> / {totalPages}
                                    </div>
                                    <div className="join">
                                        <button
                                            type="button"
                                            className="btn btn-sm join-item"
                                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                                            disabled={currentPage === 1}
                                        >
                                            «
                                        </button>

                                        {pageItems.map((it, idx) =>
                                            it === "…" ? (
                                                <button key={`ellipsis-${idx}`} type="button" className="btn btn-sm join-item" disabled>
                                                    …
                                                </button>
                                            ) : (
                                                <button
                                                    key={it}
                                                    type="button"
                                                    className={`btn btn-sm join-item ${it === currentPage ? "btn-active" : ""}`}
                                                    onClick={() => setPage(it)}
                                                >
                                                    {it}
                                                </button>
                                            )
                                        )}

                                        <button
                                            type="button"
                                            className="btn btn-sm join-item"
                                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                            disabled={currentPage === totalPages}
                                        >
                                            »
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </motion.div>

                    {/* MODAL DETAIL LOGBOOK */}
                    <dialog className={`modal ${detailOpen ? "modal-open" : ""}`}>
                        <div className="modal-box max-w-3xl bg-white">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-bold text-lg text-gray-900">Detail Logbook</h3>
                                    <p className="text-sm font-bold text-gray-600">{detailData?.user?.namaLengkap || ""}</p>
                                    <p className="text-sm text-gray-600">{detailData?.user?.kelas}</p>
                                </div>
                                <button className="btn btn-sm btn-circle" onClick={() => setDetailOpen(false)}>
                                    ✕
                                </button>
                            </div>

                            {detailError ? (
                                <div className="alert alert-error mt-4">
                                    <AlertCircle className="w-5 h-5" />
                                    <span className="text-sm">{detailError}</span>
                                </div>
                            ) : null}

                            {detailLoading ? (
                                <div className="py-10 flex items-center justify-center">
                                    <span className="loading loading-spinner loading-lg text-blue-500"></span>
                                </div>
                            ) : detailData ? (
                                <div className="mt-4 space-y-4">
                                    <div className="card grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div className="card-body bg-base-200 rounded-lg p-3">
                                            <p className="text-xs text-gray-500">Tanggal</p>
                                            <p className="text-sm font-semibold text-gray-900">{formatTanggal(detailData?.tanggal)}</p>
                                        </div>
                                        <div className="card-body bg-base-200 rounded-lg p-3">
                                            <p className="text-xs text-gray-500">Status</p>
                                            <p className="text-sm font-semibold text-gray-900">{detailData?.status || "-"}</p>
                                        </div>
                                        <div className="card-body bg-base-200 rounded-lg p-3">
                                            <p className="text-xs text-gray-500">Hasil</p>
                                            <p className="text-sm font-semibold text-gray-900">{typeof detailData?.hasil === "number" ? detailData.hasil : detailData?.hasil ?? "-"}</p>
                                        </div>
                                        <div className="card-body bg-base-200 rounded-lg p-3 col-span-1">
                                            <p className="text-xs text-gray-500">Blok</p>
                                            <p className="text-sm font-semibold text-gray-900">{detailData?.blok || "-"}</p>
                                        </div>
                                        <div className="card-body bg-base-200 rounded-lg p-3 col-span-2">
                                            <p className="text-xs text-gray-500">Pembimbing</p>
                                            <p className="text-sm font-semibold text-gray-900">{detailData?.pembimbing || "-"}</p>
                                        </div>
                                    </div>

                                    <div className="p-3 rounded-lg border border-gray-200">
                                        <p className="text-xs text-gray-500">Aktivitas</p>
                                        <p className="text-sm text-gray-900 whitespace-pre-wrap">{detailData?.aktivitas || "-"}</p>
                                    </div>

                                    <div className="p-3 rounded-lg border border-gray-200">
                                        <p className="text-xs text-gray-500">Kendala</p>
                                        <p className="text-sm text-gray-900 whitespace-pre-wrap">{detailData?.kendala || "-"}</p>
                                    </div>

                                    <div className="p-3 rounded-lg border border-gray-200">
                                        <p className="text-xs text-gray-500">Tindak Lanjut</p>
                                        <p className="text-sm text-gray-900 whitespace-pre-wrap">{detailData?.tindakLanjut || "-"}</p>
                                    </div>
                                </div>
                            ) : (
                                <div className="py-8 text-center text-gray-500">Tidak ada data</div>
                            )}

                            <div className="modal-action">
                                {detailData ? (
                                    <button type="button" className="btn btn-outline" onClick={() => printDetailPdf(detailData)} disabled={detailLoading}>
                                        <FileText className="w-4 h-4" />
                                        Cetak PDF
                                    </button>
                                ) : null}
                                <button className="btn btn-primary" onClick={() => setDetailOpen(false)}>
                                    Tutup
                                </button>
                            </div>
                        </div>
                        <form method="dialog" className="modal-backdrop">
                            <button onClick={() => setDetailOpen(false)}>close</button>
                        </form>
                    </dialog>
                </main>
            </div>

            <AdminSidebar isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
        </div>
    )
}
