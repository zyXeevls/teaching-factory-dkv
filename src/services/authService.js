import API_CONFIG from "../config/api"

// captchaToken dihapus karena tidak dipakai
export const authService = {
    login: async (username, password,) => {
        try {
            const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.AUTH.LOGIN}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ username, password }),
                credentials: "include"
            })

            const data = await res.json()

            if (!res.ok) {
                throw new Error(data.message || "Login gagal")
            }

            if (data.token) {
                localStorage.setItem("token", data.token)
            }

            // Return dengan format { user: data.data, token: data.token }
            return {
                user: data.data,
                token: data.token,
                message: data.message
            }
        } catch (error) {
            // Handle network errors
            if (error instanceof TypeError && error.message === "Failed to fetch") {
                throw new Error("Server down. Please try again later.")
            }
            throw error
        }
    },

    register: async (userData) => {
        try {
            const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.AUTH.REGISTER}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(userData),
            })

            const data = await res.json()

            if (!res.ok) {
                throw new Error(data.message || "Register gagal")
            }

            return data
        } catch (error) {
            if (error instanceof TypeError && error.message === "Failed to fetch") {
                throw new Error("Server down. Please try again later.")
            }
            throw error
        }
    },

    logout: () => {
        localStorage.removeItem("token");
    },

    getMe: async () => {
        try {
            const token = localStorage.getItem("token")

            const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.AUTH.ME}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            })

            if (!res.ok) {
                throw new Error("Gagal mengambil data user")
            }

            const json = await res.json()
            // Backend mengembalikan { message, data: user }
            // Normalisasi supaya AuthContext selalu menyimpan user object.
            return json?.data ?? json?.user ?? json
        } catch (error) {
            if (error instanceof TypeError && error.message === "Failed to fetch") {
                throw new Error("Server down. Please try again later.")
            }
            throw error
        }
    },

    getToken: () => localStorage.getItem("token"),
}