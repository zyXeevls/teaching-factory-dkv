import axios from "axios"
import API_CONFIG from "@/config/api"

const authHeaders = () => {
    const token = localStorage.getItem("token")
    return token ? { Authorization: `Bearer ${token}` } : {}
}

export const jobsheetJawabanService = {
    list: async () => {
        const res = await axios.get(`${API_CONFIG.BASE_URL}/jobsheet/jawaban`, { headers: authHeaders() })
        return Array.isArray(res?.data?.data) ? res.data.data : []
    },
    detail: async (id) => {
        const res = await axios.get(`${API_CONFIG.BASE_URL}/jobsheet/jawaban/${id}`, { headers: authHeaders() })
        return res?.data?.data || null
    },
}
