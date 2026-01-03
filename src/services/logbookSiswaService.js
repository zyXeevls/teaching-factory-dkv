import axios from "axios"
import API_CONFIG from "@/config/api"

const authHeaders = () => {
    const token = localStorage.getItem("token")
    return token ? { Authorization: `Bearer ${token}` } : {}
}

export const logbookSiswaService = {
    async listMine() {
        const res = await axios.get(`${API_CONFIG.BASE_URL}/logbook/my-logbooks`, { headers: authHeaders() })
        return Array.isArray(res?.data?.data) ? res.data.data : []
    },

    async create(payload) {
        const res = await axios.post(`${API_CONFIG.BASE_URL}/logbook`, payload, { headers: authHeaders() })
        return res?.data?.data || null
    },

    async update(id, payload) {
        const res = await axios.put(`${API_CONFIG.BASE_URL}/logbook/${encodeURIComponent(id)}`, payload, { headers: authHeaders() })
        return res?.data?.data || null
    },

    async remove(id) {
        const res = await axios.delete(`${API_CONFIG.BASE_URL}/logbook/${encodeURIComponent(id)}`, { headers: authHeaders() })
        return res?.data || null
    },
}
