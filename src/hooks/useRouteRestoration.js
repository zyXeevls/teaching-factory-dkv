import { useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/context/AuthContext"

export function useRouteRestoration() {
    const navigate = useNavigate()
    const { isAuthenticated, user, loading } = useAuth()

    useEffect(() => {
        // Tunggu sampai auth loading selesai
        if (loading) return

        // restore last route 
        if (isAuthenticated && user) {
            const lastRoute = localStorage.getItem("lastRoute")

            // Validasi lastRoute sesuai dengan role user
            if (lastRoute) {
                if (user.role === "ADMIN" && lastRoute.includes("/admin")) {
                    navigate(lastRoute, { replace: true })
                } else if (user.role === "SISWA" && lastRoute.includes("/siswa")) {
                    navigate(lastRoute, { replace: true })
                }
            }
        }
    }, [isAuthenticated, user, loading, navigate])
}
