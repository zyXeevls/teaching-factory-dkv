// API Configuration
const normalizeBaseUrl = (value) => {
    const v = String(value || "").trim()
    if (!v) return ""
    return v.endsWith("/") ? v.slice(0, -1) : v
}

export const API_CONFIG = {
    BASE_URL: (() => {
        const fromEnv = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL)
        if (fromEnv) return fromEnv

        // Sensible defaults:
        // - dev: assume local backend on :3000
        // - prod: assume backend is served behind same-origin /api (via reverse proxy/rewrites)
        return import.meta.env.DEV ? "http://localhost:3000/api" : "/api"
    })(),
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
