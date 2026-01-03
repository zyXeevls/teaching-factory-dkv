import axios from "axios"
import API_CONFIG from "@/config/api"

const DEFAULT_TTL_MS = 2 * 60 * 1000

const canUseStorage = () => typeof window !== "undefined" && typeof window.sessionStorage !== "undefined"

const memoryCache = new Map()

const getTokenPrefix = () => {
    const token = localStorage.getItem("token")
    if (!token) return "no-token"
    return token.slice(0, 12)
}

const scopeKey = (scope) => {
    const s = String(scope || "").trim()
    return s ? s : `t_${getTokenPrefix()}`
}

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
        // ignore
    }
}

const cacheKeys = {
    list: ({ scope, page, limit, published }) => {
        const pub = typeof published === "boolean" ? String(published) : "all"
        return `cache:adminPosts:${scopeKey(scope)}:list:p${page}:l${limit}:pub${pub}`
    },
}

const authHeaders = () => {
    const token = localStorage.getItem("token")
    return token ? { Authorization: `Bearer ${token}` } : {}
}

export const postAdminService = {
    peekListCache({ page = 1, limit = 10, published, ttlMs = DEFAULT_TTL_MS, scope } = {}) {
        const key = cacheKeys.list({ scope, page, limit, published })
        return readCache(key, ttlMs)
    },

    clearListCache({ scope } = {}) {
        const prefix = `cache:adminPosts:${scopeKey(scope)}:list:`

        for (const key of memoryCache.keys()) {
            if (String(key).startsWith(prefix)) memoryCache.delete(key)
        }

        if (!canUseStorage()) return
        try {
            const keysToRemove = []
            for (let i = 0; i < window.sessionStorage.length; i++) {
                const k = window.sessionStorage.key(i)
                if (k && k.startsWith(prefix)) keysToRemove.push(k)
            }
            keysToRemove.forEach((k) => window.sessionStorage.removeItem(k))
        } catch {
            // ignore
        }
    },

    async list({ page = 1, limit = 10, published } = {}) {
        const params = { page, limit }
        if (typeof published === "boolean") params.published = String(published)

        const res = await axios.get(`${API_CONFIG.BASE_URL}/posts/admin`, {
            headers: authHeaders(),
            params,
        })

        return {
            items: Array.isArray(res?.data?.data) ? res.data.data : [],
            meta: res?.data?.meta || null,
        }
    },

    async listCached({ page = 1, limit = 10, published, ttlMs = DEFAULT_TTL_MS, force = false, scope } = {}) {
        const key = cacheKeys.list({ scope, page, limit, published })
        if (!force) {
            const cached = readCache(key, ttlMs)
            if (cached) return { ...cached, _fromCache: true }
        }

        const fresh = await this.list({ page, limit, published })
        writeCache(key, fresh)
        return { ...fresh, _fromCache: false }
    },

    async create(payload) {
        const res = await axios.post(`${API_CONFIG.BASE_URL}/posts/admin`, payload, {
            headers: authHeaders(),
        })
        return res?.data?.data || null
    },

    async uploadThumbnail(file) {
        const form = new FormData()
        form.append("photo", file)

        const res = await axios.post(`${API_CONFIG.BASE_URL}/posts/admin/thumbnail`, form, {
            headers: {
                ...authHeaders(),
            },
        })

        return res?.data?.data || null
    },
}
