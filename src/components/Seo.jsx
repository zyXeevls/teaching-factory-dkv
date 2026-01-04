import { Helmet } from "react-helmet-async"
import PropTypes from "prop-types"
import { useLocation } from "react-router-dom"

const SITE = {
    name: "TEFA DKV Skensa",
    baseUrl: "https://tefadkvskensa.my.id",
    titleTemplate: "%s | TEFA DKV Skensa",
    defaultTitle: "TEFA DKV Skensa",
    defaultDescription:
        "Teaching Factory Desain Komunikasi Visual (TEFA DKV) SMKN 1 Rangkasbitung — dokumentasi kegiatan, karya siswa, dan layanan produksi kreatif.",
    defaultImagePath: "/logo-dkv.svg",
}

const normalizeBaseUrl = (value) => {
    const v = String(value || "").trim()
    if (!v) return ""
    return v.endsWith("/") ? v.slice(0, -1) : v
}

const toAbsoluteUrl = (pathOrUrl) => {
    const v = String(pathOrUrl || "").trim()
    if (!v) return ""
    if (/^https?:\/\//i.test(v)) return v
    if (v.startsWith("/")) return `${SITE.baseUrl}${v}`
    return `${SITE.baseUrl}/${v}`
}

export default function Seo({
    title,
    description,
    image,
    type = "website",
    noIndex = false,
    includeSearch = false,
    jsonLd,
}) {
    const location = useLocation()

    const resolvedBaseUrl = (() => {
        try {
            const fromEnv = normalizeBaseUrl(import.meta?.env?.VITE_SITE_URL)
            return fromEnv || SITE.baseUrl
        } catch {
            return SITE.baseUrl
        }
    })()

    const resolvedTitle = (() => {
        const t = String(title || "").trim()
        if (!t) return SITE.defaultTitle
        if (t.toLowerCase().includes(SITE.name.toLowerCase())) return t
        return SITE.titleTemplate.replace("%s", t)
    })()
    const resolvedDescription = description || SITE.defaultDescription

    const canonical = (() => {
        const path = location?.pathname || "/"
        const search = includeSearch ? location?.search || "" : ""
        return `${resolvedBaseUrl}${path}${search}`
    })()

    const resolvedImage = toAbsoluteUrl(image || SITE.defaultImagePath)

    return (
        <Helmet>
            <title>{resolvedTitle}</title>
            <meta name="description" content={resolvedDescription} />
            <link rel="canonical" href={canonical} />

            <meta name="robots" content={noIndex ? "noindex,nofollow" : "index,follow"} />

            <meta property="og:site_name" content={SITE.name} />
            <meta property="og:type" content={type || "website"} />
            <meta property="og:title" content={resolvedTitle} />
            <meta property="og:description" content={resolvedDescription} />
            <meta property="og:url" content={canonical} />
            {resolvedImage ? <meta property="og:image" content={resolvedImage} /> : null}

            <meta name="twitter:card" content={resolvedImage ? "summary_large_image" : "summary"} />
            <meta name="twitter:title" content={resolvedTitle} />
            <meta name="twitter:description" content={resolvedDescription} />
            {resolvedImage ? <meta name="twitter:image" content={resolvedImage} /> : null}

            {jsonLd ? (
                <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
            ) : null}
        </Helmet>
    )
}

Seo.propTypes = {
    title: PropTypes.string,
    description: PropTypes.string,
    image: PropTypes.string,
    type: PropTypes.oneOf(["website", "article"]),
    noIndex: PropTypes.bool,
    includeSearch: PropTypes.bool,
    jsonLd: PropTypes.object,
}