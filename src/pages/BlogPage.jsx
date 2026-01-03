import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { postService } from "@/services/postService"
import Seo from "@/components/Seo"

const fmtDate = (value) => {
    if (!value) return "-"
    try {
        return new Date(value).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        })
    } catch {
        return String(value)
    }
}

export default function BlogPage() {
    const [searchParams, setSearchParams] = useSearchParams()
    const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [posts, setPosts] = useState([])
    const [meta, setMeta] = useState(null)

    const limit = 6

    const fetchList = useCallback(async () => {
        try {
            setLoading(true)
            setError("")
            const res = await postService.listPublishedCached({ page, limit })
            setPosts(res.items)
            setMeta(res.meta)
        } catch (e) {
            console.error("Error fetching posts:", e)
            setPosts([])
            setMeta(null)
            setError(e?.response?.data?.message || e?.message || "Gagal memuat berita")
        } finally {
            setLoading(false)
        }
    }, [page])

    useEffect(() => {
        const cached = postService.peekListPublishedCache({ page, limit })
        if (cached) {
            setPosts(cached.items)
            setMeta(cached.meta)
            setError("")
            setLoading(false)
            return
        }

        fetchList()
    }, [fetchList, page])

    const totalPages = useMemo(() => {
        const tp = meta?.totalPages
        return typeof tp === "number" && tp > 0 ? tp : 1
    }, [meta])

    const canPrev = page > 1
    const canNext = page < totalPages

    const goToPage = (nextPage) => {
        const p = Math.max(1, nextPage)
        setSearchParams((prev) => {
            const sp = new URLSearchParams(prev)
            sp.set("page", String(p))
            return sp
        })
    }

    return (
        <div className="max-w-7xl mx-auto px-6 py-30">
            <Seo
                title="Blog & Berita"
                description="Informasi kegiatan TEFA DKV, proses pembelajaran, serta karya siswa SMKN 1 Rangkasbitung."
                includeSearch
            />
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
                <div>
                    <h1 className="text-3xl md:text-4xl font-bold text-base-content">Blog & Berita</h1>
                    <p className="mt-2 text-base-content/70">
                        Informasi kegiatan TEFA DKV, proses pembelajaran, serta karya siswa.
                    </p>
                </div>
            </div>

            {error ? (
                <div className="alert alert-error mt-6">
                    <span>{error}</span>
                </div>
            ) : null}
            {!loading && !error && posts.length === 0 ? (
                <div className="mt-8">
                    <div className="card bg-base-100 shadow">
                        <div className="card-body">
                            <h2 className="card-title">Belum ada berita</h2>
                            <p className="text-base-content/70">
                                Saat ini belum ada berita yang tersedia. Silakan cek lagi nanti.
                            </p>
                            <div className="card-actions justify-end">
                                <Link to="/" className="btn btn-ghost">
                                    Kembali ke Beranda
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            ) : null}

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {loading
                    ? Array.from({ length: 6 }).map((_, idx) => (
                        <div key={idx} className="card bg-base-100 shadow">
                            <div className="card-body">
                                <div className="skeleton h-5 w-4/5" />
                                <div className="skeleton h-4 w-2/3" />
                                <div className="skeleton h-24 w-full" />
                                <div className="skeleton h-8 w-28" />
                            </div>
                        </div>
                    ))
                    : posts.map((p) => (
                        <div key={p.id} className="card bg-base-100 shadow hover:shadow-lg transition">
                            {p?.thumbnail ? (
                                <figure>
                                    <img src={p.thumbnail} alt={p?.title || "Thumbnail"} className="w-full h-48 object-cover" />
                                </figure>
                            ) : null}
                            <div className="card-body">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="badge badge-outline">{p?.category?.name || "Umum"}</div>
                                    <div className="text-xs text-base-content/60">{fmtDate(p?.createdAt)}</div>
                                </div>
                                <h2 className="card-title line-clamp-2">{p?.title}</h2>
                                <p className="text-sm text-base-content/70 line-clamp-3">{p?.excerpt || ""}</p>
                                <div className="card-actions justify-end mt-2">
                                    <Link to={`/blog/${encodeURIComponent(p?.slug || p?.id)}`} className="btn btn-primary btn-sm">
                                        Baca selengkapnya
                                    </Link>
                                </div>
                            </div>
                        </div>
                    ))}
            </div>

            <div className="mt-10 flex justify-center">
                <div className="join">
                    <button className="btn join-item" disabled={!canPrev || loading} onClick={() => goToPage(page - 1)}>
                        Prev
                    </button>
                    <button className="btn join-item btn-ghost" disabled>
                        {page} / {totalPages}
                    </button>
                    <button className="btn join-item" disabled={!canNext || loading} onClick={() => goToPage(page + 1)}>
                        Next
                    </button>
                </div>
            </div>
        </div>
    )
}
