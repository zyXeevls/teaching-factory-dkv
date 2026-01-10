import { useEffect, useMemo, useRef, useState } from "react"
import { motion } from "framer-motion"
import { Plus, Pencil, Trash2, AlertCircle } from "lucide-react"
import { Bar } from "react-chartjs-2"
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from "chart.js"
import StudentBottomNav from "@/components/siswa/SiswaBottomNav"
import { logbookSiswaService } from "@/services/logbookSiswaService"
import { useAuth } from "@/context/AuthContext"
import ABSEN_CONFIG from "@/config/absen"

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

//linter bacot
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

const haversineDistanceMeters = (lat1, lon1, lat2, lon2) => {
    const toRad = (deg) => (deg * Math.PI) / 180
    const R = 6371000
    const dLat = toRad(lat2 - lat1)
    const dLon = toRad(lon2 - lon1)
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c
}

const formatMeters = (m) => {
    if (typeof m !== "number" || Number.isNaN(m)) return "-"
    if (m < 1000) return `${Math.round(m)} m`
    return `${(m / 1000).toFixed(2)} km`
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

    // bukti absen lokasi + selfi foto depan
    const [geoLoading, setGeoLoading] = useState(false)
    const [geoError, setGeoError] = useState("")
    const [geo, setGeo] = useState(null) // lat, lon, accuracy, distanceM

    const videoRef = useRef(null)
    const streamRef = useRef(null)

    const [cameraOpen, setCameraOpen] = useState(false)
    const [cameraError, setCameraError] = useState("")
    const [selfieBlob, setSelfieBlob] = useState(null)
    const [selfiePreviewUrl, setSelfiePreviewUrl] = useState("")
    const [videoReady, setVideoReady] = useState(false)

    const waitForVideoReady = (video, timeoutMs = 2500) => {
        return new Promise((resolve) => {
            if (!video) return resolve(false)
            if (video.videoWidth && video.videoHeight) return resolve(true)

            let done = false

            const finish = (ok) => {
                if (done) return
                done = true
                cleanup()
                resolve(ok)
            }

            const onReady = () => {
                finish(Boolean(video.videoWidth && video.videoHeight))
            }

            const cleanup = () => {
                try {
                    video.removeEventListener("loadedmetadata", onReady)
                    video.removeEventListener("canplay", onReady)
                } catch {
                    // ignore
                }
                clearTimeout(t)
            }

            const t = setTimeout(() => finish(false), timeoutMs)

            video.addEventListener("loadedmetadata", onReady)
            video.addEventListener("canplay", onReady)

            try {
                video.play?.().catch?.(() => { })
            } catch {
                // ignore
            }
        })
    }

    const stopCamera = () => {
        const stream = streamRef.current
        if (stream?.getTracks) {
            stream.getTracks().forEach((t) => {
                try {
                    t.stop()
                } catch {
                    // ignore
                }
            })
        }
        if (videoRef.current) {
            try {
                videoRef.current.srcObject = null
            } catch {
                // ignore
            }
        }
        streamRef.current = null
        setCameraOpen(false)
        setVideoReady(false)
    }

    const resetProof = () => {
        setGeo(null)
        setGeoError("")
        setGeoLoading(false)
        setCameraError("")
        setSelfieBlob(null)
        if (selfiePreviewUrl) {
            try {
                URL.revokeObjectURL(selfiePreviewUrl)
            } catch {
                // ignore
            }
        }
        setSelfiePreviewUrl("")
        stopCamera()
    }

    const closeForm = () => {
        setFormOpen(false)
        resetProof()
    }

    const requestLocation = async () => {
        if (editing) return
        setGeoError("")

        if (ABSEN_CONFIG.SCHOOL_LAT === null || ABSEN_CONFIG.SCHOOL_LON === null) {
            setGeoError("Koordinat sekolah belum dikonfigurasi (VITE_SCHOOL_LAT/VITE_SCHOOL_LON)")
            return
        }

        if (!("geolocation" in navigator)) {
            setGeoError("Browser tidak mendukung GPS (geolocation)")
            return
        }

        setGeoLoading(true)
        try {
            const pos = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                    enableHighAccuracy: true,
                    timeout: 15000,
                    maximumAge: 0,
                })
            })

            const lat = pos?.coords?.latitude
            const lon = pos?.coords?.longitude
            const accuracy = pos?.coords?.accuracy

            if (typeof lat !== "number" || typeof lon !== "number") {
                setGeoError("Gagal membaca lokasi GPS")
                return
            }

            const distanceM = haversineDistanceMeters(lat, lon, ABSEN_CONFIG.SCHOOL_LAT, ABSEN_CONFIG.SCHOOL_LON)
            setGeo({ lat, lon, accuracy: typeof accuracy === "number" ? accuracy : null, distanceM })

            if (distanceM > ABSEN_CONFIG.RADIUS_M) {
                setGeoError(`Di luar radius absen. Jarak ~${formatMeters(distanceM)} (maks ${ABSEN_CONFIG.RADIUS_M} m)`)
            }
        } catch (err) {
            const code = err?.code
            if (code === 1) setGeoError("Izin lokasi ditolak. Aktifkan permission lokasi untuk absen.")
            else if (code === 2) setGeoError("Lokasi tidak tersedia. Pastikan GPS aktif.")
            else if (code === 3) setGeoError("Timeout mengambil lokasi. Coba lagi.")
            else setGeoError("Gagal mengambil lokasi")
        } finally {
            setGeoLoading(false)
        }
    }

    const startCamera = async () => {
        if (editing) return
        setCameraError("")
        setVideoReady(false)

        if (!navigator?.mediaDevices?.getUserMedia) {
            setCameraError("Browser tidak mendukung akses kamera")
            return
        }

        try {
            if (streamRef.current) stopCamera()

            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "user" },
                audio: false,
            })
            streamRef.current = stream
            setCameraOpen(true)
        } catch (err) {
            setCameraError(err?.message || "Gagal mengakses kamera")
        }
    }

    const captureSelfie = async () => {
        const video = videoRef.current
        if (!video) return

        let w = video.videoWidth
        let h = video.videoHeight
        if (!w || !h) {
            await waitForVideoReady(video)
            w = video.videoWidth
            h = video.videoHeight
            if (!w || !h) {
                setCameraError("Kamera belum siap. Tunggu sebentar lalu coba lagi.")
                return
            }
        }

        const canvas = document.createElement("canvas")
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext("2d")
        if (!ctx) {
            setCameraError("Gagal memproses gambar")
            return
        }
        ctx.drawImage(video, 0, 0, w, h)

        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))
        if (!blob) {
            setCameraError("Gagal membuat foto")
            return
        }

        setSelfieBlob(blob)
        if (selfiePreviewUrl) {
            try {
                URL.revokeObjectURL(selfiePreviewUrl)
            } catch {
                // ignore
            }
        }
        setSelfiePreviewUrl(URL.createObjectURL(blob))
        stopCamera()
    }

    // buka kamera ketika form dibuka CREATE
    useEffect(() => {
        if (!cameraOpen) return
        const video = videoRef.current
        const stream = streamRef.current
        if (!video || !stream) return

        try {
            if (video.srcObject !== stream) video.srcObject = stream
        } catch {
            // ignore
        }

        const markReadyAndPlay = () => {
            setVideoReady(true)
            try {
                video.play?.().catch?.(() => { })
            } catch {
                // ignore
            }
        }

        if (video.videoWidth && video.videoHeight) {
            markReadyAndPlay()
            return
        }

        video.addEventListener("loadedmetadata", markReadyAndPlay, { once: true })
        video.addEventListener("canplay", markReadyAndPlay, { once: true })

        return () => {
            try {
                video.removeEventListener("loadedmetadata", markReadyAndPlay)
                video.removeEventListener("canplay", markReadyAndPlay)
            } catch {
                // ignore
            }
        }
    }, [cameraOpen])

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
        resetProof()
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
        resetProof()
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
                // CREATE: wajib lokasi + selfie
                if (!geo) {
                    setFormError("Lokasi absen wajib diambil")
                    return
                }
                if (typeof geo?.distanceM === "number" && geo.distanceM > ABSEN_CONFIG.RADIUS_M) {
                    setFormError(`Di luar radius absen. Jarak ~${formatMeters(geo.distanceM)} (maks ${ABSEN_CONFIG.RADIUS_M} m)`)
                    return
                }
                if (!selfieBlob) {
                    setFormError("Selfie absen wajib diambil")
                    return
                }

                const fd = new FormData()
                fd.append("blok", payload.blok)
                fd.append("pembimbing", payload.pembimbing)
                fd.append("tanggal", payload.tanggal)
                fd.append("aktivitas", payload.aktivitas)
                fd.append("hasil", String(payload.hasil))
                fd.append("kendala", payload.kendala ?? "")
                fd.append("tindakLanjut", payload.tindakLanjut ?? "")
                fd.append("absenLat", String(geo.lat))
                fd.append("absenLon", String(geo.lon))
                if (geo.accuracy !== null && geo.accuracy !== undefined) fd.append("absenAccuracy", String(geo.accuracy))
                fd.append("selfie", selfieBlob, `selfie-${Date.now()}.jpg`)

                await logbookSiswaService.create(fd)
            }

            closeForm()
            await fetchMine()
        } catch (err) {
            setFormError(parseZodErrors(err))
        } finally {
            setSaving(false)
        }
    }

    // stop kamera jika form ditutup
    useEffect(() => {
        if (!formOpen) {
            stopCamera()
        }
    }, [formOpen])

    useEffect(() => {
        return () => {
            const stream = streamRef.current
            if (stream?.getTracks) {
                stream.getTracks().forEach((t) => {
                    try {
                        t.stop()
                    } catch {
                        // ignore
                    }
                })
            }
            streamRef.current = null
        }
    }, [])

    useEffect(() => {
        return () => {
            if (!selfiePreviewUrl) return
            try {
                URL.revokeObjectURL(selfiePreviewUrl)
            } catch {
                // ignore
            }
        }
    }, [selfiePreviewUrl])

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
                        <button type="button" className="btn btn-sm btn-circle" onClick={closeForm}>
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
                            <fieldset className="fieldset">
                                <legend className="fieldset-legend">Blok</legend>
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
                            </fieldset>

                            <fieldset className="fieldset">
                                <legend className="fieldset-legend">Pembimbing</legend>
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
                            </fieldset>

                            <fieldset className="fieldset sm:col-span-2">
                                <legend className="fieldset-legend">Tanggal</legend>
                                <input
                                    type="date"
                                    className="input input-bordered bg-white"
                                    value={form.tanggalInput}
                                    onChange={(e) => setForm((f) => ({ ...f, tanggalInput: e.target.value }))}
                                    required={!editing}
                                />
                                <p className="text-xs text-gray-500 mt-1">Akan dikirim sebagai format DD-MM-YYYY.</p>
                            </fieldset>

                            {!editing ? (
                                <div className="sm:col-span-2">
                                    <div className="card bg-white border border-gray-200">
                                        <div className="card-body p-4">
                                            <div className="flex items-start justify-between gap-3">
                                                <div>
                                                    <p className="text-sm font-semibold text-gray-900">Absen (Lokasi & Selfie)</p>
                                                    <p className="text-xs text-gray-600">Wajib berada dalam radius {ABSEN_CONFIG.RADIUS_M} m dari sekolah.</p>
                                                </div>

                                                <div className="badge badge-soft">Wajib</div>
                                            </div>

                                            <div className="alert alert-soft text-xs mt-3">
                                                Ambil lokasi dan selfie terlebih dahulu. Tombol Simpan akan aktif jika keduanya valid.
                                            </div>

                                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                {/* Lokasi */}
                                                <div className="card bg-white border border-gray-200">
                                                    <div className="card-body p-4">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className="text-sm font-semibold text-gray-900">Lokasi</p>
                                                            {geo ? (
                                                                typeof geo?.distanceM === "number" && geo.distanceM <= ABSEN_CONFIG.RADIUS_M ? (
                                                                    <span className="badge badge-success">OK</span>
                                                                ) : (
                                                                    <span className="badge badge-error">Di luar</span>
                                                                )
                                                            ) : (
                                                                <span className="badge">Belum</span>
                                                            )}
                                                        </div>

                                                        <div className="mt-2 text-xs text-gray-600">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span>Jarak</span>
                                                                <span className="font-semibold text-gray-900">{geo ? formatMeters(geo.distanceM) : "-"}</span>
                                                            </div>
                                                            <div className="mt-1 flex items-center justify-between gap-2">
                                                                <span>Akurasi</span>
                                                                <span className="text-gray-700">{geo?.accuracy ? `~${Math.round(geo.accuracy)} m` : "-"}</span>
                                                            </div>
                                                        </div>

                                                        {geoLoading ? <progress className="progress progress-primary mt-3" /> : null}

                                                        {geoError ? (
                                                            <div className="alert alert-error mt-3 py-2">
                                                                <span className="text-xs whitespace-pre-line">{geoError}</span>
                                                            </div>
                                                        ) : null}

                                                        <div className="mt-3 flex flex-wrap gap-2">
                                                            <button
                                                                type="button"
                                                                className="btn btn-xs btn-primary"
                                                                onClick={requestLocation}
                                                                disabled={geoLoading || saving}
                                                            >
                                                                {geoLoading ? "Mengambil..." : geo ? "Ambil Ulang Lokasi" : "Ambil Lokasi"}
                                                            </button>
                                                            {geo ? (
                                                                <button
                                                                    type="button"
                                                                    className="btn btn-xs btn-secondary"
                                                                    onClick={() => {
                                                                        setGeo(null)
                                                                        setGeoError("")
                                                                    }}
                                                                    disabled={geoLoading || saving}
                                                                >
                                                                    Reset
                                                                </button>
                                                            ) : null}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Selfie */}
                                                <div className="card bg-white border border-gray-200">
                                                    <div className="card-body p-4">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className="text-sm font-semibold text-gray-900">Selfie</p>
                                                            {selfiePreviewUrl ? <span className="badge badge-success">Siap</span> : <span className="badge">Belum</span>}
                                                        </div>

                                                        {cameraError ? (
                                                            <div className="alert alert-error mt-3 py-2">
                                                                <span className="text-xs whitespace-pre-line">{cameraError}</span>
                                                            </div>
                                                        ) : null}

                                                        {selfiePreviewUrl ? (
                                                            <div className="mt-3">
                                                                <div className="rounded-lg border border-gray-200 overflow-hidden bg-gray-50">
                                                                    <img
                                                                        src={selfiePreviewUrl}
                                                                        alt="Selfie absen"
                                                                        className="w-full h-48 object-cover"
                                                                    />
                                                                </div>
                                                                <div className="mt-3 flex flex-wrap gap-2">
                                                                    <button type="button" className="btn btn-xs btn-primary" onClick={startCamera} disabled={saving}>
                                                                        Ambil Ulang
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        className="btn btn-xs btn-error"
                                                                        onClick={() => {
                                                                            setSelfieBlob(null)
                                                                            setSelfiePreviewUrl("")
                                                                            setCameraError("")
                                                                        }}
                                                                        disabled={saving}
                                                                    >
                                                                        Hapus
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="mt-3">
                                                                <div className="rounded-lg border border-gray-200 bg-gray-50 h-48 flex items-center justify-center">
                                                                    <span className="text-xs text-gray-500">Preview selfie akan muncul di sini</span>
                                                                </div>
                                                                <div className="mt-3">
                                                                    <button type="button" className="btn btn-xs btn-primary" onClick={startCamera} disabled={saving}>
                                                                        Buka Kamera
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {cameraOpen ? (
                                                <div className="mt-3 card bg-white border border-gray-200">
                                                    <div className="card-body p-4">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <p className="text-sm font-semibold text-gray-900">Kamera</p>
                                                            {videoReady ? (
                                                                <span className="badge badge-outline">Aktif</span>
                                                            ) : (
                                                                <span className="badge badge-outline">Memuat...</span>
                                                            )}
                                                        </div>
                                                        <div className="mt-3 rounded-lg border border-gray-200 overflow-hidden bg-black">
                                                            <video ref={videoRef} autoPlay playsInline muted className="w-full max-h-72 object-cover" />
                                                        </div>
                                                        <div className="mt-3 flex flex-wrap gap-2">
                                                            <button type="button" className="btn btn-xs btn-primary" onClick={captureSelfie} disabled={!videoReady}>
                                                                Ambil Foto
                                                            </button>
                                                            <button type="button" className="btn btn-xs btn-secondary" onClick={stopCamera}>
                                                                Tutup Kamera
                                                            </button>
                                                        </div>
                                                        {!videoReady ? <progress className="progress progress-primary mt-3" /> : null}
                                                    </div>
                                                </div>
                                            ) : null}
                                        </div>
                                    </div>
                                </div>
                            ) : null}

                            <fieldset className="fieldset">
                                <legend>Aktivitas</legend>
                                <textarea
                                    className="textarea textarea-bordered bg-white min-h-24"
                                    value={form.aktivitas}
                                    onChange={(e) => setForm((f) => ({ ...f, aktivitas: e.target.value }))}
                                    placeholder="Minimal 10 karakter"
                                    required={!editing}
                                />
                            </fieldset>

                            <fieldset className="fieldset">
                                <legend>Hasil</legend>
                                <input
                                    type="number"
                                    min={0}
                                    className="input input-bordered bg-white"
                                    value={String(form.hasil)}
                                    onChange={(e) => setForm((f) => ({ ...f, hasil: e.target.value }))}
                                    placeholder="0"
                                    required={!editing}
                                />
                            </fieldset>

                            <fieldset className="fieldset">
                                <legend>Kendala (opsional)</legend>
                                <textarea
                                    className="textarea textarea-bordered bg-white"
                                    value={form.kendala}
                                    onChange={(e) => setForm((f) => ({ ...f, kendala: e.target.value }))}
                                />
                            </fieldset>

                            <fieldset className="fieldset">
                                <legend>Tindak Lanjut (opsional)</legend>
                                <textarea
                                    className="textarea textarea-bordered bg-white"
                                    value={form.tindakLanjut}
                                    onChange={(e) => setForm((f) => ({ ...f, tindakLanjut: e.target.value }))}
                                />
                            </fieldset>
                        </div>

                        <div className="modal-action">
                            <button type="button" className="btn" onClick={closeForm} disabled={saving}>
                                Batal
                            </button>
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={
                                    saving ||
                                    (!editing && (geoLoading || !geo || !selfieBlob || (typeof geo?.distanceM === "number" && geo.distanceM > ABSEN_CONFIG.RADIUS_M)))
                                }
                            >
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
