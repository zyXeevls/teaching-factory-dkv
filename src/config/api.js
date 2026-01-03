// API Configuration
const normalizeBaseUrl = (value) => {
    const v = String(value || "").trim()
    if (!v) return ""
    return v.endsWith("/") ? v.slice(0, -1) : v
}

export const API_CONFIG = {
    BASE_URL: normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL),
    ENDPOINTS: {
        AUTH: {
            LOGIN: "/auth/login",
            REGISTER: "/auth/register",
            ME: "/auth/me",
            LOGOUT: "/auth/logout",
        },
    },
};

export default API_CONFIG;
