import { useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import { Plus, Pencil, Trash2, AlertCircle } from "lucide-react"
import { Bar } from "react-chartjs-2"
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from "chart.js"
import StudentBottomNav from "@/components/siswa/SiswaBottomNav"
import { logbookSiswaService } from "@/services/logbookSiswaService"
import { useAuth } from "@/context/AuthContext"

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

// eslint in this repo sometimes doesn't detect JSX member usage
void motion

const isoToInputDate = (iso) => {
    if (!iso) return ""
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ""
    return d.toISOString().slice(0, 10)
}

const inputDateToDdmmyyyy = (yyyyMmDd) => {
    if (!yyyyMmDd) return ""
    const [y, m, d] = String(yyyyMmDd).split("-")
    if (!y || !m || !d) return ""
    return `${d}-${m}-${y}`
}

const formatTanggal = (iso) => {
    if (!iso) return "-"
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return "-"
    return d.toLocaleDateString("id-ID", { day: "2-digit", month: "2-digit", year: "numeric" })
}

export default function StudentLogbookPage() {
    const { user } = useAuth()

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [items, setItems] = useState([])

    const CACHE_TTL_MS = 5 * 60 * 1000
    const cacheKey = useMemo(() => {
        const id = user?.id
        const username = user?.username
        if (!id && !username) return ""
        return `logbookSiswaCache:${id || username}`
    }, [user?.id, user?.username])

    const loadCache = () => {
        if (!cacheKey) return { hit: false, fresh: false }
        try {
            const raw = sessionStorage.getItem(cacheKey)
            if (!raw) return { hit: false, fresh: false }
            const parsed = JSON.parse(raw)
            const ts = Number(parsed?.ts || 0)
            const fresh = ts > 0 && Date.now() - ts < CACHE_TTL_MS
            const cachedItems = parsed?.data?.items

            if (Array.isArray(cachedItems)) {
                setItems(cachedItems)
                setError("")
                setLoading(false)
                return { hit: true, fresh }
            }

            return { hit: false, fresh: false }
        } catch {
            return { hit: false, fresh: false }
        }
    }

    const saveCache = (nextItems) => {
        if (!cacheKey) return
        try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: { items: nextItems } }))
        } catch {
            // ignore quota / JSON errors
        }
    }

    const [page, setPage] = useState(1)
    const pageSize = 5

    const [formOpen, setFormOpen] = useState(false)
    const [saving, setSaving] = useState(false)
    const [formError, setFormError] = useState("")
    const [editing, setEditing] = useState(null)

    const [confirmOpen, setConfirmOpen] = useState(false)
    const [deleteTarget, setDeleteTarget] = useState(null)
    const [deleting, setDeleting] = useState(false)

    const [form, setForm] = useState({
        blok: "",
        pembimbing: "",
        tanggalInput: "",
        aktivitas: "",
        hasil: "",
        kendala: "",
        tindakLanjut: "",
    })

    const fetchMine = async ({ showLoading } = { showLoading: true }) => {
        try {
            if (showLoading) setLoading(true)
            setError("")
            const data = await logbookSiswaService.listMine()
            const nextItems = Array.isArray(data) ? data : []
            setItems(nextItems)
            saveCache(nextItems)
        } catch (e) {
            setError(e?.response?.data?.message || e?.message || "Gagal memuat logbook")
        } finally {
            if (showLoading) setLoading(false)
        }
    }

    useEffect(() => {
        const { hit, fresh } = loadCache()
        if (fresh) return
        fetchMine({ showLoading: !hit })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cacheKey])

    const sortedItems = useMemo(() => {
        const list = Array.isArray(items) ? [...items] : []
        list.sort((a, b) => {
            const ta = a?.tanggal ? new Date(a.tanggal).getTime() : 0
            const tb = b?.tanggal ? new Date(b.tanggal).getTime() : 0
            return tb - ta
        })
        return list
    }, [items])

    const totalPages = useMemo(() => Math.max(1, Math.ceil(sortedItems.length / pageSize)), [sortedItems.length])

    useEffect(() => {
        setPage((p) => Math.min(Math.max(1, p), totalPages))
    }, [totalPages])

    const pagedItems = useMemo(() => {
        const start = (page - 1) * pageSize
        return sortedItems.slice(start, start + pageSize)
    }, [sortedItems, page])

    const chartOptions = useMemo(
        () => ({
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { precision: 0 },
                },
            },
        }),
        []
    )

    const logbook7dChartData = useMemo(() => {
        const now = new Date()
        now.setHours(0, 0, 0, 0)

        const days = Array.from({ length: 7 }, (_, idx) => {
            const d = new Date(now)
            d.setDate(d.getDate() - (6 - idx))
            return d
        })

        const labels = days.map((d) =>
            d.toLocaleDateString("id-ID", {
                weekday: "short",
                day: "2-digit",
                month: "2-digit",
            })
        )

        const values = days.map((d) => {
            const start = new Date(d)
            start.setHours(0, 0, 0, 0)
            const end = new Date(d)
            end.setHours(23, 59, 59, 999)

            return sortedItems.filter((lb) => {
                const t = lb?.tanggal ? new Date(lb.tanggal) : null
                return t && t >= start && t <= end
            }).length
        })

        return {
            labels,
            datasets: [
                {
                    label: "Logbook",
                    data: values,
                    backgroundColor: "rgba(59, 130, 246, 0.25)",
                    borderColor: "#3b82f6",
                    borderWidth: 2,
                    borderRadius: 8,
                },
            ],
        }
    }, [sortedItems])

    const openCreate = () => {
        setEditing(null)
        setFormError("")
        setForm({
            blok: "",
            pembimbing: "",
            tanggalInput: "",
            aktivitas: "",
            hasil: "",
            kendala: "",
            tindakLanjut: "",
        })
        setFormOpen(true)
    }

    const openEdit = (lb) => {
        setEditing(lb)
        setFormError("")
        setForm({
            blok: lb?.blok || "",
            pembimbing: lb?.pembimbing || "",
            tanggalInput: isoToInputDate(lb?.tanggal),
            aktivitas: lb?.aktivitas || "",
            hasil: lb?.hasil ?? "",
            kendala: lb?.kendala || "",
            tindakLanjut: lb?.tindakLanjut || "",
        })
        setFormOpen(true)
    }

    const openDelete = (lb) => {
        setDeleteTarget(lb)
        setConfirmOpen(true)
    }

    const parseZodErrors = (err) => {
        const apiErrors = err?.response?.data?.errors
        if (Array.isArray(apiErrors) && apiErrors.length > 0) {
            return apiErrors.map((x) => x?.message).filter(Boolean).join("\n")
        }
        return err?.response?.data?.message || err?.message || "Terjadi kesalahan"
    }

    const handleSubmit = async (e) => {
        e?.preventDefault?.()
        try {
            setSaving(true)
            setFormError("")

            const payload = {
                blok: form.blok,
                pembimbing: form.pembimbing,
                tanggal: inputDateToDdmmyyyy(form.tanggalInput),
                aktivitas: form.aktivitas,
                hasil: form.hasil === "" ? 0 : Number(form.hasil),
                kendala: form.kendala,
                tindakLanjut: form.tindakLanjut,
            }

            if (Number.isNaN(payload.hasil)) {
                setFormError("Hasil harus berupa angka")
                return
            }

            if (editing?.id) {
                await logbookSiswaService.update(editing.id, payload)
            } else {
                await logbookSiswaService.create(payload)
            }

            setFormOpen(false)
            await fetchMine()
        } catch (err) {
            setFormError(parseZodErrors(err))
        } finally {
            setSaving(false)
        }
    }

    const confirmDelete = async () => {
        if (!deleteTarget?.id) return
        try {
            setDeleting(true)
            await logbookSiswaService.remove(deleteTarget.id)
            setConfirmOpen(false)
            setDeleteTarget(null)
            await fetchMine()
        } catch (err) {
            setError(parseZodErrors(err))
            setConfirmOpen(false)
            setDeleteTarget(null)
        } finally {
            setDeleting(false)
        }
    }

    const summary = useMemo(() => {
        const total = items.length
        const byStatus = items.reduce(
            (acc, lb) => {
                const s = String(lb?.status || "-")
                acc[s] = (acc[s] || 0) + 1
                return acc
            },
            {}
        )
        return { total, byStatus }
    }, [items])

    return (
        <div className="min-h-screen bg-gray-50 pb-24">
            <div className="max-w-5xl mx-auto px-4 py-6">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Logbook</h1>
                        <p className="text-sm text-gray-600">Isi logbook harian kamu. Status otomatis mengikuti kehadiran yang diinput admin.</p>
                    </div>
                    <button type="button" className="btn btn-primary" onClick={openCreate}>
                        <Plus className="w-4 h-4" />
                        Tambah
                    </button>
                </div>

                {error ? (
                    <div className="alert alert-error mt-4">
                        <AlertCircle className="w-5 h-5" />
                        <span className="text-sm whitespace-pre-line">{error}</span>
                    </div>
                ) : null}

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="card bg-linear-to-r from-cyan-700 via-blue-500 to-indigo-600">
                        <div className="card-body p-4">
                            <p className="text-xs text-white">Total Logbook</p>
                            <p className="text-2xl font-bold text-white">{summary.total}</p>
                        </div>
                    </div>
                    <div className="card bg-linear-to-r from-green-500 via-emerald-500 to-teal-500">
                        <div className="card-body p-4">
                            <p className="text-xs text-white">Hadir</p>
                            <p className="text-2xl font-bold text-white">{summary.byStatus?.hadir || 0}</p>
                        </div>
                    </div>
                    <div className="card bg-linear-to-r from-indigo-500 via-blue-500 to-cyan-500">
                        <div className="card-body p-4">
                            <p className="text-xs text-white">Izin / Sakit / Alpa</p>
                            <p className="text-2xl font-bold text-white">
                                {(summary.byStatus?.izin || 0) + (summary.byStatus?.sakit || 0) + (summary.byStatus?.alpa || 0)}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="mt-4 bg-white border border-gray-200 rounded-xl p-4">
                    <div className="flex items-start justify-between gap-3">
                        <div>
                            <h2 className="text-base font-bold text-gray-900">Grafik Logbook (7 Hari Terakhir)</h2>
                            <p className="text-xs text-gray-600">Jumlah logbook per hari</p>
                        </div>
                    </div>

                    <div className="mt-3 h-56">
                        {loading ? (
                            <div className="flex w-full flex-col gap-4">
                                <div className="skeleton w-full h-32"></div>
                                <div className="skeleton w-32 h-5"></div>
                            </div>
                        ) : (
                            <Bar data={logbook7dChartData} options={chartOptions} />
                        )}
                    </div>
                </div>

                <div className="mt-4 bg-white border border-gray-200 rounded-xl overflow-hidden">
                    {loading ? (
                        <div className="py-12 flex items-center justify-center">
                            <span className="loading loading-spinner loading-lg text-blue-500"></span>
                        </div>
                    ) : items.length === 0 ? (
                        <div className="p-6 text-center text-gray-600">Belum ada logbook. Klik tombol Tambah untuk membuat.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>Tanggal</th>
                                        <th>Status</th>
                                        <th>Blok</th>
                                        <th>Pembimbing</th>
                                        <th>Hasil</th>
                                        <th className="text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pagedItems.map((lb) => (
                                        <tr key={lb.id} className="hover:bg-blue-50 transition-colors">
                                            <td className="text-gray-700">{formatTanggal(lb?.tanggal)}</td>
                                            <td className="text-gray-700">{lb?.status || "-"}</td>
                                            <td className="text-gray-700">{lb?.blok || "-"}</td>
                                            <td className="text-gray-700">{lb?.pembimbing || "-"}</td>
                                            <td className="text-gray-700">{typeof lb?.hasil === "number" ? lb.hasil : lb?.hasil ?? "-"}</td>
                                            <td>
                                                <div className="flex justify-end gap-2">
                                                    <button type="button" className="btn btn-xs" onClick={() => openEdit(lb)} title="Edit">
                                                        <Pencil className="w-4 h-4" />
                                                    </button>
                                                    <button type="button" className="btn btn-xs btn-error" onClick={() => openDelete(lb)} title="Hapus">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            <div className="px-4 py-3 flex items-center justify-between border-t border-gray-200">
                                <div className="text-sm text-gray-600">
                                    Halaman <b>{page}</b> dari <b>{totalPages}</b>
                                </div>
                                <div className="join">
                                    <button
                                        type="button"
                                        className="join-item btn"
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                        disabled={page <= 1}
                                    >
                                        Prev
                                    </button>
                                    <button type="button" className="join-item btn btn-active">
                                        {page}
                                    </button>
                                    <button
                                        type="button"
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
                </div>
            </div>

            {/* Modal Form */}
            <dialog className={`modal ${formOpen ? "modal-open" : ""}`}>
                <div className="modal-box max-w-2xl bg-white">
                    <div className="flex items-start justify-between gap-3">
                        <h3 className="font-bold text-lg text-gray-900">{editing ? "Edit Logbook" : "Tambah Logbook"}</h3>
                        <button type="button" className="btn btn-sm btn-circle" onClick={() => setFormOpen(false)}>
                            ✕
                        </button>
                    </div>

                    {formError ? (
                        <div className="alert alert-error mt-4">
                            <AlertCircle className="w-5 h-5" />
                            <span className="text-sm whitespace-pre-line">{formError}</span>
                        </div>
                    ) : null}

                    <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Blok</span>
                                </label>
                                {/* <input
                                    className="input input-bordered bg-white"
                                    value={form.blok}
                                    onChange={(e) => setForm((f) => ({ ...f, blok: e.target.value }))}
                                    placeholder="Contoh: Blok A"
                                    required={!editing}
                                /> */}
                                <select value={form.blok} onChange={(e) => setForm((f) => ({ ...f, blok: e.target.value }))}
                                    className="select"
                                    required={!editing}
                                >
                                    <option value="" disabled>Pilih Unit Tefa</option>
                                    <option value="Animasi 2D & 3D">Animasi 2D & 3D</option>
                                    <option value="Software & Web Desain">Software & Web Desain</option>
                                    <option value="Foto & Video Grafis">Foto & Video Grafis</option>
                                    <option value="Desain Grafis & Percetakan">Desain Grafis & Percetakan</option>
                                </select>
                            </div>

                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Pembimbing</span>
                                </label>
                                <select className="select" value={form.pembimbing}
                                    onChange={(e) => setForm((f) => ({ ...f, pembimbing: e.target.value }))}
                                    required={!editing}
                                >
                                    <option value="">Pilih Pengawas</option>
                                    <option value="Sopyan Hadiyanto S.Sn">Sopyan Hadiyanto S.Sn</option>
                                    <option value="M Rizki Ramadhan S.Kom">M Rizki Ramadhan S.Kom</option>
                                    <option value="Septiana Indra Permana S.Kom - M Abdu Alafgani S.Kom">Septiana Indra Permana S.Kom - M Abdu Alafgani S.Kom</option>
                                    <option value="Farhan Ainu Bikzy S.Sn - Adi Ardiyansyah S.Kom">Farhan Ainu Bikzy S.Sn - Adi Ardiyansyah S.Kom</option>
                                </select>
                            </div>

                            <div className="form-control sm:col-span-2">
                                <label className="label">
                                    <span className="label-text">Tanggal</span>
                                </label>
                                <input
                                    type="date"
                                    className="input input-bordered bg-white"
                                    value={form.tanggalInput}
                                    onChange={(e) => setForm((f) => ({ ...f, tanggalInput: e.target.value }))}
                                    required={!editing}
                                />
                                <p className="text-xs text-gray-500 mt-1">Akan dikirim sebagai format DD-MM-YYYY.</p>
                            </div>

                            <div className="form-control sm:col-span-2">
                                <label className="label">
                                    <span className="label-text">Aktivitas</span>
                                </label>
                                <textarea
                                    className="textarea textarea-bordered bg-white min-h-24"
                                    value={form.aktivitas}
                                    onChange={(e) => setForm((f) => ({ ...f, aktivitas: e.target.value }))}
                                    placeholder="Minimal 10 karakter"
                                    required={!editing}
                                />
                            </div>

                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Hasil</span>
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    className="input input-bordered bg-white"
                                    value={String(form.hasil)}
                                    onChange={(e) => setForm((f) => ({ ...f, hasil: e.target.value }))}
                                    placeholder="0"
                                    required={!editing}
                                />
                            </div>

                            <div className="form-control sm:col-span-2">
                                <label className="label">
                                    <span className="label-text">Kendala (opsional)</span>
                                </label>
                                <textarea
                                    className="textarea textarea-bordered bg-white"
                                    value={form.kendala}
                                    onChange={(e) => setForm((f) => ({ ...f, kendala: e.target.value }))}
                                />
                            </div>

                            <div className="form-control sm:col-span-2">
                                <label className="label">
                                    <span className="label-text">Tindak Lanjut (opsional)</span>
                                </label>
                                <textarea
                                    className="textarea textarea-bordered bg-white"
                                    value={form.tindakLanjut}
                                    onChange={(e) => setForm((f) => ({ ...f, tindakLanjut: e.target.value }))}
                                />
                            </div>
                        </div>

                        <div className="modal-action">
                            <button type="button" className="btn" onClick={() => setFormOpen(false)} disabled={saving}>
                                Batal
                            </button>
                            <button type="submit" className="btn btn-primary" disabled={saving}>
                                {saving ? "Menyimpan..." : "Simpan"}
                            </button>
                        </div>
                    </form>
                </div>
            </dialog>

            {/* Confirm Delete */}
            <dialog className={`modal ${confirmOpen ? "modal-open" : ""}`}>
                <div className="modal-box max-w-md bg-white">
                    <h3 className="font-bold text-lg text-gray-900">Hapus Logbook?</h3>
                    <p className="mt-2 text-sm text-gray-600">Logbook tanggal {formatTanggal(deleteTarget?.tanggal)} akan dihapus.</p>
                    <div className="modal-action">
                        <button type="button" className="btn" onClick={() => setConfirmOpen(false)} disabled={deleting}>
                            Batal
                        </button>
                        <button type="button" className="btn btn-error" onClick={confirmDelete} disabled={deleting}>
                            {deleting ? "Menghapus..." : "Hapus"}
                        </button>
                    </div>
                </div>
            </dialog>

            <StudentBottomNav />
        </div>
    )
}
