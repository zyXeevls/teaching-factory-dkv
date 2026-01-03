import { useState, useEffect, useRef } from "react"
import { useNavigate, Link } from "react-router-dom"
import { Lock, ScanFace, AlertCircle, Loader, Eye, EyeClosed } from "lucide-react"
import { useAuth } from "@/context/AuthContext"
import { User } from "lucide-react"
import Seo from "@/components/Seo"

export default function LoginPage() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [captchaToken, setCaptchaToken] = useState("")
    const [captchaWidgetId, setCaptchaWidgetId] = useState(null)
    const { login, isAuthenticated, user } = useAuth();
    const navigate = useNavigate();

    const turnstileRef = useRef(null)
    const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY


    // Redirect ke dashboard jika sudah login
    useEffect(() => {
        if (isAuthenticated && user) {
            // Cek apakah ada lastRoute yang valid sesuai dengan role
            if (user.role === "ADMIN") {
                const lastRoute = localStorage.getItem("lastRoute_admin") || localStorage.getItem("lastRoute")
                if (lastRoute && lastRoute.startsWith("/admin")) {
                    localStorage.setItem("lastRoute_admin", lastRoute)
                    navigate(lastRoute, { replace: true })
                    return
                }
            } else if (user.role === "SISWA") {
                const lastRoute = localStorage.getItem("lastRoute_siswa") || localStorage.getItem("lastRoute")
                if (lastRoute && lastRoute.startsWith("/siswa")) {
                    localStorage.setItem("lastRoute_siswa", lastRoute)
                    navigate(lastRoute, { replace: true })
                    return
                }
            }

            // Jika tidak ada lastRoute, redirect ke dashboard default
            if (user.role === "ADMIN") {
                navigate("/admin/dashboard", { replace: true })
            } else if (user.role === "SISWA") {
                navigate("/siswa/dashboard", { replace: true })
            }
        }
    }, [isAuthenticated, user, navigate])

    // Init Cloudflare Turnstile (CAPTCHA)
    useEffect(() => {
        if (!turnstileSiteKey) return
        if (!turnstileRef.current) return

        const ensureScript = () => {
            const existing = document.querySelector('script[data-turnstile="1"]')
            if (existing) return

            const s = document.createElement('script')
            s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
            s.async = true
            s.defer = true
            s.setAttribute('data-turnstile', '1')
            document.head.appendChild(s)
        }

        ensureScript()

        const tryRender = () => {
            const api = globalThis?.turnstile
            if (!api || typeof api.render !== 'function') return false
            if (!turnstileRef.current) return false

            // Avoid duplicate render
            if (captchaWidgetId !== null) return true

            const widgetId = api.render(turnstileRef.current, {
                sitekey: turnstileSiteKey,
                appearance: 'always',
                theme: 'light',
                size: 'normal',
                callback: (token) => {
                    setCaptchaToken(String(token || ''))
                },
                'expired-callback': () => {
                    setCaptchaToken('')
                },
                'error-callback': () => {
                    setCaptchaToken('')
                },
            })

            setCaptchaWidgetId(widgetId)
            return true
        }

        // Attempt now, then retry a few times while the script loads.
        let cancelled = false
        let attempts = 0
        const timer = globalThis.setInterval(() => {
            if (cancelled) return
            attempts += 1
            if (tryRender() || attempts >= 50) {
                globalThis.clearInterval(timer)
            }
        }, 100)

        return () => {
            cancelled = true
            globalThis.clearInterval(timer)
        }
    }, [turnstileSiteKey, captchaWidgetId])

    const validateForm = () => {
        const errors = {};

        if (!username.trim()) {
            errors.username = "Username wajib diisi";
        }
        if (!password.trim()) {
            errors.password = "Password wajib diisi";
        }

        // Only require captcha when it's configured
        if (turnstileSiteKey && !captchaToken) {
            errors.captcha = "Captcha wajib diselesaikan";
        }

        return errors;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setFieldErrors({});

        const errors = validateForm();
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setLoading(true);

        try {
            const data = await login(username, password, captchaToken);
            setLoading(false);

            // Redirect ke route terakhir (per-role) atau default dashboard
            if (data.user?.role === "ADMIN") {
                const lastRoute = localStorage.getItem("lastRoute_admin") || localStorage.getItem("lastRoute")
                if (lastRoute && lastRoute.startsWith("/admin")) {
                    localStorage.setItem("lastRoute_admin", lastRoute)
                    navigate(lastRoute)
                }
                else navigate("/admin/dashboard")
            } else if (data.user?.role === "SISWA") {
                const lastRoute = localStorage.getItem("lastRoute_siswa") || localStorage.getItem("lastRoute")
                if (lastRoute && lastRoute.startsWith("/siswa")) {
                    localStorage.setItem("lastRoute_siswa", lastRoute)
                    navigate(lastRoute)
                }
                else navigate("/siswa/dashboard")
            } else {
                navigate("/")
            }
        } catch (err) {
            setError(err.message || "Login gagal. Silakan coba lagi.");
            setLoading(false);

            // Reset captcha on failed login (when available)
            try {
                if (captchaWidgetId !== null && window.turnstile?.reset) {
                    window.turnstile.reset(captchaWidgetId)
                }
            } catch {
                // ignore
            }
            setCaptchaToken("")
        }
    }

    return (
        <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4 pt-18">
            <Seo title="Login" description="Masuk ke portal TEFA DKV Skensa." noIndex />
            {/* Card */}
            <div className="card bg-white shadow-2xl">
                <div className="card-body p-8">
                    <div className="flex justify-center mb-4">
                        <div className="w-20 h-20 bg-linear-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center shadow-lg">
                            <ScanFace className="w-14 h-14 text-white" />
                        </div>
                    </div>
                    <div className="text-center mb-6">
                        <h1 className="text-3xl font-extrabold text-gray-900">Login</h1>
                        <p className="text-gray-500 text-sm mt-2">
                            Portal masuk untuk siswa dan staf dkv Skensa
                        </p>
                    </div>

                    {/* Error Alert */}
                    {error && (
                        <div
                            className="alert alert-error mb-6"
                        >
                            <AlertCircle className="w-5 h-5" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Form */}
                    <form
                        onSubmit={handleSubmit}
                        className="space-y-5"
                    >
                        {/* Username Input */}
                        <div className="form-control">
                            <label className="label">
                                <span className="label-text font-semibold text-gray-700 pb-2">Username</span>
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder="Masukkan username"
                                    className={`input input-bordered bg-white text-gray-700 w-full pl-10 focus:input-primary ${fieldErrors.username ? "input-error" : ""
                                        }`}
                                    value={username}
                                    onChange={(e) => {
                                        setUsername(e.target.value);
                                        if (fieldErrors.username) {
                                            setFieldErrors({ ...fieldErrors, username: "" });
                                        }
                                    }}
                                    disabled={loading}
                                />
                                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                            </div>
                            {fieldErrors.username && (
                                <div
                                    className="alert alert-error mt-2 py-2 px-3"
                                >
                                    <AlertCircle className="w-4 h-4" />
                                    <span className="text-sm">{fieldErrors.username}</span>
                                </div>
                            )}
                        </div>

                        {/* Password Input */}
                        <div className="form-control">
                            <label className="label pb-3 flex justify-between items-center">
                                <span className="label-text font-semibold text-gray-700">Password</span>
                                <Link
                                    to="/forgot-password"
                                    className="label-text-alt link link-hover text-blue-600"
                                >
                                    Lupa password?
                                </Link>
                            </label>
                            <div className="relative">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    placeholder="Masukkan password"
                                    className={`input input-bordered bg-white text-gray-700 w-full pl-10 pr-10 focus:input-primary ${fieldErrors.password ? "input-error" : ""
                                        }`}
                                    value={password}
                                    onChange={(e) => {
                                        setPassword(e.target.value);
                                        if (fieldErrors.password) {
                                            setFieldErrors({ ...fieldErrors, password: "" });
                                        }
                                    }}
                                    disabled={loading}
                                />
                                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                >
                                    {showPassword ? <EyeClosed /> : <Eye />}
                                </button>
                            </div>
                            {fieldErrors.password && (
                                <div
                                    className="alert alert-error mt-2 py-2 px-3"
                                >
                                    <AlertCircle className="w-4 h-4" />
                                    <span className="text-sm">{fieldErrors.password}</span>
                                </div>
                            )}
                        </div>

                        {/* Remember Me */}
                        <div className="form-control">
                            <label className="label cursor-pointer">
                                <span className="label-text text-gray-700">Ingat saya</span>
                                <input
                                    type="checkbox"
                                    className="checkbox checkbox-xs checkbox-primary"
                                    disabled={loading}
                                />
                            </label>
                        </div>

                        {/* CAPTCHA Cloudflare Turnstile */}
                        {turnstileSiteKey ? (
                            <div className="form-control">
                                <div ref={turnstileRef} />
                                {fieldErrors.captcha && (
                                    <div
                                        className="alert alert-error mt-2 py-2 px-3"
                                    >
                                        <AlertCircle className="w-4 h-4" />
                                        <span className="text-sm">{fieldErrors.captcha}</span>
                                    </div>
                                )}
                            </div>
                        ) : null}

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="btn btn-lg btn-primary w-full text-white font-semibold mt-6"
                        >
                            {loading ? (
                                <div className="flex flex-col justify-center items-center space-y-1">
                                    <Loader className="w-5 h-5 animate-spin" />
                                </div>
                            ) : (
                                "Masuk"
                            )}
                        </button>
                    </form>


                    {/* Footer */}
                    <div
                        className="mt-8 pt-6 border-t border-gray-200"
                    >
                        <p className="text-center text-xs text-gray-500">
                            Dengan masuk, Anda menyetujui{" "}
                            <Link to="#" className="text-blue-600 hover:underline">
                                Kebijakan Privasi
                            </Link>
                            {" "}dan{" "}
                            <Link to="#" className="text-blue-600 hover:underline">
                                Syarat Layanan
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}