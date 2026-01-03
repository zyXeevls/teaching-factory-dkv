import axios from "axios"
import API_CONFIG from "@/config/api"

export const feedbackService = {
    async listPublic() {
        const res = await axios.get(`${API_CONFIG.BASE_URL}/feedback/public`)
        return Array.isArray(res?.data?.data) ? res.data.data : []
    },

    async submit(payload, { photo } = {}) {
        if (photo) {
            const fd = new FormData()

            Object.entries(payload || {}).forEach(([key, value]) => {
                if (value === undefined || value === null) return
                fd.append(key, String(value))
            })

            fd.append("photo", photo)

            const res = await axios.post(`${API_CONFIG.BASE_URL}/feedback`, fd)
            return res?.data?.data || null
        }

        const res = await axios.post(`${API_CONFIG.BASE_URL}/feedback`, payload)
        return res?.data?.data || null
    },
}
