import axios from "axios"
import API_CONFIG from "@/config/api"

const DEFAULT_TTL_MS = 5 * 60 * 1000

const canUseStorage = () => typeof window !== "undefined" && typeof window.sessionStorage !== "undefined"

const memoryCache = new Map()

const readCache = (key, ttlMs) => {
    const now = Date.now()

    const mem = memoryCache.get(key)
    if (mem?.ts && now - mem.ts < ttlMs) return mem.value

    if (!canUseStorage()) return null
    try {
        const raw = window.sessionStorage.getItem(key)
        if (!raw) return null
        const parsed = JSON.parse(raw)
        if (!parsed?.ts || now - parsed.ts >= ttlMs) return null
        memoryCache.set(key, parsed)
        return parsed.value
    } catch {
        return null
    }
}

const writeCache = (key, value) => {
    const payload = { ts: Date.now(), value }
    memoryCache.set(key, payload)
    if (!canUseStorage()) return
    try {
        window.sessionStorage.setItem(key, JSON.stringify(payload))
    } catch {
        // ignore storage quota / blocked
    }
}

const cacheKeys = {
    listPublished: ({ page, limit }) => `cache:posts:published:p${page}:l${limit}`,
    detail: (slugOrId) => `cache:posts:detail:${encodeURIComponent(String(slugOrId || "").trim())}`,
}

export const postService = {
    peekListPublishedCache({ page = 1, limit = 6, ttlMs = DEFAULT_TTL_MS } = {}) {
        const key = cacheKeys.listPublished({ page, limit })
        return readCache(key, ttlMs)
    },

    async listPublished({ page = 1, limit = 6 } = {}) {
        const res = await axios.get(`${API_CONFIG.BASE_URL}/posts`, {
            params: { page, limit },
        })
        return {
            items: Array.isArray(res?.data?.data) ? res.data.data : [],
            meta: res?.data?.meta || null,
        }
    },

    async listPublishedCached({ page = 1, limit = 6, ttlMs = DEFAULT_TTL_MS, force = false } = {}) {
        const key = cacheKeys.listPublished({ page, limit })
        if (!force) {
            const cached = readCache(key, ttlMs)
            if (cached) return { ...cached, _fromCache: true }
        }

        const fresh = await this.listPublished({ page, limit })
        writeCache(key, fresh)
        return { ...fresh, _fromCache: false }
    },

    async detail(slugOrId) {
        const id = encodeURIComponent(String(slugOrId || "").trim())
        const res = await axios.get(`${API_CONFIG.BASE_URL}/posts/${id}`)
        return res?.data?.data || null
    },

    peekDetailCache(slugOrId, { ttlMs = DEFAULT_TTL_MS } = {}) {
        const key = cacheKeys.detail(slugOrId)
        return readCache(key, ttlMs)
    },

    async detailCached(slugOrId, { ttlMs = DEFAULT_TTL_MS, force = false } = {}) {
        const key = cacheKeys.detail(slugOrId)
        if (!force) {
            const cached = readCache(key, ttlMs)
            if (cached) return cached
        }

        const fresh = await this.detail(slugOrId)
        if (fresh) writeCache(key, fresh)
        return fresh
    },
}
