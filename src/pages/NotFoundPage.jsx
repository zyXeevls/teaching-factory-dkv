import { Link, useLocation, useNavigate } from "react-router-dom"
import Seo from "@/components/Seo"

export default function NotFoundPage() {
    const navigate = useNavigate()
    const location = useLocation()

    return (
        <div className="min-h-[70vh] pt-20">
            <Seo title="404 - Halaman tidak ditemukan" description="Halaman tidak ditemukan." noIndex />
            <div className="hero py-12">
                <div className="hero-content text-center">
                    <div className="max-w-xl">
                        <div className="text-7xl md:text-8xl font-black tracking-tight text-base-content/90">
                            404
                        </div>
                        <h1 className="mt-3 text-2xl md:text-3xl font-bold text-base-content">
                            Halaman tidak ditemukan
                        </h1>
                        <p className="mt-3 text-base md:text-lg text-base-content/70">
                            URL <span className="font-mono">{location.pathname}</span> tidak tersedia atau sudah dipindahkan.
                        </p>

                        <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                            <button type="button" className="btn btn-primary" onClick={() => navigate("/")}
                            >
                                Kembali ke Beranda
                            </button>
                            <Link to="/login" className="btn btn-outline">
                                Login
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
