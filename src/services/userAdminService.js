import axios from "axios"
import API_CONFIG from "@/config/api"

const authHeaders = () => {
    const token = localStorage.getItem("token")
    return token ? { Authorization: `Bearer ${token}` } : {}
}

const CACHE_KEY = "userAdmin:listSiswa"
let _listCache = { data: null, expiresAt: 0, scope: "" }
const getToken = (token) => token ?? localStorage.getItem("token")
const makeScope = (token) => {
    const t = getToken(token) // FIX: etToken -> getToken
    return t ? `t:${t.slice(-16)}` : "anon"
}

const peekListCache = (token) => {
    const now = Date.now()
    const scope = makeScope(token)

    if (_listCache.data && _listCache.expiresAt > now && _listCache.scope === scope) {
        return _listCache.data
    }

    if (typeof sessionStorage === "undefined") return null

    try {
        const raw = sessionStorage.getItem(CACHE_KEY)
        if (!raw) return null

        const parsed = JSON.parse(raw)
        if (parsed?.data && parsed?.expiresAt > now && parsed?.scope === scope) {
            _listCache = { data: parsed.data, expiresAt: parsed.expiresAt, scope: parsed.scope }
            return parsed.data
        }

        return null
    } catch (err) {
        // ignore
        void err
        return null
    }
}

const writeListCache = (token, data, ttlMs = 2 * 60 * 1000) => {
    const expiresAt = Date.now() + ttlMs
    const scope = makeScope(token)

    _listCache = { data, expiresAt, scope }

    if (typeof sessionStorage === "undefined") return
    try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ data, expiresAt, scope }))
    } catch (err) {
        //ignore
        void err
    }
}

const clearListCache = () => {
    _listCache = { data: null, expiresAt: 0, scope: "" }
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(CACHE_KEY)
}

async function listSiswaCached({ force = false, token, ttlMs } = {}) {
    if (!force) {
        const cached = peekListCache(token)
        if (cached) return cached
    }
    const data = await userAdminService.listSiswa()
    writeListCache(token, data, ttlMs)
    return data
}

export const userAdminService = {
    async listSiswa() {
        const res = await axios.get(`${API_CONFIG.BASE_URL}/users/siswa`, { headers: authHeaders() })
        return Array.isArray(res?.data?.data) ? res.data.data : []
    },

    async createSiswa(payload) {
        const res = await axios.post(`${API_CONFIG.BASE_URL}/users/siswa`, payload, { headers: authHeaders() })
        return res?.data?.data || null
    },

    async updateSiswa(id, payload) {
        const res = await axios.put(`${API_CONFIG.BASE_URL}/users/siswa/${encodeURIComponent(id)}`, payload, { headers: authHeaders() })
        return res?.data?.data || null
    },

    async uploadSiswaPhoto(id, file) {
        const form = new FormData()
        form.append("photo", file)

        const res = await axios.put(`${API_CONFIG.BASE_URL}/users/siswa/${encodeURIComponent(id)}/photo`, form, {
            headers: {
                ...authHeaders(),
            },
        })

        clearListCache()
        return res?.data?.data || null
    },

    async deleteSiswaPhoto(id) {
        const res = await axios.delete(`${API_CONFIG.BASE_URL}/users/siswa/${encodeURIComponent(id)}/photo`, { headers: authHeaders() })
        clearListCache()
        return res?.data?.data || null
    },

    async deleteSiswa(id) {
        const res = await axios.delete(`${API_CONFIG.BASE_URL}/users/siswa/${encodeURIComponent(id)}`, { headers: authHeaders() })
        return res?.data || null
    },

    listSiswaCached,
    peekListCache,
    clearListCache,
}