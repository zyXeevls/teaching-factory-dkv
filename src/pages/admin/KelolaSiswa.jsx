import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { motion } from "framer-motion"
import { AlertCircle, Eye, ImagePlus, Loader2, Plus, Save, Search, Trash2, Edit2, X } from "lucide-react"
import AdminSidebar from "@/components/admin/AdminSidebar"
import AdminTopbar from "@/components/admin/AdminTopbar"
import API_CONFIG from "@/config/api"
import { userAdminService } from "@/services/userAdminService"

export default function KelolaSiswa() {
    const { user, logout } = useAuth()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)
    const [students, setStudents] = useState([])
    const [filteredStudents, setFilteredStudents] = useState([])
    const [loading, setLoading] = useState(true)
    const [fetchError, setFetchError] = useState("")
    const [loadingTooLong, setLoadingTooLong] = useState(false)
    const [searchTerm, setSearchTerm] = useState("")
    const [selectedKelas, setSelectedKelas] = useState("")
    const [kelasOptions, setKelasOptions] = useState([])
    const [currentPage, setCurrentPage] = useState(1)
    const itemsPerPage = 10

    const [modalOpen, setModalOpen] = useState(false)
    const [modalMode, setModalMode] = useState("view") // view | create | edit
    const [selectedStudent, setSelectedStudent] = useState(null)
    const [formError, setFormError] = useState("")
    const [saving, setSaving] = useState(false)
    const [form, setForm] = useState({ namaLengkap: "", username: "", nisn: "", kelas: "", password: "" })

    const photoInputRef = useRef(null)
    const [selectedPhoto, setSelectedPhoto] = useState(null)
    const [photoPreviewUrl, setPhotoPreviewUrl] = useState("")
    const [photoError, setPhotoError] = useState("")
    const [photoDeleting, setPhotoDeleting] = useState(false)

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    const withTimeout = useCallback((promise, ms, label = "Permintaan") => {
        let timer
        const timeoutPromise = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(`${label} timeout setelah ${Math.round(ms / 1000)} detik`)), ms)
        })
        return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer))
    }, [])

    const fetchStudents = useCallback(
        async ({ force = false } = {}) => {
            let hintTimer
            try {
                setLoading(true)
                setLoadingTooLong(false)
                setFetchError("")

                hintTimer = setTimeout(() => setLoadingTooLong(true), 8000)

                const siswaData = await withTimeout(
                    userAdminService.listSiswaCached({
                        force,
                        ttlMs: 5 * 60 * 1000,
                    }),
                    15000,
                    "Memuat data siswa"
                )

                setStudents(Array.isArray(siswaData) ? siswaData : [])

                const uniqueKelas = [...new Set((Array.isArray(siswaData) ? siswaData : []).map((s) => s?.kelas).filter(Boolean))]
                setKelasOptions(uniqueKelas)
                setFilteredStudents(Array.isArray(siswaData) ? siswaData : [])
            } catch (error) {
                console.error("Error fetching students:", error)
                setStudents([])
                setFilteredStudents([])
                setKelasOptions([])
                setFetchError(error?.response?.data?.message || error?.message || "Gagal memuat data siswa")
            } finally {
                clearTimeout(hintTimer)
                setLoading(false)
            }
        },
        [withTimeout]
    )

    useEffect(() => {
        fetchStudents()
    }, [fetchStudents])

    const serverBaseUrl = useMemo(() => {
        const base = String(API_CONFIG?.BASE_URL || "").trim()
        if (!base) return ""
        return base.endsWith("/api") ? base.slice(0, -4) : base
    }, [])

    const imageUrl = (rawPath) => {
        if (!rawPath) return ""
        const raw = String(rawPath).trim()
        if (!raw) return ""
        if (/^(https?:\/\/|data:)/i.test(raw)) return raw
        if (!serverBaseUrl) return ""
        const normalized = raw.replaceAll("\\\\", "/").replace(/^\/+/, "")
        return `${serverBaseUrl}/${normalized}`
    }

    const openCreate = () => {
        setModalMode("create")
        setSelectedStudent(null)
        setFormError("")
        setPhotoError("")
        setSelectedPhoto(null)
        setPhotoPreviewUrl("")
        if (photoInputRef.current) photoInputRef.current.value = ""
        setForm({ namaLengkap: "", username: "", nisn: "", kelas: "", password: "" })
        setModalOpen(true)
    }

    const openView = (student) => {
        setModalMode("view")
        setSelectedStudent(student)
        setFormError("")
        setPhotoError("")
        setSelectedPhoto(null)
        setPhotoPreviewUrl("")
        if (photoInputRef.current) photoInputRef.current.value = ""
        setModalOpen(true)
    }

    const openEdit = (student) => {
        setModalMode("edit")
        setSelectedStudent(student)
        setFormError("")
        setPhotoError("")
        setSelectedPhoto(null)
        setPhotoPreviewUrl("")
        if (photoInputRef.current) photoInputRef.current.value = ""
        setForm({
            namaLengkap: student?.namaLengkap || "",
            username: student?.username || "",
            nisn: student?.nisn || "",
            kelas: student?.kelas || "",
            password: "",
        })
        setModalOpen(true)
    }

    const closeModal = () => {
        setModalOpen(false)
        setFormError("")
        setPhotoError("")
        setSelectedPhoto(null)
        setPhotoPreviewUrl("")
        if (photoInputRef.current) photoInputRef.current.value = ""
    }

    useEffect(() => {
        if (!selectedPhoto) {
            setPhotoPreviewUrl("")
            return
        }
        const url = URL.createObjectURL(selectedPhoto)
        setPhotoPreviewUrl(url)
        return () => URL.revokeObjectURL(url)
    }, [selectedPhoto])

    const onPickPhoto = () => {
        setPhotoError("")
        photoInputRef.current?.click?.()
    }

    const onPhotoChange = (e) => {
        const file = e?.target?.files?.[0]
        if (!file) return

        if (!String(file.type || "").startsWith("image/")) {
            setPhotoError("File harus berupa gambar")
            e.target.value = ""
            return
        }

        const max = 2 * 1024 * 1024
        if (file.size > max) {
            setPhotoError("Ukuran file terlalu besar. Maksimal 2MB")
            e.target.value = ""
            return
        }

        setSelectedPhoto(file)
    }

    const deleteStudentPhoto = async () => {
        if (!selectedStudent?.id) {
            setPhotoError("ID siswa tidak valid")
            return
        }
        const ok = window.confirm("Hapus foto profil siswa?")
        if (!ok) return

        try {
            setPhotoDeleting(true)
            setPhotoError("")
            const updated = await userAdminService.deleteSiswaPhoto(selectedStudent.id)
            setSelectedStudent(updated || { ...selectedStudent, image: null })
            setSelectedPhoto(null)
            if (photoInputRef.current) photoInputRef.current.value = ""
            await fetchStudents({ force: true })
        } catch (e) {
            setPhotoError(e?.response?.data?.message || e?.message || "Gagal menghapus foto")
        } finally {
            setPhotoDeleting(false)
        }
    }

    const submitCreateOrEdit = async (e) => {
        e?.preventDefault?.()
        try {
            setSaving(true)
            setFormError("")
            setPhotoError("")

            const payload = {
                namaLengkap: String(form.namaLengkap || "").trim(),
                username: String(form.username || "").trim(),
                nisn: String(form.nisn || "").trim() || null,
                kelas: String(form.kelas || "").trim(),
            }

            let affectedId = null

            if (modalMode === "create") {
                const password = String(form.password || "")
                if (!password) {
                    setFormError("Password wajib diisi")
                    return
                }
                const created = await userAdminService.createSiswa({ ...payload, password })
                affectedId = created?.id || null
            } else if (modalMode === "edit") {
                if (!selectedStudent?.id) {
                    setFormError("ID siswa tidak valid")
                    return
                }
                const updatePayload = { ...payload }
                const password = String(form.password || "")
                if (password) updatePayload.password = password
                await userAdminService.updateSiswa(selectedStudent.id, updatePayload)
                affectedId = selectedStudent.id
            }

            if (selectedPhoto) {
                if (!affectedId) {
                    setPhotoError("Gagal upload foto: ID siswa tidak ditemukan")
                    return
                }
                const updated = await userAdminService.uploadSiswaPhoto(affectedId, selectedPhoto)
                setSelectedStudent(updated || selectedStudent)
                setSelectedPhoto(null)
                if (photoInputRef.current) photoInputRef.current.value = ""
            }

            userAdminService.clearListCache()
            closeModal()
            await fetchStudents({ force: true })
        } catch (err) {
            setFormError(err?.response?.data?.message || err?.message || "Gagal menyimpan")
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async (student) => {
        const ok = window.confirm(`Hapus siswa ${student?.namaLengkap || ""}?`)
        if (!ok) return
        try {
            setSaving(true)
            await userAdminService.deleteSiswa(student.id)
            await fetchStudents({ force: true })
        } catch (err) {
            setFetchError(err?.response?.data?.message || err?.message || "Gagal menghapus siswa")
        } finally {
            setSaving(false)
        }
    }

    // Filter students based on search and kelas
    useEffect(() => {
        let filtered = students

        if (searchTerm) {
            filtered = filtered.filter(
                (student) =>
                    student.namaLengkap?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    student.nisn?.includes(searchTerm) ||
                    student.username?.toLowerCase().includes(searchTerm.toLowerCase())
            )
        }

        if (selectedKelas) {
            filtered = filtered.filter((student) => student.kelas === selectedKelas)
        }

        setFilteredStudents(filtered)
        setCurrentPage(1)
    }, [searchTerm, selectedKelas, students])

    // Pagination
    const totalPages = Math.ceil(filteredStudents.length / itemsPerPage)
    const startIndex = (currentPage - 1) * itemsPerPage
    const paginatedStudents = filteredStudents.slice(startIndex, startIndex + itemsPerPage)

    return (
        <div className="drawer lg:drawer-open h-screen overflow-hidden bg-linear-to-br from-gray-50 to-blue-50">
            <input
                id="my-drawer-2"
                type="checkbox"
                className="drawer-toggle"
                checked={isDrawerOpen}
                onChange={(e) => setIsDrawerOpen(e.target.checked)}
            />

            <div className="drawer-content flex flex-col h-screen overflow-hidden">
                {/* Topbar */}
                <AdminTopbar
                    user={user}
                    title="Kelola Siswa DKV"
                    subtitle={`Selamat datang, ${user?.namaLengkap || ""}`}
                    onLogout={handleLogout}
                >
                    <li>
                        <a href="#profile" className="hover:bg-blue-50 text-gray-700">Profil</a>
                    </li>
                </AdminTopbar>

                {/* Main Content */}
                <main className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 max-w-7xl mx-auto w-full">
                    {/* Filter Section */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 mb-6"
                    >
                        {/* Search Bar */}
                        <div className="relative md:col-span-2">
                            <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Cari nama, NISN, atau username..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="input input-bordered w-full pl-10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>

                        {/* Kelas Filter */}
                        <select
                            value={selectedKelas}
                            onChange={(e) => setSelectedKelas(e.target.value)}
                            className="select select-bordered w-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                            <option value="">Semua Kelas</option>
                            {kelasOptions.map((kelas) => (
                                <option key={kelas} value={kelas}>
                                    {kelas}
                                </option>
                            ))}
                        </select>
                    </motion.div>

                    {/* Tambah Siswa */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="mb-6"
                    >
                        <button className="btn btn-primary gap-2" onClick={openCreate}>
                            <Plus className="w-5 h-5" />
                            Tambah Siswa
                        </button>
                    </motion.div>

                    {/* Students Table */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="card bg-white shadow-md border border-gray-100 overflow-hidden"
                    >
                        {loading ? (
                            <div className="flex p-10 w-full flex-col gap-4">
                                <div className="skeleton h-4 w-28"></div>
                                <div className="skeleton h-4 w-full"></div>
                                <div className="skeleton h-4 w-full"></div>

                                {loadingTooLong ? (
                                    <div className="mt-2 text-sm text-gray-600">
                                        Memuat terlalu lama.{" "}
                                        <button
                                            type="button"
                                            className="link link-primary"
                                            onClick={() => fetchStudents({ force: true })}
                                        >
                                            Coba lagi
                                        </button>
                                    </div>
                                ) : null}
                            </div>
                        ) : fetchError ? (
                            <div className="card-body text-center py-12">
                                <p className="text-red-600 text-sm">{fetchError}</p>
                                <div className="mt-4">
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-primary"
                                        onClick={() => fetchStudents({ force: true })}
                                    >
                                        Coba lagi
                                    </button>
                                </div>
                            </div>
                        ) : filteredStudents.length === 0 ? (
                            <div className="card-body text-center py-12">
                                <p className="text-gray-500 text-lg">Tidak ada siswa yang ditemukan</p>
                            </div>
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="table table-zebra w-full">
                                        <thead className="bg-gray-50 border-b border-gray-200">
                                            <tr>
                                                <th className="text-gray-700 font-semibold">No</th>
                                                <th className="text-gray-700 font-semibold">Siswa</th>
                                                <th className="text-gray-700 font-semibold">NISN</th>
                                                <th className="text-gray-700 font-semibold">Kelas</th>
                                                <th className="text-gray-700 font-semibold">Username</th>
                                                <th className="text-gray-700 font-semibold">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {paginatedStudents.map((student, idx) => (
                                                <motion.tr
                                                    key={student.id}
                                                    whileHover={{ backgroundColor: "#f9fafb" }}
                                                    className="hover:bg-gray-50 border-b border-gray-100 transition"
                                                >
                                                    <td className="text-gray-700 font-medium">
                                                        {startIndex + idx + 1}
                                                    </td>
                                                    <td>
                                                        <div className="flex items-center gap-3">
                                                            <div className="avatar">
                                                                <div className="w-9 rounded-full ring-2 ring-gray-200 bg-gray-100 overflow-hidden">
                                                                    {student?.image ? (
                                                                        <img src={imageUrl(student.image)} alt={student?.namaLengkap || "Siswa"} />
                                                                    ) : (
                                                                        <div className="w-9 h-9 grid place-items-center text-gray-700 font-bold text-xs">
                                                                            {String(student?.namaLengkap || "?").charAt(0).toUpperCase()}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div>
                                                                <p className="text-gray-900 font-medium text-sm">
                                                                    {student.namaLengkap}
                                                                </p>
                                                                <p className="text-xs text-gray-500">{student?.image ? "Ada foto" : "Belum ada foto"}</p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="text-gray-600 text-sm">{student.nisn}</td>
                                                    <td>
                                                        <span className="badge badge-sm badge-ghost">
                                                            {student.kelas}
                                                        </span>
                                                    </td>
                                                    <td className="text-gray-600 text-sm">{student.username}</td>
                                                    <td>
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                className="btn btn-xs"
                                                                onClick={() => openView(student)}
                                                                title="Detail"
                                                            >
                                                                <Eye className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn btn-xs"
                                                                onClick={() => openEdit(student)}
                                                                title="Edit"
                                                            >
                                                                <Edit2 className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                className="btn btn-xs"
                                                                onClick={() => handleDelete(student)}
                                                                disabled={saving}
                                                                title="Hapus"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </motion.tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <div className="flex items-center justify-between p-4 border-t border-gray-200 bg-gray-50">
                                        <p className="text-sm text-gray-600">
                                            Menampilkan {startIndex + 1} sampai {Math.min(startIndex + itemsPerPage, filteredStudents.length)} dari {filteredStudents.length} siswa
                                        </p>
                                        <div className="join">
                                            <button
                                                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                                                disabled={currentPage === 1}
                                                className="join-item btn btn-sm"
                                            >
                                                Previous
                                            </button>
                                            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                                                <button
                                                    key={page}
                                                    onClick={() => setCurrentPage(page)}
                                                    className={`join-item btn btn-sm ${currentPage === page ? "btn-active" : ""
                                                        }`}
                                                >
                                                    {page}
                                                </button>
                                            ))}
                                            <button
                                                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                                                disabled={currentPage === totalPages}
                                                className="join-item btn btn-sm"
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </motion.div>

                    <dialog className={`modal ${modalOpen ? "modal-open" : ""}`} open={modalOpen} onClose={closeModal}>
                        <div className="modal-box max-w-2xl bg-white">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-bold text-lg text-gray-900">
                                        {modalMode === "create" ? "Tambah Siswa" : modalMode === "edit" ? "Edit Siswa" : "Detail Siswa"}
                                    </h3>
                                    <p className="text-sm text-gray-600">Kelola data siswa dan lihat foto profil.</p>
                                </div>
                                <button type="button" className="btn btn-sm btn-circle" onClick={closeModal}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            {formError ? (
                                <div className="alert alert-error mt-4">
                                    <AlertCircle className="w-5 h-5" />
                                    <span className="text-sm whitespace-pre-line">{formError}</span>
                                </div>
                            ) : null}

                            {modalMode === "view" ? (
                                <div className="mt-4 space-y-4">
                                    <div className="flex items-center gap-4">
                                        <div className="avatar">
                                            <div className="w-16 rounded-full ring-2 ring-gray-200 bg-gray-100 overflow-hidden">
                                                {selectedStudent?.image ? (
                                                    <img src={imageUrl(selectedStudent.image)} alt={selectedStudent?.namaLengkap || "Siswa"} />
                                                ) : (
                                                    <div className="w-16 h-16 grid place-items-center text-gray-700 font-bold">
                                                        {String(selectedStudent?.namaLengkap || "?").charAt(0).toUpperCase()}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="min-w-0">
                                            <div className="text-base font-bold text-gray-900 truncate">{selectedStudent?.namaLengkap || "-"}</div>
                                            <div className="text-sm text-gray-600 truncate">@{selectedStudent?.username || "-"}</div>
                                            <div className="text-xs text-gray-500 mt-1">{selectedStudent?.kelas || "-"}</div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <div className="text-xs text-gray-500">NISN</div>
                                            <div className="text-sm font-semibold text-gray-900">{selectedStudent?.nisn || "-"}</div>
                                        </div>
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <div className="text-xs text-gray-500">Bergabung</div>
                                            <div className="text-sm font-semibold text-gray-900">
                                                {selectedStudent?.createdAt ? new Date(selectedStudent.createdAt).toLocaleDateString("id-ID") : "-"}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="modal-action">
                                        <button type="button" className="btn" onClick={closeModal}>Tutup</button>
                                        <button type="button" className="btn btn-primary" onClick={() => openEdit(selectedStudent)}>
                                            <Edit2 className="w-4 h-4" />
                                            Edit
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <form className="mt-4 space-y-4" onSubmit={submitCreateOrEdit}>
                                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                                        <div className="flex items-center gap-4">
                                            <div className="avatar">
                                                <div className="w-16 rounded-full ring-2 ring-gray-200 bg-gray-100 overflow-hidden">
                                                    {photoPreviewUrl || selectedStudent?.image ? (
                                                        <img src={photoPreviewUrl || imageUrl(selectedStudent?.image)} alt="Foto Profil" />
                                                    ) : (
                                                        <div className="w-16 h-16 grid place-items-center text-gray-700 font-bold">
                                                            {String(form?.namaLengkap || selectedStudent?.namaLengkap || "?").charAt(0).toUpperCase()}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex-1 min-w-0">
                                                <div className="text-sm font-semibold text-gray-900">Foto Profil</div>
                                                <div className="text-xs text-gray-500">Format: JPG/PNG/WebP/GIF • Maks 2MB</div>

                                                <input
                                                    ref={photoInputRef}
                                                    type="file"
                                                    accept="image/*"
                                                    className="hidden"
                                                    onChange={onPhotoChange}
                                                />

                                                <div className="mt-2 flex flex-wrap gap-2">
                                                    <button type="button" className="btn btn-outline btn-sm" onClick={onPickPhoto} disabled={saving || photoDeleting}>
                                                        <ImagePlus className="w-4 h-4" />
                                                        Pilih Foto
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-error btn-sm"
                                                        onClick={deleteStudentPhoto}
                                                        disabled={saving || photoDeleting || !(selectedStudent?.image)}
                                                    >
                                                        {photoDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                                                        {photoDeleting ? "Menghapus..." : "Hapus"}
                                                    </button>
                                                </div>

                                                {selectedPhoto ? (
                                                    <div className="mt-2 text-xs text-gray-600">File dipilih: <b>{selectedPhoto.name}</b></div>
                                                ) : null}

                                                {photoError ? (
                                                    <div className="mt-1 text-xs text-red-600 whitespace-pre-line">{photoError}</div>
                                                ) : null}
                                                {selectedPhoto ? (
                                                    <div className="mt-1 text-xs text-gray-500">Foto akan diupload saat klik Simpan.</div>
                                                ) : null}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <label className="form-control">
                                            <div className="label"><span className="label-text">Nama Lengkap</span></div>
                                            <input
                                                className="input input-bordered"
                                                value={form.namaLengkap}
                                                onChange={(e) => setForm((p) => ({ ...p, namaLengkap: e.target.value }))}
                                                placeholder="Nama lengkap"
                                                required
                                            />
                                        </label>

                                        <label className="form-control">
                                            <div className="label"><span className="label-text">Username</span></div>
                                            <input
                                                className="input input-bordered"
                                                value={form.username}
                                                onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                                                placeholder="username"
                                                required
                                            />
                                        </label>

                                        <label className="form-control">
                                            <div className="label"><span className="label-text">NISN</span></div>
                                            <input
                                                className="input input-bordered"
                                                value={form.nisn}
                                                onChange={(e) => setForm((p) => ({ ...p, nisn: e.target.value }))}
                                                placeholder="NISN (10+ karakter)"
                                            />
                                        </label>

                                        <label className="form-control">
                                            <div className="label"><span className="label-text">Kelas</span></div>
                                            <input
                                                className="input input-bordered"
                                                value={form.kelas}
                                                onChange={(e) => setForm((p) => ({ ...p, kelas: e.target.value }))}
                                                placeholder="Kelas"
                                                required
                                            />
                                        </label>

                                        <label className="form-control sm:col-span-2">
                                            <div className="label">
                                                <span className="label-text">Password {modalMode === "edit" ? "(opsional)" : ""}</span>
                                            </div>
                                            <input
                                                type="password"
                                                className="input input-bordered"
                                                value={form.password}
                                                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                                                placeholder={modalMode === "edit" ? "Kosongkan jika tidak diganti" : "Minimal 6 karakter"}
                                                required={modalMode === "create"}
                                            />
                                            {modalMode === "edit" ? (
                                                <div className="mt-1 text-xs text-gray-500 flex items-center gap-1">
                                                    <ImagePlus className="w-4 h-4" />
                                                    Admin bisa upload foto profil siswa dari sini.
                                                </div>
                                            ) : null}
                                        </label>
                                    </div>

                                    <div className="modal-action">
                                        <button type="button" className="btn" onClick={closeModal} disabled={saving}>Batal</button>
                                        <button type="submit" className="btn btn-primary" disabled={saving}>
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                            {saving ? "Menyimpan..." : "Simpan"}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                        <form method="dialog" className="modal-backdrop">
                            <button onClick={closeModal}>close</button>
                        </form>
                    </dialog>
                </main>
            </div>

            {/* Sidebar */}
            <AdminSidebar isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
        </div>
    )
}
