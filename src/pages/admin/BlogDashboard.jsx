import { useCallback, useEffect, useMemo, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { AlertCircle, Loader2, RefreshCcw, Save } from "lucide-react"
import AdminSidebar from "@/components/admin/AdminSidebar"
import AdminTopbar from "@/components/admin/AdminTopbar"
import { postAdminService } from "@/services/postAdminService"

const fmtDate = (value) => {
    if (!value) return "-"
    try {
        return new Date(value).toLocaleDateString("id-ID")
    } catch {
        return String(value)
    }
}

export default function BlogDashboard() {
    const { user, logout } = useAuth()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)
    const [isCreateOpen, setIsCreateOpen] = useState(false)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [posts, setPosts] = useState([])
    const [meta, setMeta] = useState(null)

    const [page, setPage] = useState(1)
    const limit = 10

    const cacheScope = useMemo(() => {
        try {
            const token = localStorage.getItem("token")
            if (token) return `t_${token.slice(0, 12)}`
        } catch {
            // ignore
        }
        return String(user?.id || user?.username || user?.namaLengkap || "").trim()
    }, [user?.id, user?.namaLengkap, user?.username])

    const [saving, setSaving] = useState(false)
    const [formError, setFormError] = useState("")
    const [thumbUploading, setThumbUploading] = useState(false)
    const [thumbError, setThumbError] = useState("")
    const [thumbInputKey, setThumbInputKey] = useState(0)
    const [form, setForm] = useState({
        title: "",
        content: "",
        categoryName: "Umum",
        tags: "",
        thumbnail: "",
        thumbnailId: "",
        published: true,
    })

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    const fetchList = useCallback(
        async (nextPage = page, { force = false } = {}) => {
            try {
                setLoading(true)
                setError("")
                const res = await postAdminService.listCached({ page: nextPage, limit, force, scope: cacheScope })
                setPosts(res.items)
                setMeta(res.meta)
            } catch (e) {
                console.error("Error fetching admin posts:", e)
                setPosts([])
                setMeta(null)
                setError(e?.response?.data?.message || e?.message || "Gagal memuat post")
            } finally {
                setLoading(false)
            }
        },
        [cacheScope, limit, page]
    )

    useEffect(() => {
        const cached = postAdminService.peekListCache({ page, limit, scope: cacheScope })
        if (cached) {
            setPosts(cached.items)
            setMeta(cached.meta)
            setError("")
            setLoading(false)
            return
        }

        fetchList(page)
    }, [cacheScope, fetchList, limit, page])

    const totalPages = useMemo(() => {
        const tp = meta?.totalPages
        return typeof tp === "number" && tp > 0 ? tp : 1
    }, [meta])

    const stats = useMemo(() => {
        const total = meta?.totalItems
        return {
            total: typeof total === "number" ? total : posts.length,
            published: posts.filter((p) => p?.published).length,
            draft: posts.filter((p) => !p?.published).length,
        }
    }, [meta, posts])

    const canPrev = page > 1
    const canNext = page < totalPages

    const onChange = (key) => (e) => {
        const value = e?.target?.type === "checkbox" ? e.target.checked : e.target.value
        setForm((prev) => ({ ...prev, [key]: value }))
    }

    const onThumbnailFileChange = async (e) => {
        const file = e?.target?.files?.[0]
        if (!file) return

        try {
            setThumbUploading(true)
            setThumbError("")

            const result = await postAdminService.uploadThumbnail(file)
            const url = result?.url
            const publicId = result?.publicId

            if (!url || !publicId) {
                throw new Error("Gagal upload thumbnail")
            }

            setForm((prev) => ({
                ...prev,
                thumbnail: url,
                thumbnailId: publicId,
            }))
        } catch (err) {
            console.error("Error uploading thumbnail:", err)
            setThumbError(err?.response?.data?.message || err?.message || "Gagal upload thumbnail")
        } finally {
            setThumbUploading(false)
        }
    }

    const clearThumbnail = () => {
        setForm((prev) => ({ ...prev, thumbnail: "", thumbnailId: "" }))
        setThumbError("")
        setThumbInputKey((k) => k + 1)
    }

    const submitCreate = async (e) => {
        e?.preventDefault?.()
        try {
            setSaving(true)
            setFormError("")

            const payload = {
                title: String(form.title || "").trim(),
                content: String(form.content || "").trim(),
                categoryName: String(form.categoryName || "").trim() || "Umum",
                tags: String(form.tags || "").trim(),
                thumbnail: String(form.thumbnail || "").trim() || undefined,
                thumbnailId: String(form.thumbnailId || "").trim() || undefined,
                published: !!form.published,
            }

            if (!payload.title) throw new Error("Judul wajib diisi")
            if (!payload.content) throw new Error("Konten wajib diisi")

            await postAdminService.create(payload)

            postAdminService.clearListCache({ scope: cacheScope })

            setForm({
                title: "",
                content: "",
                categoryName: "Umum",
                tags: "",
                thumbnail: "",
                thumbnailId: "",
                published: true,
            })
            setThumbError("")
            setThumbInputKey((k) => k + 1)
            setIsCreateOpen(false)
            setPage(1)
            await fetchList(1, { force: true })
        } catch (e2) {
            console.error("Error creating post:", e2)
            setFormError(e2?.response?.data?.message || e2?.message || "Gagal membuat post")
        } finally {
            setSaving(false)
        }
    }

    const openCreateModal = () => {
        setFormError("")
        setThumbError("")
        setIsCreateOpen(true)
    }

    const closeCreateModal = () => {
        if (saving || thumbUploading) return
        setIsCreateOpen(false)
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
                <AdminTopbar
                    user={user}
                    title="Blog / Berita"
                    subtitle={`Selamat datang, ${user?.namaLengkap || ""}`}
                    onLogout={handleLogout}
                />

                <main className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 max-w-7xl mx-auto w-full">
                    {error ? (
                        <div className="alert alert-error mb-4">
                            <AlertCircle className="w-5 h-5" />
                            <span className="text-sm">{error}</span>
                        </div>
                    ) : null}

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
                        <div className="lg:col-span-1">
                            <button type="button" className="btn btn-primary w-full" onClick={openCreateModal}>
                                Buat Berita
                            </button>

                            <div className="mt-4 grid grid-cols-3 gap-3">
                                <div className="stat bg-white shadow-sm rounded-xl border border-gray-100">
                                    <div className="stat-title">Total</div>
                                    <div className="stat-value text-2xl">{stats.total}</div>
                                </div>
                                <div className="stat bg-white shadow-sm rounded-xl border border-gray-100">
                                    <div className="stat-title">Publish</div>
                                    <div className="stat-value text-2xl">{stats.published}</div>
                                </div>
                                <div className="stat bg-white shadow-sm rounded-xl border border-gray-100">
                                    <div className="stat-title">Draft</div>
                                    <div className="stat-value text-2xl">{stats.draft}</div>
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-2">
                            <div className="card bg-white shadow-md border border-gray-100">
                                <div className="card-body">
                                    <div className="flex items-center justify-between gap-3">
                                        <h2 className="card-title">Daftar Post</h2>
                                        <button
                                            type="button"
                                            className="btn btn-ghost"
                                            onClick={() => fetchList(page, { force: true })}
                                            disabled={loading}
                                        >
                                            <RefreshCcw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                                            Refresh
                                        </button>
                                    </div>

                                    <div className="overflow-x-auto mt-3">
                                        <table className="table">
                                            <thead>
                                                <tr>
                                                    <th>Judul</th>
                                                    <th>Status</th>
                                                    <th>Kategori</th>
                                                    <th>Tanggal</th>
                                                    <th>Views</th>
                                                    <th></th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {loading ? (
                                                    <tr>
                                                        <td colSpan={6}>
                                                            <div className="flex items-center gap-2 text-sm text-gray-600">
                                                                <Loader2 className="w-4 h-4 animate-spin" /> Memuat...
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ) : posts.length ? (
                                                    posts.map((p) => (
                                                        <tr key={p.id}>
                                                            <td className="max-w-xs">
                                                                <div className="font-semibold line-clamp-2">{p?.title}</div>
                                                                <div className="text-xs text-base-content/60">/{p?.slug || p?.id}</div>
                                                            </td>
                                                            <td>
                                                                <span className={`badge ${p?.published ? "badge-success" : "badge-ghost"}`}>
                                                                    {p?.published ? "Publish" : "Draft"}
                                                                </span>
                                                            </td>
                                                            <td>{p?.category?.name || "-"}</td>
                                                            <td>{fmtDate(p?.createdAt)}</td>
                                                            <td>{typeof p?.viewCount === "number" ? p.viewCount : 0}</td>
                                                            <td className="text-right">
                                                                <a
                                                                    href={`/blog/${encodeURIComponent(p?.slug || p?.id)}`}
                                                                    className="btn btn-outline btn-sm"
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                >
                                                                    Lihat
                                                                </a>
                                                            </td>
                                                        </tr>
                                                    ))
                                                ) : (
                                                    <tr>
                                                        <td colSpan={6} className="text-sm text-base-content/60">
                                                            Belum ada post.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>

                                    <div className="mt-4 flex items-center justify-between">
                                        <div className="text-sm text-base-content/70">
                                            Page {page} / {totalPages}
                                        </div>
                                        <div className="join">
                                            <button className="btn join-item" disabled={!canPrev || loading} onClick={() => setPage((p) => p - 1)}>
                                                Prev
                                            </button>
                                            <button className="btn join-item" disabled={!canNext || loading} onClick={() => setPage((p) => p + 1)}>
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Buat Berita Modal */}
                    <div className={`modal ${isCreateOpen ? "modal-open" : ""}`} role="dialog" aria-modal="true">
                        <div className="modal-box w-11/12 max-w-7xl max-h-[90vh] overflow-y-auto">
                            <div className="flex items-center justify-between gap-3">
                                <h2 className="text-lg font-semibold">Buat Berita</h2>
                                <button
                                    type="button"
                                    className="btn btn-sm btn-ghost"
                                    onClick={closeCreateModal}
                                    disabled={saving || thumbUploading}
                                >
                                    ✕
                                </button>
                            </div>

                            {formError ? (
                                <div className="alert alert-error mt-3">
                                    <span className="text-sm">{formError}</span>
                                </div>
                            ) : null}

                            <form className="mt-4 space-y-4" onSubmit={submitCreate}>
                                <div className="grid grid-cols-1 md:grid-cols-3">
                                    <div className="space-y-3">
                                        <fieldset className="fieldset">
                                            <legend className="fieldset-legend">Judul</legend>
                                            <input
                                                className="input"
                                                value={form.title}
                                                onChange={onChange("title")}
                                                placeholder="Judul Berita"
                                                maxLength={255}
                                                disabled={saving}
                                            />
                                        </fieldset>

                                        <fieldset className="fieldset">
                                            <legend className="fieldset-legend">Kategori</legend>
                                            <input
                                                className="input input-bordered"
                                                value={form.categoryName}
                                                onChange={onChange("categoryName")}
                                                placeholder="Umum"
                                                maxLength={100}
                                                disabled={saving}
                                            />
                                        </fieldset>

                                        <fieldset className="fieldset">
                                            <legend className="fieldset-legend">Thumbnail (Upload)</legend>
                                            <input
                                                key={thumbInputKey}
                                                type="file"
                                                accept="image/*"
                                                className="file-input file-input-bordered"
                                                onChange={onThumbnailFileChange}
                                                disabled={saving || thumbUploading}
                                            />

                                            {thumbUploading ? (
                                                <div className="mt-2 flex items-center gap-2 text-sm text-gray-600">
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                    Mengupload thumbnail...
                                                </div>
                                            ) : null}

                                            {thumbError ? (
                                                <div className="alert alert-error mt-2">
                                                    <span className="text-sm">{thumbError}</span>
                                                </div>
                                            ) : null}

                                            {form.thumbnail ? (
                                                <div className="mt-3 space-y-2">
                                                    <div className="w-full overflow-hidden rounded-xl border border-gray-100 bg-base-100">
                                                        <img
                                                            src={form.thumbnail}
                                                            alt="Thumbnail"
                                                            className="w-full h-40 object-cover"
                                                            loading="lazy"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className="btn btn-ghost btn-sm"
                                                        onClick={clearThumbnail}
                                                        disabled={saving || thumbUploading}
                                                    >
                                                        Hapus thumbnail
                                                    </button>
                                                </div>
                                            ) : null}
                                        </fieldset>

                                        <fieldset className="fieldset col-span-2    ">
                                            <legend className="fieldset-legend">Tags (pisahkan dengan koma)</legend>
                                            <input
                                                className="input input-bordered"
                                                value={form.tags}
                                                onChange={onChange("tags")}
                                                placeholder="tefa, dkv, pbl"
                                                maxLength={500}
                                                disabled={saving}
                                            />
                                        </fieldset>

                                        <fieldset className="fieldset">
                                            <legend className="fieldset-legend text-lg">Publish sekarang</legend>
                                            <input
                                                type="checkbox"
                                                className="checkbox checkbox-primary"
                                                checked={!!form.published}
                                                onChange={onChange("published")}
                                                disabled={saving}
                                            />
                                            <div role="alert" className="alert w-[80%]">
                                                <AlertCircle />
                                                <span>Klik centang untuk publish sekarang</span>
                                            </div>
                                        </fieldset>
                                    </div>

                                    <fieldset className="fieldset col-span-2">
                                        <legend className="fieldset-legend">Konten</legend>
                                        <textarea
                                            className="textarea textarea-bordered min-h-[70vh] w-full"
                                            value={form.content}
                                            onChange={onChange("content")}
                                            placeholder="Tulis isi berita..."
                                            disabled={saving}
                                        />
                                    </fieldset>
                                </div>

                                <div className="flex items-center justify-end gap-2">
                                    <button
                                        type="button"
                                        className="btn btn-ghost"
                                        onClick={closeCreateModal}
                                        disabled={saving || thumbUploading}
                                    >
                                        Batal
                                    </button>
                                    <button type="submit" className="btn btn-primary" disabled={saving}>
                                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                        Simpan
                                    </button>
                                </div>
                            </form>
                        </div>

                        <button
                            type="button"
                            className="modal-backdrop"
                            aria-label="Close"
                            onClick={closeCreateModal}
                        />
                    </div>
                </main>
            </div>

            <AdminSidebar isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
        </div>
    )
}
