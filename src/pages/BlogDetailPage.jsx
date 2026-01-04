import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { postService } from "@/services/postService"
import Seo from "@/components/Seo"

const toExcerpt = (text, maxLen = 160) => {
    const v = String(text || "").replace(/\s+/g, " ").trim()
    if (!v) return ""
    if (v.length <= maxLen) return v
    return `${v.slice(0, maxLen - 1)}…`
}

const fmtDate = (value) => {
    if (!value) return "-"
    try {
        return new Date(value).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "long",
            year: "numeric",
        })
    } catch {
        return String(value)
    }
}

export default function BlogDetailPage() {
    const { slug } = useParams()
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [post, setPost] = useState(null)

    const seoTitle = post?.title ? post.title : "Detail Blog"
    const seoDescription = (() => {
        if (post?.metaDesc) return String(post.metaDesc)
        if (post?.excerpt) return String(post.excerpt)
        if (post?.content) return toExcerpt(post.content)
        return "Detail berita dan dokumentasi kegiatan TEFA DKV."
    })()

    useEffect(() => {
        const cached = postService.detailCached(slug)
        if (cached) {
            setPost(cached)
            setError("")
            setLoading(false)
            return
        }
    }, [slug])

    useEffect(() => {
        async function fetchDetail() {
            try {
                setLoading(true)
                setError("")
                const res = await postService.detailCached(slug)
                setPost(res)
            } catch (e) {
                console.error("Error fetching post detail:", e)
                setPost(null)
                setError(e?.response?.data?.message || e?.message || "Gagal memuat detail berita")
            } finally {
                setLoading(false)
            }
        }
        fetchDetail()
    }, [slug])


    if (loading) {
        return (
            <div className="max-w-4xl mx-auto px-6 py-10">
                <Seo title={seoTitle} description={seoDescription} />
                <div className="skeleton h-8 w-3/4" />
                <div className="mt-3 skeleton h-4 w-1/2" />
                <div className="mt-6 skeleton h-56 w-full" />
                <div className="mt-6 space-y-3">
                    <div className="skeleton h-4 w-full" />
                    <div className="skeleton h-4 w-11/12" />
                    <div className="skeleton h-4 w-10/12" />
                </div>
            </div>
        )
    }

    if (error) {
        return (
            <div className="max-w-4xl mx-auto px-6 py-10">
                <Seo title="Gagal memuat blog" description="Terjadi kesalahan saat memuat detail blog." noIndex />
                <div className="alert alert-error">
                    <span>{error}</span>
                </div>
                <div className="mt-6">
                    <Link to="/blog" className="btn btn-ghost">
                        Kembali ke Blog
                    </Link>
                </div>
            </div>
        )
    }

    if (!post) {
        return (
            <div className="max-w-4xl mx-auto px-6 py-10">
                <Seo title="Berita tidak ditemukan" description="Halaman berita tidak ditemukan." noIndex />
                <div className="alert alert-warning">
                    <span>Berita tidak ditemukan.</span>
                </div>
                <div className="mt-6">
                    <Link to="/blog" className="btn btn-ghost">
                        Kembali ke Blog
                    </Link>
                </div>
            </div>
        )
    }

    return (
        <div className="max-w-4xl mx-auto px-6 py-30">
            <Seo
                title={seoTitle}
                description={seoDescription}
                image={post?.thumbnail || undefined}
                type="article"
                jsonLd={{
                    "@context": "https://schema.org",
                    "@type": "Article",
                    headline: post?.title || "",
                    description: seoDescription,
                    datePublished: post?.createdAt || undefined,
                    dateModified: post?.updatedAt || post?.createdAt || undefined,
                    image: post?.thumbnail ? [post.thumbnail] : undefined,
                    author: post?.author?.namaLengkap
                        ? [{ "@type": "Person", name: post.author.namaLengkap }]
                        : undefined,
                }}
            />
            <div className="breadcrumbs text-sm">
                <ul>
                    <li>
                        <Link to="/">Beranda</Link>
                    </li>
                    <li>
                        <Link to="/blog">Blog</Link>
                    </li>
                    <li>{post?.title || "Detail"}</li>
                </ul>
            </div>

            <h1 className="mt-4 text-3xl md:text-4xl font-bold text-base-content">{post?.title}</h1>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-base-content/70">
                <span className="badge badge-outline">{post?.category?.name || "Umum"}</span>
                <span>•</span>
                <span>{fmtDate(post?.createdAt)}</span>
                {post?.author?.namaLengkap ? (
                    <>
                        <span>•</span>
                        <span>oleh {post.author.namaLengkap}</span>
                    </>
                ) : null}
                <span>•</span>
                <span>{typeof post?.viewCount === "number" ? post.viewCount : 0} views</span>
            </div>

            {post?.thumbnail ? (
                <div className="mt-6">
                    <img src={post.thumbnail} alt={post?.title || "Thumbnail"} className="w-full h-auto rounded-xl shadow" />
                </div>
            ) : null}

            <div className="mt-8 card bg-base-100 shadow">
                <div className="card-body">
                    <div className="whitespace-pre-wrap leading-relaxed text-base-content">{post?.content || ""}</div>

                    {Array.isArray(post?.tags) && post.tags.length ? (
                        <div className="mt-6 flex flex-wrap gap-2">
                            {post.tags.map((t) => (
                                <span key={t.id} className="badge badge-ghost">
                                    #{t.name}
                                </span>
                            ))}
                        </div>
                    ) : null}

                    <div className="card-actions justify-end mt-6">
                        <Link to="/blog" className="btn btn-ghost">
                            Kembali
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    )
}
