import { useEffect, useMemo, useRef, useState } from "react"
import { AlertCircle, ImagePlus, Loader2, LogOut, Trash2 } from "lucide-react"
import StudentBottomNav from "@/components/siswa/SiswaBottomNav"
import { useAuth } from "@/context/AuthContext"
import API_CONFIG from "@/config/api"
import axios from "axios"

export default function StudentProfilePage() {
    const { user, logout, checkAuthStatus } = useAuth()

    const CACHE_TTL_MS = 5 * 60 * 1000
    const cacheKey = useMemo(() => {
        const id = user?.id
        const username = user?.username
        if (!id && !username) return ""
        return `studentProfileCache:${id || username}`
    }, [user?.id, user?.username])

    const fileInputRef = useRef(null)

    const [profileLoading, setProfileLoading] = useState(true)
    const [profileError, setProfileError] = useState("")
    const [profile, setProfile] = useState(null)

    const [selectedFile, setSelectedFile] = useState(null)
    const [previewUrl, setPreviewUrl] = useState("")
    const [uploading, setUploading] = useState(false)
    const [uploadError, setUploadError] = useState("")
    const [deletingPhoto, setDeletingPhoto] = useState(false)

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    const authHeaders = useMemo(() => {
        const token = localStorage.getItem("token")
        return token ? { Authorization: `Bearer ${token}` } : {}
    }, [])

    const serverBaseUrl = useMemo(() => {
        const base = String(API_CONFIG?.BASE_URL || "").trim()
        if (!base) return ""
        return base.endsWith("/api") ? base.slice(0, -4) : base
    }, [])

    const imageUrl = useMemo(() => {
        const raw = profile?.image || user?.image
        if (!raw) return ""
        const v = String(raw).trim()
        if (!v) return ""
        if (/^(https?:\/\/|data:)/i.test(v)) return v
        if (!serverBaseUrl) return ""
        const normalized = v.replaceAll("\\\\", "/").replace(/^\/+/, "")
        return `${serverBaseUrl}/${normalized}`
    }, [profile?.image, user?.image, serverBaseUrl])

    const loadCache = () => {
        if (!cacheKey) return { hit: false, fresh: false }
        try {
            const raw = sessionStorage.getItem(cacheKey)
            if (!raw) return { hit: false, fresh: false }
            const parsed = JSON.parse(raw)
            const ts = Number(parsed?.ts || 0)
            const fresh = ts > 0 && Date.now() - ts < CACHE_TTL_MS

            if (parsed?.data) {
                setProfile(parsed.data)
                setProfileError("")
                setProfileLoading(false)
                return { hit: true, fresh }
            }
        } catch {
            // ignore
        }
        return { hit: false, fresh: false }
    }

    const saveCache = (data) => {
        if (!cacheKey) return
        try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data }))
        } catch {
            // ignore
        }
    }

    const fetchProfile = async ({ showLoading } = { showLoading: true }) => {
        try {
            if (showLoading) setProfileLoading(true)
            setProfileError("")
            const res = await axios.get(`${API_CONFIG.BASE_URL}/users/me`, { headers: authHeaders })
            const next = res?.data?.data || null
            setProfile(next)
            saveCache(next)
        } catch (e) {
            setProfileError(e?.response?.data?.message || e?.message || "Gagal memuat profile")
        } finally {
            if (showLoading) setProfileLoading(false)
        }
    }

    useEffect(() => {
        const { hit, fresh } = loadCache()
        if (fresh) return
        fetchProfile({ showLoading: !hit })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cacheKey])

    useEffect(() => {
        if (!selectedFile) {
            setPreviewUrl("")
            return
        }
        const url = URL.createObjectURL(selectedFile)
        setPreviewUrl(url)
        return () => URL.revokeObjectURL(url)
    }, [selectedFile])

    const onPickFile = () => {
        setUploadError("")
        fileInputRef.current?.click?.()
    }

    const onFileChange = (e) => {
        const file = e?.target?.files?.[0]
        if (!file) return

        // basic client-side checks (backend still validates)
        if (!String(file.type || "").startsWith("image/")) {
            setUploadError("File harus berupa gambar")
            e.target.value = ""
            return
        }

        const max = 2 * 1024 * 1024
        if (file.size > max) {
            setUploadError("Ukuran file terlalu besar. Maksimal 2MB")
            e.target.value = ""
            return
        }

        setSelectedFile(file)
    }

    const uploadPhoto = async () => {
        if (!selectedFile) {
            setUploadError("Pilih file foto dulu")
            return
        }

        try {
            setUploading(true)
            setUploadError("")

            const fd = new FormData()
            fd.append("photo", selectedFile)

            await axios.put(`${API_CONFIG.BASE_URL}/users/me/photo`, fd, {
                headers: {
                    ...authHeaders,
                },
            })

            setSelectedFile(null)
            if (fileInputRef.current) fileInputRef.current.value = ""

            await fetchProfile()
            await checkAuthStatus()
        } catch (e) {
            setUploadError(e?.response?.data?.message || e?.message || "Gagal upload foto")
        } finally {
            setUploading(false)
        }
    }

    const deletePhoto = async () => {
        const ok = window.confirm("Hapus foto profil?")
        if (!ok) return

        try {
            setDeletingPhoto(true)
            setUploadError("")
            await axios.delete(`${API_CONFIG.BASE_URL}/users/me/photo`, { headers: authHeaders })

            setSelectedFile(null)
            if (fileInputRef.current) fileInputRef.current.value = ""

            await fetchProfile()
            await checkAuthStatus()
        } catch (e) {
            setUploadError(e?.response?.data?.message || e?.message || "Gagal menghapus foto")
        } finally {
            setDeletingPhoto(false)
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 pb-24">
            <div className="max-w-5xl mx-auto px-4 py-6">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
                        <p className="mt-1 text-sm text-gray-600">Informasi akun siswa.</p>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={handleLogout}>
                        <LogOut className="w-4 h-4" />
                        Logout
                    </button>
                </div>

                {profileError ? (
                    <div className="alert alert-error mt-4">
                        <AlertCircle className="w-5 h-5" />
                        <span className="text-sm whitespace-pre-line">{profileError}</span>
                    </div>
                ) : null}

                <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="bg-white border border-gray-200 rounded-xl p-4">
                        <div className="flex items-center gap-4">
                            <div className="avatar">
                                <div className="w-16 rounded-full ring-2 ring-gray-200">
                                    {previewUrl || imageUrl ? (
                                        <img src={previewUrl || imageUrl} alt="Foto Profil" />
                                    ) : (
                                        <div className="w-16 h-16 bg-gray-100 flex items-center justify-center text-gray-600 font-bold">
                                            {String(user?.namaLengkap || "?").charAt(0).toUpperCase()}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="min-w-0">
                                <p className="text-sm font-bold text-gray-900 truncate">{user?.namaLengkap || "-"}</p>
                                <p className="text-xs text-gray-600 truncate">@{user?.username || "-"}</p>
                                <p className="text-xs text-gray-500 mt-1">{user?.kelas || "-"}</p>
                            </div>
                        </div>

                        <div className="mt-4 space-y-2">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={onFileChange}
                            />

                            <div className="flex flex-wrap gap-2">
                                <button type="button" className="btn btn-outline btn-sm" onClick={onPickFile} disabled={uploading || deletingPhoto}>
                                    <ImagePlus className="w-4 h-4" />
                                    Pilih Foto
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={uploadPhoto}
                                    disabled={!selectedFile || uploading || deletingPhoto}
                                >
                                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                                    {uploading ? "Mengupload..." : "Upload"}
                                </button>
                                <button
                                    type="button"
                                    className="btn btn-error btn-sm"
                                    onClick={deletePhoto}
                                    disabled={deletingPhoto || uploading || !(profile?.image || user?.image)}
                                >
                                    {deletingPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                    {deletingPhoto ? "Menghapus..." : "Hapus"}
                                </button>
                            </div>

                            {selectedFile ? (
                                <div className="text-xs text-gray-600">File dipilih: <b>{selectedFile.name}</b></div>
                            ) : null}

                            {uploadError ? (
                                <div className="text-xs text-red-600 whitespace-pre-line">{uploadError}</div>
                            ) : null}
                            <div className="text-xs text-gray-500">Format: JPG/PNG/WebP/GIF • Maks 2MB</div>
                        </div>
                    </div>

                    <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-4">
                        {profileLoading ? (
                            <div className="flex w-52 flex-col gap-4">
                                <div className="skeleton h-32 w-full"></div>
                                <div className="skeleton h-4 w-28"></div>
                                <div className="skeleton h-4 w-full"></div>
                                <div className="skeleton h-4 w-full"></div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <p className="text-xs text-gray-500">Nama</p>
                                    <p className="text-sm font-semibold text-gray-900">{profile?.namaLengkap || user?.namaLengkap || "-"}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500">Username</p>
                                    <p className="text-sm font-semibold text-gray-900">{profile?.username || user?.username || "-"}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500">NISN</p>
                                    <p className="text-sm font-semibold text-gray-900">{profile?.nisn || user?.nisn || "-"}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500">Kelas</p>
                                    <p className="text-sm font-semibold text-gray-900">{profile?.kelas || user?.kelas || "-"}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500">Role</p>
                                    <p className="text-sm font-semibold text-gray-900">{profile?.role || user?.role || "-"}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500">Bergabung</p>
                                    <p className="text-sm font-semibold text-gray-900">
                                        {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString("id-ID") : "-"}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <StudentBottomNav />
        </div>
    )
}
