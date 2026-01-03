import axios from "axios"
import API_CONFIG from "@/config/api"

const DEFAULT_TTL_MS = 2 * 60 * 1000

const canUseStorage = () => typeof window !== "undefined" && typeof window.sessionStorage !== "undefined"

const memoryCache = new Map()
const inFlight = new Map()

const getToken = (token) => token ?? (typeof window !== "undefined" ? window.localStorage.getItem("token") : null)

const makeScope = (token) => {
    const t = String(getToken(token) || "")
    return t ? `t:${t.slice(-16)}` : "anon"
}

const cacheKeyListAll = (scope) => `cache:kehadiranKinerja:listAll:${scope}`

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

const clearCache = (key) => {
    memoryCache.delete(key)
    if (!canUseStorage()) return
    try {
        window.sessionStorage.removeItem(key)
    } catch {
        // ignore
    }
}

const authHeaders = () => {
    const token = localStorage.getItem("token")
    return token ? { Authorization: `Bearer ${token}` } : {}
}

export const kehadiranKinerjaAdminService = {
    peekListAllCache({ token, ttlMs = DEFAULT_TTL_MS } = {}) {
        const scope = makeScope(token)
        const key = cacheKeyListAll(scope)
        return readCache(key, ttlMs)
    },

    clearListAllCache({ token } = {}) {
        const scope = makeScope(token)
        const key = cacheKeyListAll(scope)
        clearCache(key)
    },

    async listAllFresh() {
        const res = await axios.get(`${API_CONFIG.BASE_URL}/kehadirankinerja`, { headers: authHeaders() })
        return Array.isArray(res?.data?.data) ? res.data.data : []
    },

    async listAllCached({ ttlMs = DEFAULT_TTL_MS, force = false, token } = {}) {
        const scope = makeScope(token)
        const key = cacheKeyListAll(scope)

        if (!force) {
            const cached = readCache(key, ttlMs)
            if (cached) return cached
        }

        const existing = inFlight.get(key)
        if (existing) return existing

        const promise = (async () => {
            const fresh = await this.listAllFresh()
            writeCache(key, fresh)
            return fresh
        })()

        inFlight.set(key, promise)
        try {
            return await promise
        } finally {
            inFlight.delete(key)
        }
    },

    // Backwards-compatible default: listAll() uses cached list
    async listAll(options) {
        return this.listAllCached(options)
    },

    async detail(id) {
        const res = await axios.get(`${API_CONFIG.BASE_URL}/kehadirankinerja/${encodeURIComponent(id)}`, { headers: authHeaders() })
        return res?.data?.data || null
    },

    async create(payload) {
        const res = await axios.post(`${API_CONFIG.BASE_URL}/kehadirankinerja`, payload, { headers: authHeaders() })
        kehadiranKinerjaAdminService.clearListAllCache()
        return res?.data?.data || null
    },

    async update(id, payload) {
        const res = await axios.put(`${API_CONFIG.BASE_URL}/kehadirankinerja/${encodeURIComponent(id)}`, payload, { headers: authHeaders() })
        kehadiranKinerjaAdminService.clearListAllCache()
        return res?.data?.data || null
    },

    async remove(id) {
        const res = await axios.delete(`${API_CONFIG.BASE_URL}/kehadirankinerja/${encodeURIComponent(id)}`, { headers: authHeaders() })
        kehadiranKinerjaAdminService.clearListAllCache()
        return res?.data || null
    },

    async upsertKehadiranItem(id, payload) {
        const res = await axios.put(`${API_CONFIG.BASE_URL}/kehadirankinerja/${encodeURIComponent(id)}/kehadiran-item`, payload, {
            headers: authHeaders(),
        })
        kehadiranKinerjaAdminService.clearListAllCache()
        return res?.data?.data || null
    },
}
