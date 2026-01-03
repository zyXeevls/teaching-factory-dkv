import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { motion } from "framer-motion"
import { Menu, LogOut, AlertCircle, FileText, Eye, Download } from "lucide-react"
import AdminSidebar from "@/components/admin/AdminSidebar"
import { jobsheetJawabanService } from "@/services/jobsheetJawabanService"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import * as XLSX from "xlsx"

export default function JobsheetSiswaDashboard() {
    const { user, logout } = useAuth()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [jawabanList, setJawabanList] = useState([])

    const [detailOpen, setDetailOpen] = useState(false)
    const [detailLoading, setDetailLoading] = useState(false)
    const [detailError, setDetailError] = useState("")
    const [detailData, setDetailData] = useState(null) // { jawaban, jobsheet }

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    const fetchList = async () => {
        try {
            setLoading(true)
            setError("")
            const data = await jobsheetJawabanService.list()
            setJawabanList(data)
        } catch (e) {
            console.error("Error fetching jawaban jobsheet:", e)
            setJawabanList([])
            setError(e?.response?.data?.message || e?.message || "Gagal memuat jobsheet siswa")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchList()

    }, [])

    const stats = useMemo(() => {
        const total = jawabanList.length
        const avgScoreArr = jawabanList
            .map((j) => (typeof j?.totalSkorAkhir === "number" ? j.totalSkorAkhir : null))
            .filter((n) => n !== null)
        const avgScore = avgScoreArr.length ? (avgScoreArr.reduce((a, b) => a + b, 0) / avgScoreArr.length).toFixed(2) : "0.00"
        const uniqueSiswa = new Set(jawabanList.map((j) => j?.userId).filter(Boolean)).size
        return { total, avgScore, uniqueSiswa }
    }, [jawabanList])

    const openDetail = async (id) => {
        try {
            setDetailOpen(true)
            setDetailLoading(true)
            setDetailError("")
            setDetailData(null)
            const data = await jobsheetJawabanService.detail(id)
            setDetailData(data)
        } catch (e) {
            console.error("Error fetching detail jawaban jobsheet:", e)
            setDetailError(e?.response?.data?.message || e?.message || "Gagal memuat detail")
        } finally {
            setDetailLoading(false)
        }
    }

    const exportExcel = () => {
        const rows = jawabanList.map((r) => ({
            ID: r.id,
            Siswa: r.namaLengkap,
            Username: r.username,
            Kelas: r.kelas,
            JudulJobsheet: r.judul,
            Jurusan: r.jurusan,
            Periode: r.periode,
            Unit: r.unit,
            TanggalJobsheet: r.tanggal ? new Date(r.tanggal).toLocaleDateString("id-ID") : "",
            Level: r.level ?? "",
            Status: r.status ?? "",
            TotalSkorAkhir: typeof r.totalSkorAkhir === "number" ? r.totalSkorAkhir : "",
        }))

        const ws = XLSX.utils.json_to_sheet(rows)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "JobsheetSiswa")
        XLSX.writeFile(wb, `jobsheet_siswa_${new Date().toISOString().slice(0, 10)}.xlsx`)
    }

    const printDetailPdf = (data) => {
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
            ["Tanggal Jobsheet", (jawaban?.tanggal || jobsheet?.tanggal) ? new Date(jawaban?.tanggal || jobsheet?.tanggal).toLocaleDateString("id-ID") : "-"],
            ["Total Skor Akhir", typeof jawaban?.totalSkorAkhir === "number" ? jawaban.totalSkorAkhir.toFixed(2) : jawaban?.totalSkorAkhir ?? "-"],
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

    const handlePrintFromList = async (id) => {
        try {
            setDetailError("")
            setDetailLoading(true)
            const data = await jobsheetJawabanService.detail(id)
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
                <motion.div initial={{ y: -80 }} animate={{ y: 0 }} className="navbar bg-white shadow-md sticky top-0 z-40 border-b border-gray-200">
                    <div className="flex-1">
                        <label htmlFor="my-drawer-2" className="btn btn-ghost drawer-button lg:hidden">
                            <Menu className="w-6 h-6 text-gray-700" />
                        </label>
                        <div className="px-4">
                            <h1 className="text-2xl font-bold text-gray-900">Jobsheet Siswa</h1>
                            <p className="text-sm text-gray-600">Seluruh jobsheet yang sudah diisi siswa</p>
                        </div>
                    </div>
                    <div className="flex-none gap-4 mr-4">
                        <div className="dropdown dropdown-end">
                            <button className="btn btn-ghost btn-circle avatar">
                                <div className="w-10 rounded-full bg-linear-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold shadow-lg">
                                    {user?.namaLengkap?.charAt(0)?.toUpperCase()}
                                </div>
                            </button>
                            <ul className="dropdown-content menu p-2 shadow bg-white rounded-box w-52 border border-gray-200">
                                <li className="menu-title">
                                    <span className="text-gray-900">{user?.namaLengkap}</span>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="text-red-600 hover:bg-red-50 flex items-center gap-2"
                                    >
                                        <LogOut className="w-4 h-4" />
                                        Logout
                                    </button>
                                </li>
                            </ul>
                        </div>
                    </div>
                </motion.div>

                <main className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 max-w-7xl mx-auto w-full">
                    {error ? (
                        <div className="alert alert-error mb-4">
                            <AlertCircle className="w-5 h-5" />
                            <span className="text-sm">{error}</span>
                        </div>
                    ) : null}

                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-6">
                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Total Pengumpulan</p>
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
                                <p className="text-gray-600 text-sm font-medium">Siswa Mengumpulkan</p>
                                <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.uniqueSiswa}</h3>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <p className="text-gray-600 text-sm font-medium">Rata-rata Skor</p>
                                <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.avgScore}</h3>
                            </div>
                        </div>
                    </motion.div>

                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card bg-white shadow-md border border-gray-100 overflow-hidden">
                        <div className="px-4 sm:px-6 pt-4 sm:pt-6 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-base sm:text-lg font-bold text-gray-900">Daftar Jobsheet Siswa</h2>
                                <p className="text-sm text-gray-600">Klik detail untuk melihat isi refleksi</p>
                            </div>
                            <div className="flex gap-2">
                                <button type="button" className="btn btn-outline" onClick={exportExcel} disabled={loading || jawabanList.length === 0}>
                                    <Download className="w-4 h-4" />
                                    Excel
                                </button>
                                <button type="button" className="btn btn-outline" onClick={fetchList} disabled={loading}>
                                    Refresh
                                </button>
                            </div>
                        </div>

                        {loading ? (
                            <div className="card-body flex items-center justify-center h-64">
                                <span className="loading loading-spinner loading-lg text-blue-500"></span>
                            </div>
                        ) : jawabanList.length === 0 ? (
                            <div className="card-body text-center py-12">
                                <p className="text-gray-500 text-lg">Belum ada pengumpulan jobsheet</p>
                                <p className="text-gray-500 text-sm mt-1">Pastikan backend fitur jawaban jobsheet sudah aktif</p>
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
                                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => openDetail(r.id)}>
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => handlePrintFromList(r.id)} disabled={detailLoading}>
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

                    {detailOpen ? (
                        <div className="modal modal-open">
                            <div className="modal-box max-w-5xl">
                                <h3 className="font-bold text-lg text-gray-900">Detail Jobsheet Siswa</h3>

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
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="p-3 border rounded-lg">
                                                <p className="text-xs text-gray-500">Siswa</p>
                                                <p className="font-semibold text-gray-900">{detailData.jawaban?.namaLengkap || "-"}</p>
                                                <p className="text-sm text-gray-600">{detailData.jawaban?.username || "-"} • {detailData.jawaban?.kelas || "-"}</p>
                                            </div>
                                            <div className="p-3 border rounded-lg">
                                                <p className="text-xs text-gray-500">Jobsheet</p>
                                                <p className="font-semibold text-gray-900">{detailData.jawaban?.judul || detailData.jobsheet?.judul || "-"}</p>
                                                <p className="text-sm text-gray-600">
                                                    {detailData.jawaban?.jurusan || detailData.jobsheet?.jurusan || "-"} • {detailData.jawaban?.unit || detailData.jobsheet?.unit || "-"}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="p-3 border rounded-lg">
                                            <p className="font-semibold text-gray-900 mb-2">Refleksi</p>
                                            <div className="space-y-2">
                                                <div>
                                                    <p className="text-xs text-gray-500">Dipelajari</p>
                                                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{detailData.jawaban?.refleksiDipelajari || "-"}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500">Kendala</p>
                                                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{detailData.jawaban?.refleksiKendala || "-"}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-gray-500">Saran</p>
                                                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{detailData.jawaban?.refleksiSaran || "-"}</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="modal-action">
                                            <button type="button" className="btn btn-outline" onClick={() => printDetailPdf(detailData)}>
                                                <Download className="w-4 h-4" />
                                                Cetak PDF
                                            </button>
                                            <button type="button" className="btn" onClick={() => setDetailOpen(false)}>
                                                Tutup
                                            </button>
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                            <div className="modal-backdrop" onClick={() => setDetailOpen(false)} />
                        </div>
                    ) : null}
                </main>
            </div>

            <AdminSidebar isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
        </div>
    )
}
