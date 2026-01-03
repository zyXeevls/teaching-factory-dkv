import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { motion } from "framer-motion"
import { AlertCircle, Download, Eye, MessageSquare, RefreshCcw, Trash2 } from "lucide-react"
import AdminSidebar from "@/components/admin/AdminSidebar"
import AdminTopbar from "@/components/admin/AdminTopbar"
import { feedbackAdminService } from "@/services/feedbackAdminService"
import API_CONFIG from "@/config/api"
import * as XLSX from "xlsx"

const fmtDate = (value) => {
    if (!value) return "-"
    try {
        return new Date(value).toLocaleDateString("id-ID")
    } catch {
        return String(value)
    }
}

const avgRating = (f) => {
    const nums = [f?.kualitas, f?.ketepatan, f?.pelayanan, f?.harga, f?.kepuasanUmum]
        .map((v) => (typeof v === "number" ? v : null))
        .filter((v) => v !== null)
    if (!nums.length) return 0
    return nums.reduce((a, b) => a + b, 0) / nums.length
}

const getServerBaseUrl = () => {
    const base = API_CONFIG?.BASE_URL || ""
    return String(base).replace(/\/?api\/?$/, "")
}

const getFeedbackImageUrl = (imageValue) => {
    if (!imageValue) return ""
    const v = String(imageValue).trim()
    if (!v) return ""

    // already a full URL / data url
    if (/^(https?:\/\/|data:)/i.test(v)) return v

    const serverBase = getServerBaseUrl()
    if (!serverBase) return v

    // already absolute path on the API host
    if (v.startsWith("/")) return `${serverBase}${v}`

    // assume it's a filename stored under /public/uploads
    return `${serverBase}/public/uploads/${encodeURIComponent(v)}`
}

export default function FeedbackPelangganDashboard() {
    const { user, logout } = useAuth()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [feedbacks, setFeedbacks] = useState([])

    const [detailOpen, setDetailOpen] = useState(false)
    const [detailLoading, setDetailLoading] = useState(false)
    const [detailError, setDetailError] = useState("")
    const [detailData, setDetailData] = useState(null)
    const [imagePreviewError, setImagePreviewError] = useState(false)

    const [updatingStatusId, setUpdatingStatusId] = useState(null)
    const [page, setPage] = useState(1)
    const pageSize = 10

    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [deleteLoading, setDeleteLoading] = useState(false)

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    const fetchList = async ({ force = false } = {}) => {
        try {
            setLoading(true)
            setError("")
            const data = await feedbackAdminService.list({ force })
            setFeedbacks(data)
        } catch (e) {
            console.error("Error fetching feedback list:", e)
            setFeedbacks([])
            setError(e?.response?.data?.message || e?.message || "Gagal memuat feedback pelanggan")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchList()

    }, [])

    useEffect(() => {
        setPage(1)
    }, [feedbacks.length])

    const stats = useMemo(() => {
        const total = feedbacks.length
        const avgAll = total ? (feedbacks.map(avgRating).reduce((a, b) => a + b, 0) / total).toFixed(2) : "0.00"
        const baru = feedbacks.filter((f) => String(f?.status || "").toLowerCase().includes("baru")).length
        return { total, avgAll, baru }
    }, [feedbacks])

    const openDetail = async (id) => {
        try {
            setDetailOpen(true)
            setDetailLoading(true)
            setDetailError("")
            setDetailData(null)
            setImagePreviewError(false)

            const data = await feedbackAdminService.detail(id)
            setDetailData(data)
        } catch (e) {
            console.error("Error fetching feedback detail:", e)
            setDetailError(e?.response?.data?.message || e?.message || "Gagal memuat detail")
        } finally {
            setDetailLoading(false)
        }
    }

    const handleUpdateStatus = async (id, nextStatus) => {
        try {
            setUpdatingStatusId(id)
            setError("")

            const updated = await feedbackAdminService.updateStatus(id, nextStatus)
            if (!updated) throw new Error("Gagal update status")

            setFeedbacks((prev) => prev.map((f) => (f?.id === id ? { ...f, status: updated.status } : f)))
            setDetailData((prev) => (prev?.id === id ? { ...prev, status: updated.status } : prev))
        } catch (e) {
            console.error("Error updating feedback status:", e)
            setError(e?.response?.data?.message || e?.message || "Gagal mengubah status")
        } finally {
            setUpdatingStatusId(null)
        }
    }

    const handleDelete = async (id) => {
        try {
            setDeleteLoading(true)
            setError("")
            await feedbackAdminService.remove(id)
            await fetchList()
            setDeleteConfirmOpen(false)
            setDeleteTarget(null)
        } catch (e) {
            console.error("Error deleting feedback:", e)
            setError(e?.response?.data?.message || e?.message || "Gagal menghapus feedback pelanggan")
        } finally {
            setDeleteLoading(false)
        }
    }

    const openDeleteConfirm = (feedback) => {
        setError("")
        setDeleteTarget(
            feedback
                ? {
                    id: feedback.id,
                    nomorOrder: feedback?.nomorOrder || "-",
                    nama: feedback?.nama || "-",
                }
                : null
        )
        setDeleteConfirmOpen(true)
    }

    const closeDeleteConfirm = () => {
        if (deleteLoading) return
        setDeleteConfirmOpen(false)
        setDeleteTarget(null)
    }

    useEffect(() => {
        if (!detailOpen) return
        setImagePreviewError(false)
    }, [detailOpen, detailData?.image])

    const exportExcel = () => {
        const rows = feedbacks.map((f) => ({
            ID: f.id,
            NomorOrder: f?.nomorOrder || "",
            Nama: f?.nama || "",
            Produk: f?.produk || "",
            TanggalFeedback: f?.tanggal ? new Date(f.tanggal).toLocaleDateString("id-ID") : "",
            TanggalOrder: f?.tanggalOrder ? new Date(f.tanggalOrder).toLocaleDateString("id-ID") : "",
            TanggalSelesai: f?.tanggalSelesai ? new Date(f.tanggalSelesai).toLocaleDateString("id-ID") : "",
            Kualitas: typeof f?.kualitas === "number" ? f.kualitas : "",
            Ketepatan: typeof f?.ketepatan === "number" ? f.ketepatan : "",
            Pelayanan: typeof f?.pelayanan === "number" ? f.pelayanan : "",
            Harga: typeof f?.harga === "number" ? f.harga : "",
            KepuasanUmum: typeof f?.kepuasanUmum === "number" ? f.kepuasanUmum : "",
            RataRata: avgRating(f).toFixed(2),
            Status: f?.status || "",
            Saran: f?.saran || "",
            Image: f?.image || "",
        }))

        const ws = XLSX.utils.json_to_sheet(rows)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "Feedback")
        XLSX.writeFile(wb, `feedback_pelanggan_${new Date().toISOString().slice(0, 10)}.xlsx`)
    }

    const totalPages = useMemo(() => Math.max(1, Math.ceil(feedbacks.length / pageSize)), [feedbacks.length])

    const pagedFeedbacks = useMemo(() => {
        const start = (page - 1) * pageSize
        return feedbacks.slice(start, start + pageSize)
    }, [feedbacks, page])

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
                {/* TOPBAR */}
                <AdminTopbar
                    user={user}
                    title="Feedback Pelanggan"
                    subtitle={`Selamat datang, ${user?.namaLengkap || ""}`}
                    onLogout={handleLogout}
                >
                    <li>
                        <a href="#profile" className="hover:bg-blue-50 text-gray-700">Profil</a>
                    </li>
                </AdminTopbar>

                {/* content */}
                <main className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 max-w-7xl mx-auto w-full">
                    {error ? (
                        <div className="alert alert-error mb-4">
                            <AlertCircle className="w-5 h-5" />
                            <span className="text-sm">{error}</span>
                        </div>
                    ) : null}

                    {/* card stats */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-6">
                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Total Feedback</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.total}</h3>
                                    </div>
                                    <div className="bg-blue-500 p-4 rounded-full shadow-lg">
                                        <MessageSquare className="w-8 h-8 text-white" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <p className="text-gray-600 text-sm font-medium">Rata-rata Rating</p>
                                <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.avgAll}</h3>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <p className="text-gray-600 text-sm font-medium">Status Baru</p>
                                <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.baru}</h3>
                            </div>
                        </div>
                    </motion.div>

                    {/* card table */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card bg-white shadow-md border border-gray-100 overflow-hidden">
                        <div className="px-4 sm:px-6 pt-4 sm:pt-8 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-base sm:text-lg font-bold text-gray-900">Daftar Feedback</h2>
                                <p className="text-sm text-gray-600">Klik detail untuk melihat rating dan saran</p>
                            </div>
                            <div className="flex gap-2">
                                <button type="button" className="btn btn-success" onClick={exportExcel} disabled={loading || feedbacks.length === 0}>
                                    <Download className="w-4 h-4" />
                                    Excel
                                </button>
                                <div className="tooltip" data-tip="refresh">
                                    <button type="button" className="btn btn-accent" onClick={() => fetchList({ force: true })} disabled={loading}>
                                        <RefreshCcw />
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
                        ) : feedbacks.length === 0 ? (
                            <div className="card-body text-center py-12">
                                <p className="text-gray-500 text-lg">Belum ada feedback</p>
                                <p className="text-gray-500 text-sm mt-1">Menunggu pelanggan mengisi form feedback</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="table table-zebra w-full">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="text-gray-700 font-semibold">Nomor Order</th>
                                            <th className="text-gray-700 font-semibold">Nama</th>
                                            <th className="text-gray-700 font-semibold">Produk</th>
                                            <th className="text-gray-700 font-semibold">Tanggal</th>
                                            <th className="text-gray-700 font-semibold">Rating</th>
                                            <th className="text-gray-700 font-semibold">Status</th>
                                            <th className="text-gray-700 font-semibold text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pagedFeedbacks.map((f) => (
                                            <tr key={f.id} className="hover:bg-blue-50 transition-colors">
                                                <td className="text-gray-900 font-medium">{f?.nomorOrder || "-"}</td>
                                                <td className="text-gray-600">{f?.nama || "-"}</td>
                                                <td className="text-gray-600">{f?.produk || "-"}</td>
                                                <td className="text-gray-600">{fmtDate(f?.tanggal)}</td>
                                                <td className="text-gray-600">{avgRating(f).toFixed(2)}</td>
                                                <td className="text-gray-600">
                                                    <select
                                                        className="select select-bordered select-sm"
                                                        value={String(f?.status || "baru").toLowerCase()}
                                                        disabled={updatingStatusId === f.id}
                                                        onChange={(e) => handleUpdateStatus(f.id, e.target.value)}
                                                    >
                                                        <option value="baru">baru</option>
                                                        <option value="ditanggapi">ditanggapi</option>
                                                    </select>
                                                </td>
                                                <td className="flex justify-end gap-2">
                                                    <div className="flex justify-end gap-2">
                                                        <button type="button" className="btn btn-sm" onClick={() => openDetail(f.id)} title="lihat detail">
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                    <div className="flex justify-end gap-2">
                                                        <button type="button" className="btn btn-sm" onClick={() => openDeleteConfirm(f)} disabled={deleteLoading} title="hapus feedback">
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                {/* paginasi */}
                                <div className="px-4 sm:px-6 py-3 flex items-center justify-between">
                                    <div className="text-sm text-gray-600">
                                        Halaman <b>{page}</b> dari <b>{totalPages}</b>
                                    </div>
                                    <div className="join">
                                        <button className="join-item btn" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                                            Prev
                                        </button>
                                        <button className="join-item btn btn-active">{page}</button>
                                        <button
                                            className="join-item btn"
                                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                            disabled={page >= totalPages}
                                        >
                                            Next
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </motion.div>

                    {/* modal konfirmasi hapus */}
                    <dialog
                        className={`modal ${deleteConfirmOpen ? "modal-open" : ""}`}
                        open={deleteConfirmOpen}
                        onClose={closeDeleteConfirm}
                        onCancel={(e) => {
                            e.preventDefault()
                            closeDeleteConfirm()
                        }}
                    >
                        <div className="modal-box max-w-md bg-white">
                            <h3 className="font-bold text-lg text-gray-900">Hapus Feedback?</h3>
                            <p className="text-sm text-gray-600 mt-2">
                                Feedback nomor order <b>{deleteTarget?.nomorOrder || "-"}</b> dari <b>{deleteTarget?.nama || "-"}</b> akan dihapus permanen.
                            </p>

                            <div className="modal-action">
                                <button type="button" className="btn" onClick={closeDeleteConfirm} disabled={deleteLoading}>
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-error"
                                    onClick={() => handleDelete(deleteTarget?.id)}
                                    disabled={deleteLoading || !deleteTarget?.id}
                                >
                                    {deleteLoading ? "Menghapus..." : "Hapus"}
                                </button>
                            </div>
                        </div>
                        <form method="dialog" className="modal-backdrop">
                            <button onClick={closeDeleteConfirm}>close</button>
                        </form>
                    </dialog>

                    {/* modal detail feedbacl */}
                    <dialog className={`modal ${detailOpen ? "modal-open" : ""}`}>
                        <div className="modal-box max-w-3xl bg-white">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-bold text-lg text-gray-900">Detail Feedback</h3>
                                    <p className="text-sm text-gray-600">{detailData?.nomorOrder || ""}</p>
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
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <p className="text-xs text-gray-500">Nama</p>
                                            <p className="text-sm font-semibold text-gray-900">{detailData?.nama || "-"}</p>
                                        </div>
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <p className="text-xs text-gray-500">Produk</p>
                                            <p className="text-sm font-semibold text-gray-900">{detailData?.produk || "-"}</p>
                                        </div>
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <p className="text-xs text-gray-500">Tanggal Feedback</p>
                                            <p className="text-sm font-semibold text-gray-900">{fmtDate(detailData?.tanggal)}</p>
                                        </div>
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <p className="text-xs text-gray-500">Status</p>
                                            <div className="mt-1">
                                                <select
                                                    className="select select-bordered select-sm"
                                                    value={String(detailData?.status || "baru").toLowerCase()}
                                                    disabled={updatingStatusId === detailData?.id}
                                                    onChange={(e) => handleUpdateStatus(detailData.id, e.target.value)}
                                                >
                                                    <option value="baru">baru</option>
                                                    <option value="ditanggapi">ditanggapi</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-3 rounded-lg border border-gray-200">
                                        <p className="text-xs text-gray-500 mb-2">Rating</p>
                                        <div className="overflow-x-auto">
                                            <table className="table table-sm">
                                                <thead>
                                                    <tr>
                                                        <th>Aspek</th>
                                                        <th>Nilai (1-5)</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <tr><td>Kualitas</td><td>{detailData?.kualitas ?? "-"}</td></tr>
                                                    <tr><td>Ketepatan</td><td>{detailData?.ketepatan ?? "-"}</td></tr>
                                                    <tr><td>Pelayanan</td><td>{detailData?.pelayanan ?? "-"}</td></tr>
                                                    <tr><td>Harga</td><td>{detailData?.harga ?? "-"}</td></tr>
                                                    <tr><td>Kepuasan Umum</td><td>{detailData?.kepuasanUmum ?? "-"}</td></tr>
                                                    <tr><td><b>Rata-rata</b></td><td><b>{avgRating(detailData).toFixed(2)}</b></td></tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    <div className="p-3 rounded-lg border border-gray-200">
                                        <p className="text-xs text-gray-500">Saran</p>
                                        <p className="text-sm text-gray-900 whitespace-pre-wrap">{detailData?.saran || "-"}</p>
                                    </div>

                                    <div className="p-3 rounded-lg border border-gray-200">
                                        <p className="text-xs text-gray-500">Image (opsional)</p>
                                        {detailData?.image ? (
                                            <div className="mt-2">
                                                {!imagePreviewError ? (
                                                    <a
                                                        href={getFeedbackImageUrl(detailData.image)}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="block"
                                                        title="Buka gambar di tab baru"
                                                    >
                                                        <img
                                                            src={getFeedbackImageUrl(detailData.image)}
                                                            alt="Bukti gambar feedback"
                                                            className="w-full max-h-96 object-contain rounded-lg border border-gray-200 bg-gray-50"
                                                            onError={() => setImagePreviewError(true)}
                                                        />
                                                    </a>
                                                ) : (
                                                    <div className="text-sm text-gray-700">
                                                        Preview tidak bisa ditampilkan.
                                                    </div>
                                                )}
                                                <div className="mt-2 text-xs text-gray-600 break-all">
                                                    {detailData.image}
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-sm text-gray-900 whitespace-pre-wrap">-</p>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="py-8 text-center text-gray-500">Tidak ada data</div>
                            )}

                            <div className="modal-action">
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
