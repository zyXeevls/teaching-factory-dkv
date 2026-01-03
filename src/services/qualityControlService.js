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

const cacheKeyList = (scope) => `cache:qualityControl:list:${scope}`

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

export const qualityControlService = {
    peekListCache({ token, ttlMs = DEFAULT_TTL_MS } = {}) {
        const scope = makeScope(token)
        const key = cacheKeyList(scope)
        return readCache(key, ttlMs)
    },

    clearListCache({ token } = {}) {
        const scope = makeScope(token)
        const key = cacheKeyList(scope)
        clearCache(key)
    },

    async listFresh() {
        const res = await axios.get(`${API_CONFIG.BASE_URL}/qualitycontrol`, { headers: authHeaders() })
        return Array.isArray(res?.data?.data) ? res.data.data : []
    },

    async listCached({ ttlMs = DEFAULT_TTL_MS, force = false, token } = {}) {
        const scope = makeScope(token)
        const key = cacheKeyList(scope)

        if (!force) {
            const cached = readCache(key, ttlMs)
            if (cached) return cached
        }

        const existing = inFlight.get(key)
        if (existing) return existing

        const promise = (async () => {
            const fresh = await this.listFresh()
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

    // Backwards-compatible default: list() uses cached list
    async list(options) {
        return this.listCached(options)
    },
    detail: async (id) => {
        const res = await axios.get(`${API_CONFIG.BASE_URL}/qualitycontrol/${id}`, { headers: authHeaders() })
        return res?.data?.data
    },
    create: async (payload) => {
        const res = await axios.post(`${API_CONFIG.BASE_URL}/qualitycontrol`, payload, { headers: authHeaders() })
        qualityControlService.clearListCache()
        return res?.data?.data
    },
    update: async (id, payload) => {
        const res = await axios.put(`${API_CONFIG.BASE_URL}/qualitycontrol/${id}`, payload, { headers: authHeaders() })
        qualityControlService.clearListCache()
        return res?.data?.data
    },
    remove: async (id) => {
        const res = await axios.delete(`${API_CONFIG.BASE_URL}/qualitycontrol/${id}`, { headers: authHeaders() })
        qualityControlService.clearListCache()
        return res?.data
    },
}
