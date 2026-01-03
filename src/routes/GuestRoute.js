import { Navigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import PropTypes from "prop-types"

export default function GuestRoute({ children }) {
    const { isAuthenticated, user, loading } = useAuth()

    if (loading) return null

    if (!isAuthenticated || !user) return children

    if (user.role === "ADMIN") {
        const lastRoute =
            localStorage.getItem("lastRoute_admin") || localStorage.getItem("lastRoute")

        if (lastRoute && lastRoute.startsWith("/admin")) {
            localStorage.setItem("lastRoute_admin", lastRoute)
            return <Navigate to={lastRoute} replace />
        }

        return <Navigate to="/admin/dashboard" replace />
    }

    if (user.role === "SISWA") {
        const lastRoute =
            localStorage.getItem("lastRoute_siswa") || localStorage.getItem("lastRoute")

        if (lastRoute && lastRoute.startsWith("/siswa")) {
            localStorage.setItem("lastRoute_siswa", lastRoute)
            return <Navigate to={lastRoute} replace />
        }

        return <Navigate to="/siswa/dashboard" replace />
    }

    return <Navigate to="/" replace />
}

GuestRoute.propTypes = {
    children: PropTypes.node.isRequired,
}