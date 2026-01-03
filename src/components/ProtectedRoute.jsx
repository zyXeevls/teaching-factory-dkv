import { Navigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"
import propTypes from "prop-types"

export default function ProtectedRoute({ children, requiredRole }) {
    const { isAuthenticated, loading, user } = useAuth()

    // Jika masih loading, tampilkan loading page
    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-base-200">
                <div className="text-center">
                    <div className="loading loading-lg loading-spinner text-primary"></div>
                    <p className="mt-4 text-gray-600">Memuat...</p>
                </div>
            </div>
        )
    }

    // Jika tidak authenticate, redirect ke login
    if (!isAuthenticated) {
        return <Navigate to="/login" replace />
    }

    // Jika ada required role dan user role tidak sesuai, redirect ke home
    if (requiredRole && user?.role !== requiredRole) {
        return <Navigate to="/" replace />
    }

    return children
}

ProtectedRoute.propTypes = {
    children: propTypes.node.isRequired,
    requiredRole: propTypes.string
}