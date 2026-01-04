import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { feedbackService } from "@/services/feedbackService"
import Seo from "@/components/Seo"
import { AlertCircle } from "lucide-react"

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
        .map((v) => (typeof v === "number" ? v : Number(v)))
        .filter((v) => Number.isFinite(v))

    if (!nums.length) return 0
    return nums.reduce((a, b) => a + b, 0) / nums.length
}

const toDateInputValue = (d) => {
    try {
        const dt = d instanceof Date ? d : new Date(d)
        if (Number.isNaN(dt.getTime())) return ""
        const yyyy = dt.getFullYear()
        const mm = String(dt.getMonth() + 1).padStart(2, "0")
        const dd = String(dt.getDate()).padStart(2, "0")
        return `${yyyy}-${mm}-${dd}`
    } catch {
        return ""
    }
}

const clampRating = (value) => {
    const n = Number(value)
    if (!Number.isFinite(n)) return 1
    return Math.max(1, Math.min(5, n))
}



export default function FeedbackPage() {
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [success, setSuccess] = useState("")
    const [items, setItems] = useState([])

    const [modalOpen, setModalOpen] = useState(false)
    const [submitting, setSubmitting] = useState(false)

    const [captchaToken, setCaptchaToken] = useState("")
    const [captchaWidgetId, setCaptchaWidgetId] = useState(null)
    const [fieldErrors, setFieldErrors] = useState({})

    const photoInputRef = useRef(null)
    const [selectedPhoto, setSelectedPhoto] = useState(null)
    const [photoPreviewUrl, setPhotoPreviewUrl] = useState("")
    const [photoError, setPhotoError] = useState("")

    const today = useMemo(() => toDateInputValue(new Date()), [])
    const turnstileRef = useRef(null)
    const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY

    const [form, setForm] = useState({
        nomorOrder: "",
        nama: "",
        tanggal: today,
        produk: "",
        tanggalOrder: "",
        tanggalSelesai: "",
        kualitas: 5,
        ketepatan: 5,
        pelayanan: 5,
        harga: 5,
        kepuasanUmum: 5,
        image: "",
        saran: "",
    })

    // Init Cloudflare Turnstile (CAPTCHA)
    // Render when modal opens (element must exist in DOM).
    useEffect(() => {
        if (!turnstileSiteKey) return
        if (!modalOpen) return
        if (!turnstileRef.current) return

        const ensureScript = () => {
            const existing = document.querySelector('script[data-turnstile="1"]')
            if (existing) return

            const s = document.createElement('script')
            s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
            s.async = true
            s.defer = true
            s.setAttribute('data-turnstile', '1')
            document.head.appendChild(s)
        }

        ensureScript()

        const tryRender = () => {
            const api = globalThis?.turnstile
            if (!api || typeof api.render !== 'function') return false
            if (!turnstileRef.current) return false

            // If already rendered, just reset for a fresh token.
            if (captchaWidgetId !== null && typeof api.reset === 'function') {
                try {
                    api.reset(captchaWidgetId)
                } catch {
                    // ignore
                }
                return true
            }

            // Fresh render
            turnstileRef.current.innerHTML = ""
            const widgetId = api.render(turnstileRef.current, {
                sitekey: turnstileSiteKey,
                appearance: 'always',
                theme: 'light',
                size: 'normal',
                callback: (token) => {
                    setCaptchaToken(String(token || ''))
                    setFieldErrors((prev) => ({ ...prev, captcha: "" }))
                },
                'expired-callback': () => {
                    setCaptchaToken('')
                },
                'error-callback': () => {
                    setCaptchaToken('')
                },
            })

            setCaptchaWidgetId(widgetId)
            return true
        }

        let cancelled = false
        let attempts = 0
        const timer = globalThis.setInterval(() => {
            if (cancelled) return
            attempts += 1
            if (tryRender() || attempts >= 50) {
                globalThis.clearInterval(timer)
            }
        }, 100)

        return () => {
            cancelled = true
            globalThis.clearInterval(timer)
        }
    }, [turnstileSiteKey, modalOpen, captchaWidgetId])

    useEffect(() => {
        if (!selectedPhoto) {
            setPhotoPreviewUrl("")
            return
        }
        const url = URL.createObjectURL(selectedPhoto)
        setPhotoPreviewUrl(url)
        return () => URL.revokeObjectURL(url)
    }, [selectedPhoto])

    const [page, setPage] = useState(1)
    const pageSize = 10

    const fetchList = useCallback(async () => {
        try {
            setLoading(true)
            setError("")
            const data = await feedbackService.listPublic()
            setItems(data)
        } catch (e) {
            console.error("Error fetching public feedback:", e)
            setItems([])

            const status = e?.response?.status
            if (status === 401 || status === 403) {
                setError(
                    "Unauthorized. Web masih dalam mode pengembangan, silakan login sebagai admin untuk melihat feedback."
                )
                return
            }

            setError(e?.response?.data?.message || e?.message || "Gagal memuat feedback")
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        fetchList()
    }, [fetchList])

    useEffect(() => {
        setPage(1)
    }, [items.length])

    const stats = useMemo(() => {
        const total = items.length
        const avgAll = total ? (items.map(avgRating).reduce((a, b) => a + b, 0) / total).toFixed(2) : "0.00"
        const baru = items.filter((f) => String(f?.status || "").toLowerCase() === "baru").length
        return { total, avgAll, baru }
    }, [items])

    const totalPages = useMemo(() => Math.max(1, Math.ceil(items.length / pageSize)), [items.length])

    const pagedItems = useMemo(() => {
        const start = (page - 1) * pageSize
        return items.slice(start, start + pageSize)
    }, [items, page])

    const onChange = (key) => (e) => {
        const value = e?.target?.value
        setForm((prev) => ({ ...prev, [key]: value }))
    }

    const onChangeRating = (key) => (e) => {
        const value = clampRating(e?.target?.value)
        setForm((prev) => ({ ...prev, [key]: value }))
    }

    const resetMessages = () => {
        setError("")
        setSuccess("")
        setPhotoError("")
        setFieldErrors({})
    }

    const openModal = () => {
        resetMessages()
        setCaptchaToken("")
        setModalOpen(true)
    }

    const closeModal = () => {
        if (submitting) return
        setModalOpen(false)
    }

    const onPickPhoto = () => {
        setPhotoError("")
        photoInputRef.current?.click?.()
    }

    const onPhotoChange = (e) => {
        const file = e?.target?.files?.[0]
        if (!file) return

        if (!String(file.type || "").startsWith("image/")) {
            setPhotoError("File harus berupa gambar")
            e.target.value = ""
            return
        }

        const max = 2 * 1024 * 1024
        if (file.size > max) {
            setPhotoError("Ukuran file terlalu besar. Maksimal 2MB")
            e.target.value = ""
            return
        }

        setSelectedPhoto(file)
    }

    const submit = async (e) => {
        e?.preventDefault?.()
        resetMessages()

        // Only require captcha when it's configured
        if (turnstileSiteKey && !captchaToken) {
            setFieldErrors({ captcha: "Captcha wajib diselesaikan" })
            return
        }

        try {
            setSubmitting(true)

            const payload = {
                nomorOrder: String(form.nomorOrder || "").trim(),
                nama: String(form.nama || "").trim(),
                tanggal: form.tanggal,
                produk: String(form.produk || "").trim(),
                tanggalOrder: form.tanggalOrder || undefined,
                tanggalSelesai: form.tanggalSelesai || undefined,
                kualitas: clampRating(form.kualitas),
                ketepatan: clampRating(form.ketepatan),
                pelayanan: clampRating(form.pelayanan),
                harga: clampRating(form.harga),
                kepuasanUmum: clampRating(form.kepuasanUmum),
                image: String(form.image || "").trim() || undefined,
                saran: String(form.saran || "").trim() || undefined,
            }

            await feedbackService.submit(payload, {
                photo: selectedPhoto || undefined,
                captchaToken: turnstileSiteKey ? captchaToken : undefined,
            })

            setSuccess("Terima kasih! Feedback berhasil dikirim.")
            setForm((prev) => ({
                ...prev,
                nomorOrder: "",
                nama: "",
                produk: "",
                tanggalOrder: "",
                tanggalSelesai: "",
                image: "",
                saran: "",
            }))

            setSelectedPhoto(null)
            if (photoInputRef.current) photoInputRef.current.value = ""

            // Reset captcha after successful submit
            setCaptchaToken("")
            try {
                if (captchaWidgetId !== null && globalThis?.turnstile?.reset) {
                    globalThis.turnstile.reset(captchaWidgetId)
                }
            } catch {
                // ignore
            }

            setModalOpen(false)

            await fetchList()
        } catch (e2) {
            console.error("Error submitting feedback:", e2)

            // Reset captcha on failure (token is one-time)
            setCaptchaToken("")
            try {
                if (captchaWidgetId !== null && globalThis?.turnstile?.reset) {
                    globalThis.turnstile.reset(captchaWidgetId)
                }
            } catch {
                // ignore
            }

            const msg =
                e2?.response?.data?.errors?.[0]?.message ||
                e2?.response?.data?.message ||
                e2?.message ||
                "Gagal mengirim feedback"
            setError(msg)
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="max-w-7xl mx-auto px-6 py-30">
            <Seo
                title="Feedback Pelanggan"
                description="Kirim masukan untuk layanan TEFA DKV dan lihat feedback pelanggan lainnya."
            />
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
                <div>
                    <h1 className="text-3xl md:text-4xl font-bold text-base-content">Feedback Pelanggan</h1>
                    <p className="mt-2 text-base-content/70">
                        Kirim feedback untuk layanan/produk TEFA DKV, dan lihat semua feedback yang masuk.
                    </p>
                    <p className="mt-2 text-sm text-base-content/60">
                        Total: <span className="font-medium text-base-content">{stats.total}</span> • Rata-rata: <span className="font-medium text-base-content">{stats.avgAll}</span> • Baru:{" "}
                        <span className="font-medium text-base-content">{stats.baru}</span>
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button type="button" className="btn btn-primary" onClick={openModal}>
                        Tambah Feedback
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={fetchList} disabled={loading}>
                        Muat ulang
                    </button>
                </div>
            </div>

            {error ? (
                <div className="alert alert-error mt-6">
                    <span>{error}</span>
                </div>
            ) : null}
            {success ? (
                <div className="alert alert-success mt-6">
                    <span>{success}</span>
                </div>
            ) : null}

            <div className="mt-8">
                <div className="mt-10">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-2xl font-bold text-base-content">Semua Feedback</h2>
                        <div className="join">
                            <button
                                className="btn btn-sm join-item"
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                disabled={page <= 1}
                                type="button"
                            >
                                Prev
                            </button>
                            <button className="btn btn-sm join-item btn-ghost" type="button" disabled>
                                {page} / {totalPages}
                            </button>
                            <button
                                className="btn btn-sm join-item"
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                disabled={page >= totalPages}
                                type="button"
                            >
                                Next
                            </button>
                        </div>
                    </div>

                    {loading ? (
                        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {Array.from({ length: 6 }).map((_, idx) => (
                                <div key={idx} className="card bg-base-100 shadow">
                                    <div className="card-body">
                                        <div className="skeleton h-5 w-4/5" />
                                        <div className="skeleton h-4 w-2/3" />
                                        <div className="skeleton h-16 w-full" />
                                        <div className="skeleton h-4 w-1/2" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : items.length === 0 ? (
                        <div className="mt-6">
                            <div className="card bg-base-100 shadow">
                                <div className="card-body">
                                    <h3 className="card-title">Belum ada feedback</h3>
                                    <p className="text-base-content/70">Jadilah yang pertama mengirim masukan.</p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {pagedItems.map((f) => {
                                const status = String(f?.status || "").toLowerCase()
                                const badgeClass = status === "baru" ? "badge badge-warning" : "badge badge-success"
                                const avg = avgRating(f).toFixed(2)

                                return (
                                    <div key={f?.id} className="card bg-base-100 shadow">
                                        <div className="card-body">
                                            <div className="flex items-start justify-between gap-3">
                                                <div>
                                                    <h3 className="font-bold text-base-content">{f?.produk || "-"}</h3>
                                                    <p className="text-sm text-base-content/60">
                                                        {f?.nama || "-"} • {fmtDate(f?.tanggal)}
                                                    </p>
                                                </div>
                                                <span className={badgeClass}>{status || "-"}</span>
                                            </div>

                                            <div className="mt-2 text-sm text-base-content/70">
                                                <div>
                                                    Nomor Order: <span className="font-medium text-base-content">{f?.nomorOrder || "-"}</span>
                                                </div>
                                                <div>
                                                    Skor rata-rata: <span className="font-medium text-base-content">{avg}</span>
                                                </div>
                                                <div className="mt-1">
                                                    Kualitas {f?.kualitas ?? "-"} • Ketepatan {f?.ketepatan ?? "-"} • Pelayanan {f?.pelayanan ?? "-"} • Harga {f?.harga ?? "-"} • Kepuasan {f?.kepuasanUmum ?? "-"}
                                                </div>
                                            </div>

                                            <div className="mt-3">
                                                <p className="text-sm text-base-content/70 whitespace-pre-wrap">
                                                    {f?.saran || "-"}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </div>

            <dialog open={modalOpen} className="modal">
                <div className="modal-box max-w-3xl bg-base-100">
                    <h3 className="font-bold text-lg">Tambah Feedback</h3>

                    {error ? (
                        <div className="alert alert-error mt-4">
                            <span>{error}</span>
                        </div>
                    ) : null}
                    {success ? (
                        <div className="alert alert-success mt-4">
                            <span>{success}</span>
                        </div>
                    ) : null}

                    <form className="mt-4 space-y-3" onSubmit={submit}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Nomor Order</span>
                                </label>
                                <input
                                    className="input input-bordered"
                                    value={form.nomorOrder}
                                    onChange={onChange("nomorOrder")}
                                    placeholder="Contoh: ORD-001"
                                    required
                                />
                            </div>

                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Nama</span>
                                </label>
                                <input
                                    className="input input-bordered"
                                    value={form.nama}
                                    onChange={onChange("nama")}
                                    placeholder="Nama Anda"
                                    required
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Tanggal Feedback</span>
                                </label>
                                <input
                                    type="date"
                                    className="input input-bordered"
                                    value={form.tanggal}
                                    onChange={onChange("tanggal")}
                                    required
                                />
                            </div>

                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Produk / Layanan</span>
                                </label>
                                <input
                                    className="input input-bordered"
                                    value={form.produk}
                                    onChange={onChange("produk")}
                                    placeholder="Contoh: Desain Grafis"
                                    required
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Tanggal Order</span>
                                </label>
                                <input
                                    type="date"
                                    className="input input-bordered"
                                    value={form.tanggalOrder}
                                    onChange={onChange("tanggalOrder")}
                                />
                            </div>
                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Tanggal Selesai</span>
                                </label>
                                <input
                                    type="date"
                                    className="input input-bordered"
                                    value={form.tanggalSelesai}
                                    onChange={onChange("tanggalSelesai")}
                                />
                            </div>
                        </div>

                        <div className="divider my-2">Penilaian (1-5)</div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Kualitas</span>
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={5}
                                    className="input input-bordered"
                                    value={form.kualitas}
                                    onChange={onChangeRating("kualitas")}
                                    required
                                />
                            </div>
                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Ketepatan</span>
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={5}
                                    className="input input-bordered"
                                    value={form.ketepatan}
                                    onChange={onChangeRating("ketepatan")}
                                    required
                                />
                            </div>
                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Pelayanan</span>
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={5}
                                    className="input input-bordered"
                                    value={form.pelayanan}
                                    onChange={onChangeRating("pelayanan")}
                                    required
                                />
                            </div>
                            <div className="form-control">
                                <label className="label">
                                    <span className="label-text">Harga</span>
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={5}
                                    className="input input-bordered"
                                    value={form.harga}
                                    onChange={onChangeRating("harga")}
                                    required
                                />
                            </div>
                            <div className="form-control md:col-span-2">
                                <label className="label">
                                    <span className="label-text">Kepuasan Umum</span>
                                </label>
                                <input
                                    type="number"
                                    min={1}
                                    max={5}
                                    className="input input-bordered"
                                    value={form.kepuasanUmum}
                                    onChange={onChangeRating("kepuasanUmum")}
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-control">
                            <label className="label">
                                <span className="label-text">Gambar (upload, opsional)</span>
                            </label>
                            <input
                                ref={photoInputRef}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                onChange={onPhotoChange}
                            />

                            <div className="flex items-center gap-3">
                                <button type="button" className="btn btn-outline" onClick={onPickPhoto}>
                                    Pilih Gambar
                                </button>
                                {selectedPhoto ? (
                                    <button
                                        type="button"
                                        className="btn btn-ghost"
                                        onClick={() => {
                                            setSelectedPhoto(null)
                                            if (photoInputRef.current) photoInputRef.current.value = ""
                                        }}
                                    >
                                        Hapus
                                    </button>
                                ) : null}

                                <div className="text-sm text-base-content/60">
                                    {selectedPhoto ? selectedPhoto.name : "Belum ada file dipilih"}
                                </div>
                            </div>

                            {photoError ? <div className="mt-2 text-sm text-error">{photoError}</div> : null}

                            {photoPreviewUrl ? (
                                <div className="mt-3">
                                    <img
                                        src={photoPreviewUrl}
                                        alt="Preview"
                                        className="rounded-lg max-h-56 w-full object-cover"
                                    />
                                </div>
                            ) : null}
                        </div>

                        <div className="form-control">
                            <label className="label">
                                <span className="label-text">Saran (opsional)</span>
                            </label>
                            <textarea
                                className="textarea textarea-bordered"
                                value={form.saran}
                                onChange={onChange("saran")}
                                placeholder="Tulis saran/masukan Anda..."
                                rows={4}
                            />
                        </div>

                        {/* CAPTCHA Cloudflare Turnstile */}
                        {turnstileSiteKey ? (
                            <div className="form-control">
                                <div ref={turnstileRef} />
                                {fieldErrors.captcha && (
                                    <div
                                        className="alert alert-error mt-2 py-2 px-3"
                                    >
                                        <AlertCircle className="w-4 h-4" />
                                        <span className="text-sm">{fieldErrors.captcha}</span>
                                    </div>
                                )}
                            </div>
                        ) : null}

                        <div className="modal-action">
                            <button type="button" className="btn" onClick={closeModal} disabled={submitting}>
                                Batal
                            </button>
                            <button className="btn btn-primary" type="submit" disabled={submitting}>
                                {submitting ? "Mengirim..." : "Kirim"}
                            </button>
                        </div>
                    </form>
                </div>
                <form method="dialog" className="modal-backdrop">
                    <button onClick={closeModal}>close</button>
                </form>
            </dialog>
        </div>
    )
}
