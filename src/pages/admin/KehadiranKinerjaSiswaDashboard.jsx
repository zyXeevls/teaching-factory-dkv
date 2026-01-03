import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { motion } from "framer-motion"
import { AlertCircle, Download, Eye, Printer, ClipboardCheck, Plus, Pencil, Trash2, RotateCcw, Search } from "lucide-react"
import AdminSidebar from "@/components/admin/AdminSidebar"
import AdminTopbar from "@/components/admin/AdminTopbar"
import { kehadiranKinerjaAdminService } from "@/services/kehadiranKinerjaAdminService"
import { userAdminService } from "@/services/userAdminService"
import { logbookAdminService } from "@/services/logbookAdminService"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import * as XLSX from "xlsx"

const fmtDate = (value) => {
    if (!value) return "-"
    try {
        return new Date(value).toLocaleDateString("id-ID")
    } catch {
        return String(value)
    }
}

const computeHadirStats = (items) => {
    const list = Array.isArray(items) ? items : []
    const hadir = list.filter((i) => i?.hadir).length
    const sakit = list.filter((i) => i?.sakit).length
    const izin = list.filter((i) => i?.izin).length
    const alpa = list.filter((i) => i?.alpa).length
    return { hadir, sakit, izin, alpa, total: list.length }
}

const normalizeZodErrors = (errors) => {
    if (!Array.isArray(errors)) return []
    return errors
        .map((e) => {
            const field = e?.field || e?.fields ? String(e?.field || e?.fields) : ""
            const message = e?.message ? String(e.message) : "Validasi gagal"
            return field ? `${field}: ${message}` : message
        })
        .filter(Boolean)
}

const toNumberOrNull = (value) => {
    const v = String(value ?? "").trim()
    if (!v) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
}

const newClientId = () => {
    try {
        if (globalThis?.crypto?.randomUUID) return globalThis.crypto.randomUUID()
    } catch {
        // ignore
    }
    return `${Date.now()}_${Math.random().toString(16).slice(2)}`
}

const emptyKehadiranRow = () => ({
    clientId: newClientId(),
    id: null,
    tanggal: "",
    status: "HADIR",
    catatan: "",
})

const statusFromFlags = (item) => {
    if (item?.hadir) return "HADIR"
    if (item?.sakit) return "SAKIT"
    if (item?.izin) return "IZIN"
    if (item?.alpa) return "ALPA"
    return "HADIR"
}

const toYmd = (value) => {
    if (!value) return ""
    try {
        const d = new Date(value)
        if (Number.isNaN(d.getTime())) return ""
        return d.toISOString().slice(0, 10)
    } catch {
        return ""
    }
}

const flagsFromStatus = (status) => {
    const s = String(status || "").toUpperCase()
    return {
        hadir: s === "HADIR",
        sakit: s === "SAKIT",
        izin: s === "IZIN",
        alpa: s === "ALPA",
    }
}

const isEmptyKehadiranRow = (row) => !String(row?.tanggal || "").trim() && !String(row?.catatan || "").trim()

export default function KehadiranKinerjaSiswaDashboard() {
    const { user, logout } = useAuth()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [records, setRecords] = useState([])

    const [detailOpen, setDetailOpen] = useState(false)
    const [detailLoading, setDetailLoading] = useState(false)
    const [detailError, setDetailError] = useState("")
    const [detailData, setDetailData] = useState(null)

    const [formOpen, setFormOpen] = useState(false)
    const [formMode, setFormMode] = useState("create")
    const [formInstanceKey, setFormInstanceKey] = useState(0)
    const [formLoading, setFormLoading] = useState(false)
    const [formError, setFormError] = useState("")
    const [formFieldErrors, setFormFieldErrors] = useState([])
    const [formData, setFormData] = useState(null)
    const [selectedEditId, setSelectedEditId] = useState(null)

    const [siswaOptions, setSiswaOptions] = useState([])
    const [siswaLoading, setSiswaLoading] = useState(false)
    const [siswaSearch, setSiswaSearch] = useState("")
    const [siswaSearchOpen, setSiswaSearchOpen] = useState(false)

    const [logbooksLoading, setLogbooksLoading] = useState(false)

    const [searchQuery, setSearchQuery] = useState("")
    const [filterKelas, setFilterKelas] = useState("")
    const [filterUnit, setFilterUnit] = useState("")
    const [filterPeriode, setFilterPeriode] = useState("")
    const [page, setPage] = useState(1)
    const pageSize = 10

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    const fetchList = async ({ force = false } = {}) => {
        try {
            setLoading(true)
            setError("")
            const data = await kehadiranKinerjaAdminService.listAll({ force })
            setRecords(data)
        } catch (e) {
            console.error("Error fetching kehadiran+kinerja list:", e)
            setRecords([])
            setError(e?.response?.data?.message || e?.message || "Gagal memuat data kehadiran & kinerja")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchList()

    }, [])

    useEffect(() => {
        const run = async () => {
            try {
                setSiswaLoading(true)
                const list = await userAdminService.listSiswa()
                setSiswaOptions(Array.isArray(list) ? list : [])
            } catch (e) {
                console.error("Error fetching siswa list:", e)
                setSiswaOptions([])
            } finally {
                setSiswaLoading(false)
            }
        }

        run()
    }, [])

    useEffect(() => {
        setPage(1)
    }, [searchQuery, filterKelas, filterUnit, filterPeriode])

    const stats = useMemo(() => {
        const total = records.length
        const uniqueSiswa = new Set(records.map((r) => r?.userId).filter(Boolean)).size

        const avg = (key) => {
            const arr = records.map((r) => (typeof r?.[key] === "number" ? r[key] : null)).filter((n) => n !== null)
            return arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : "0.00"
        }

        return {
            total,
            uniqueSiswa,
            avgDisiplin: avg("nilaiDisiplin"),
            avgApd: avg("nilaiApd"),
            avgKerjasama: avg("nilaiKerjasama"),
            avgTeknis: avg("nilaiTeknis"),
            avgHasilKerja: avg("nilaiHasilKerja"),
        }
    }, [records])

    const openDetail = async (id) => {
        try {
            setDetailOpen(true)
            setDetailLoading(true)
            setDetailError("")
            setDetailData(null)

            const data = await kehadiranKinerjaAdminService.detail(id)
            setDetailData(data)
        } catch (e) {
            console.error("Error fetching detail kehadiran+kinerja:", e)
            setDetailError(e?.response?.data?.message || e?.message || "Gagal memuat detail")
        } finally {
            setDetailLoading(false)
        }
    }

    const emptyForm = () => ({
        username: "",
        namaLengkap: "",
        nisn: "",
        kelas: "",
        periode: "",
        unit: "",
        pengawas: "",
        nilaiDisiplin: "",
        catatanDisiplin: "",
        nilaiApd: "",
        catatanApd: "",
        nilaiKerjasama: "",
        catatanKerjasama: "",
        nilaiTeknis: "",
        catatanTeknis: "",
        nilaiHasilKerja: "",
        catatanHasilKerja: "",
        rekomendasi: "",
        kehadiranItems: [emptyKehadiranRow()],
    })

    const selectedSiswa = useMemo(() => {
        const username = String(formData?.username || "").trim()
        if (!username) return null
        return siswaOptions.find((s) => String(s?.username) === String(username)) || null
    }, [formData?.username, siswaOptions])

    const filteredSiswaOptions = useMemo(() => {
        const q = String(siswaSearch || "").trim().toLowerCase()
        const list = Array.isArray(siswaOptions) ? siswaOptions : []
        if (!q) return list.slice(0, 20)
        return list
            .filter((s) => {
                const nama = String(s?.namaLengkap || "").toLowerCase()
                const username = String(s?.username || "").toLowerCase()
                const nisn = String(s?.nisn || "").toLowerCase()
                const kelas = String(s?.kelas || "").toLowerCase()
                return nama.includes(q) || username.includes(q) || nisn.includes(q) || kelas.includes(q)
            })
            .slice(0, 20)
    }, [siswaOptions, siswaSearch])

    const closeForm = () => {
        setFormOpen(false)
        setFormError("")
        setFormFieldErrors([])
        setSelectedEditId(null)
    }

    const openCreate = () => {
        setFormMode("create")
        setFormError("")
        setFormFieldErrors([])
        setSelectedEditId(null)
        setFormData(emptyForm())
        setSiswaSearch("")
        setSiswaSearchOpen(false)
        setFormInstanceKey((k) => k + 1)
        setFormOpen(true)
    }

    const openEdit = async (id) => {
        try {
            setFormMode("edit")
            setFormError("")
            setFormFieldErrors([])
            setSelectedEditId(id)
            setFormLoading(true)
            setFormOpen(true)

            const detail = await kehadiranKinerjaAdminService.detail(id)
            if (!detail) throw new Error("Detail tidak ditemukan")

            const next = emptyForm()
            next.username = detail?.user?.username || ""
            next.namaLengkap = detail?.user?.namaLengkap || ""
            next.nisn = detail?.user?.nisn || ""
            next.kelas = detail?.user?.kelas || ""
            next.periode = detail?.periode || ""
            next.unit = detail?.unit || ""
            next.pengawas = detail?.pengawas || ""

            next.nilaiDisiplin = typeof detail?.nilaiDisiplin === "number" ? String(detail.nilaiDisiplin) : ""
            next.catatanDisiplin = detail?.catatanDisiplin || ""
            next.nilaiApd = typeof detail?.nilaiApd === "number" ? String(detail.nilaiApd) : ""
            next.catatanApd = detail?.catatanApd || ""
            next.nilaiKerjasama = typeof detail?.nilaiKerjasama === "number" ? String(detail.nilaiKerjasama) : ""
            next.catatanKerjasama = detail?.catatanKerjasama || ""
            next.nilaiTeknis = typeof detail?.nilaiTeknis === "number" ? String(detail.nilaiTeknis) : ""
            next.catatanTeknis = detail?.catatanTeknis || ""
            next.nilaiHasilKerja = typeof detail?.nilaiHasilKerja === "number" ? String(detail.nilaiHasilKerja) : ""
            next.catatanHasilKerja = detail?.catatanHasilKerja || ""
            next.rekomendasi = detail?.rekomendasi || ""

            const items = Array.isArray(detail?.kehadiranItems) ? detail.kehadiranItems : []
            next.kehadiranItems = items.length
                ? items.map((i) => ({
                    clientId: newClientId(),
                    id: i?.id ?? null,
                    tanggal: i?.tanggal ? new Date(i.tanggal).toISOString().slice(0, 10) : "",
                    status: statusFromFlags(i),
                    catatan: i?.catatan || "",
                }))
                : [emptyKehadiranRow()]

            // ensure trailing empty row
            if (!next.kehadiranItems.length || !isEmptyKehadiranRow(next.kehadiranItems[next.kehadiranItems.length - 1])) {
                next.kehadiranItems = [...next.kehadiranItems, emptyKehadiranRow()]
            }

            setFormData(next)
            if (detail?.user?.namaLengkap || detail?.user?.username) {
                setSiswaSearch(`${detail?.user?.namaLengkap || ""} (${detail?.user?.username || ""})`)
            }
            setFormInstanceKey((k) => k + 1)
        } catch (e) {
            console.error("Error opening edit kehadiran+kinerja:", e)
            setFormError(e?.response?.data?.message || e?.message || "Gagal memuat data edit")
        } finally {
            setFormLoading(false)
        }
    }

    const updateKehadiranRow = (idx, patch) => {
        setFormData((p) => {
            const rows = Array.isArray(p?.kehadiranItems) ? [...p.kehadiranItems] : []
            rows[idx] = { ...(rows[idx] || emptyKehadiranRow()), ...patch }

            // keep one trailing empty row
            while (rows.length > 1 && isEmptyKehadiranRow(rows[rows.length - 1]) && isEmptyKehadiranRow(rows[rows.length - 2])) {
                rows.pop()
            }
            if (!isEmptyKehadiranRow(rows[rows.length - 1])) rows.push(emptyKehadiranRow())

            return { ...p, kehadiranItems: rows }
        })
    }

    const removeKehadiranRow = (idx) => {
        setFormData((p) => {
            const rows = Array.isArray(p?.kehadiranItems) ? [...p.kehadiranItems] : []
            rows.splice(idx, 1)

            // always keep at least one row
            if (!rows.length) rows.push(emptyKehadiranRow())

            // keep one trailing empty row
            while (rows.length > 1 && isEmptyKehadiranRow(rows[rows.length - 1]) && isEmptyKehadiranRow(rows[rows.length - 2])) {
                rows.pop()
            }
            if (!isEmptyKehadiranRow(rows[rows.length - 1])) rows.push(emptyKehadiranRow())

            return { ...p, kehadiranItems: rows }
        })
    }

    const submitForm = async (e) => {
        e?.preventDefault?.()
        try {
            setFormLoading(true)
            setFormError("")
            setFormFieldErrors([])

            const payload = {
                namaLengkap: formData?.namaLengkap || "",
                username: String(formData?.username || "").trim(),
                periode: String(formData?.periode || "").trim(),
                unit: String(formData?.unit || "").trim(),
                pengawas: String(formData?.pengawas || "").trim(),
                nilaiDisiplin: toNumberOrNull(formData?.nilaiDisiplin),
                catatanDisiplin: formData?.catatanDisiplin || "",
                nilaiApd: toNumberOrNull(formData?.nilaiApd),
                catatanApd: formData?.catatanApd || "",
                nilaiKerjasama: toNumberOrNull(formData?.nilaiKerjasama),
                catatanKerjasama: formData?.catatanKerjasama || "",
                nilaiTeknis: toNumberOrNull(formData?.nilaiTeknis),
                catatanTeknis: formData?.catatanTeknis || "",
                nilaiHasilKerja: toNumberOrNull(formData?.nilaiHasilKerja),
                catatanHasilKerja: formData?.catatanHasilKerja || "",
                rekomendasi: formData?.rekomendasi || "",
            }

            const rows = (Array.isArray(formData?.kehadiranItems) ? formData.kehadiranItems : [])
                .filter((r) => !isEmptyKehadiranRow(r))
                .map((r) => {
                    const tanggal = String(r?.tanggal || "").trim()
                    const status = String(r?.status || "HADIR").toUpperCase()
                    return {
                        tanggal,
                        ...flagsFromStatus(status),
                        catatan: r?.catatan || "",
                    }
                })
                .filter((r) => r.tanggal)

            if (!rows.length) {
                setFormFieldErrors(["kehadiranItems: minimal harus ada satu item kehadiran"])
                return
            }

            payload.kehadiranItems = rows

            if (formMode === "edit") {
                if (!selectedEditId) throw new Error("ID edit tidak valid")
                await kehadiranKinerjaAdminService.update(selectedEditId, payload)
            } else {
                await kehadiranKinerjaAdminService.create(payload)
            }

            closeForm()
            await fetchList()
        } catch (err) {
            const apiErrors = err?.response?.data?.errors
            if (Array.isArray(apiErrors) && apiErrors.length) {
                setFormFieldErrors(normalizeZodErrors(apiErrors))
                setFormError(err?.response?.data?.message || "Validasi gagal")
            } else {
                setFormError(err?.response?.data?.message || err?.message || "Gagal menyimpan")
            }
        } finally {
            setFormLoading(false)
        }
    }

    const autofillFromLogbook = async () => {
        try {
            const username = String(formData?.username || "").trim()
            if (!username) {
                setFormError("Pilih siswa dulu")
                return
            }

            setLogbooksLoading(true)
            setFormError("")

            // NOTE: endpoint admin saat ini hanya ada /logbook/all,
            // jadi kita filter client-side berdasarkan username.
            const all = await logbookAdminService.listAll()
            const mine = (Array.isArray(all) ? all : []).filter((lb) => String(lb?.user?.username) === username)

            const dates = Array.from(
                new Set(
                    mine
                        .map((lb) => toYmd(lb?.tanggal))
                        .filter(Boolean)
                )
            ).sort((a, b) => String(a).localeCompare(String(b)))

            if (!dates.length) {
                setFormError("Logbook siswa ini belum ada")
                return
            }

            setFormData((p) => {
                const prev = Array.isArray(p?.kehadiranItems) ? p.kehadiranItems : []
                const existingByDate = new Map(
                    prev
                        .filter((r) => String(r?.tanggal || "").trim())
                        .map((r) => [String(r.tanggal), r])
                )

                const merged = dates.map((tanggal) => {
                    const existing = existingByDate.get(tanggal)
                    return (
                        existing || {
                            clientId: newClientId(),
                            id: null,
                            tanggal,
                            status: "HADIR",
                            catatan: "",
                        }
                    )
                })

                // keep trailing empty row
                const withEmpty = merged.length ? [...merged] : [emptyKehadiranRow()]
                if (!isEmptyKehadiranRow(withEmpty[withEmpty.length - 1])) withEmpty.push(emptyKehadiranRow())

                return { ...(p || emptyForm()), kehadiranItems: withEmpty }
            })
        } catch (e) {
            console.error("autofillFromLogbook error:", e)
            setFormError(e?.response?.data?.message || e?.message || "Gagal ambil data logbook")
        } finally {
            setLogbooksLoading(false)
        }
    }

    const handleDelete = async (id) => {
        const ok = window.confirm("Yakin hapus data kehadiran & kinerja ini?")
        if (!ok) return
        try {
            setError("")
            await kehadiranKinerjaAdminService.remove(id)
            await fetchList()
        } catch (e) {
            setError(e?.response?.data?.message || e?.message || "Gagal menghapus")
        }
    }

    const exportExcel = () => {
        const rows = records.map((r) => ({
            ID: r.id,
            Siswa: r?.user?.namaLengkap || "",
            Username: r?.user?.username || "",
            NISN: r?.user?.nisn || "",
            Kelas: r?.user?.kelas || "",
            Periode: r?.periode || "",
            Unit: r?.unit || "",
            Pengawas: r?.pengawas || "",
            NilaiDisiplin: typeof r?.nilaiDisiplin === "number" ? r.nilaiDisiplin : "",
            NilaiAPD: typeof r?.nilaiApd === "number" ? r.nilaiApd : "",
            NilaiKerjasama: typeof r?.nilaiKerjasama === "number" ? r.nilaiKerjasama : "",
            NilaiTeknis: typeof r?.nilaiTeknis === "number" ? r.nilaiTeknis : "",
            NilaiHasilKerja: typeof r?.nilaiHasilKerja === "number" ? r.nilaiHasilKerja : "",
            Rekomendasi: r?.rekomendasi || "",
            CreatedAt: r?.createdAt ? new Date(r.createdAt).toLocaleString("id-ID") : "",
        }))

        const ws = XLSX.utils.json_to_sheet(rows)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "KehadiranKinerja")
        XLSX.writeFile(wb, `kehadiran_kinerja_${new Date().toISOString().slice(0, 10)}.xlsx`)
    }

    const printDetailPdf = (record) => {
        const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" })
        doc.setFontSize(14)
        doc.text("Detail Kehadiran & Kinerja", 40, 40)

        doc.setFontSize(10)
        doc.text(`Export: ${new Date().toLocaleString("id-ID")}`, 40, 58)

        const meta = [
            ["Siswa", `${record?.user?.namaLengkap || "-"} (${record?.user?.username || "-"})`],
            ["Kelas", record?.user?.kelas || "-"],
            ["NISN", record?.user?.nisn || "-"],
            ["Periode", record?.periode || "-"],
            ["Unit", record?.unit || "-"],
            ["Pengawas", record?.pengawas || "-"],
        ]

        autoTable(doc, {
            startY: 75,
            head: [["Field", "Value"]],
            body: meta,
            styles: { fontSize: 9 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
        })

        const nilaiRows = [
            ["Disiplin", record?.nilaiDisiplin ?? "-", record?.catatanDisiplin || "-"],
            ["APD", record?.nilaiApd ?? "-", record?.catatanApd || "-"],
            ["Kerjasama", record?.nilaiKerjasama ?? "-", record?.catatanKerjasama || "-"],
            ["Teknis", record?.nilaiTeknis ?? "-", record?.catatanTeknis || "-"],
            ["Hasil Kerja", record?.nilaiHasilKerja ?? "-", record?.catatanHasilKerja || "-"],
        ]

        autoTable(doc, {
            startY: (doc.lastAutoTable?.finalY || 75) + 16,
            head: [["Aspek", "Nilai", "Catatan"]],
            body: nilaiRows,
            styles: { fontSize: 9, cellWidth: "wrap" },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
            columnStyles: {
                0: { cellWidth: 120 },
                1: { cellWidth: 80 },
                2: { cellWidth: 300 },
            },
        })

        const items = Array.isArray(record?.kehadiranItems) ? record.kehadiranItems : []
        if (items.length) {
            autoTable(doc, {
                startY: (doc.lastAutoTable?.finalY || 75) + 16,
                head: [["Tanggal", "Hadir", "Sakit", "Izin", "Alpa", "Catatan"]],
                body: items.map((i) => [
                    fmtDate(i?.tanggal),
                    i?.hadir ? "✓" : "",
                    i?.sakit ? "✓" : "",
                    i?.izin ? "✓" : "",
                    i?.alpa ? "✓" : "",
                    i?.catatan || "-",
                ]),
                styles: { fontSize: 8 },
                headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
                columnStyles: {
                    0: { cellWidth: 100 },
                    1: { cellWidth: 45 },
                    2: { cellWidth: 45 },
                    3: { cellWidth: 45 },
                    4: { cellWidth: 45 },
                    5: { cellWidth: 230 },
                },
            })
        }

        const rekom = record?.rekomendasi || "-"
        autoTable(doc, {
            startY: (doc.lastAutoTable?.finalY || 75) + 16,
            head: [["Rekomendasi"]],
            body: [[rekom]],
            styles: { fontSize: 9 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
        })

        doc.save(`kehadiran_kinerja_${record?.user?.username || record?.userId || "detail"}_${new Date().toISOString().slice(0, 10)}.pdf`)
    }

    const handlePrintFromList = async (id) => {
        try {
            setDetailError("")
            setDetailLoading(true)
            const data = await kehadiranKinerjaAdminService.detail(id)
            if (!data) throw new Error("Detail tidak ditemukan")
            printDetailPdf(data)
        } catch (e) {
            setError(e?.response?.data?.message || e?.message || "Gagal cetak PDF")
        } finally {
            setDetailLoading(false)
        }
    }

    const kelasOptions = useMemo(() => {
        const set = new Set(records.map((r) => r?.user?.kelas).filter(Boolean))
        return Array.from(set).sort((a, b) => String(a).localeCompare(String(b)))
    }, [records])

    const unitOptions = useMemo(() => {
        const set = new Set(records.map((r) => r?.unit).filter(Boolean))
        return Array.from(set).sort((a, b) => String(a).localeCompare(String(b)))
    }, [records])

    const periodeOptions = useMemo(() => {
        const set = new Set(records.map((r) => r?.periode).filter(Boolean))
        return Array.from(set).sort((a, b) => String(a).localeCompare(String(b)))
    }, [records])

    const filteredRecords = useMemo(() => {
        const q = String(searchQuery || "").trim().toLowerCase()
        return (Array.isArray(records) ? records : []).filter((r) => {
            if (filterKelas && String(r?.user?.kelas || "") !== String(filterKelas)) return false
            if (filterUnit && String(r?.unit || "") !== String(filterUnit)) return false
            if (filterPeriode && String(r?.periode || "") !== String(filterPeriode)) return false
            if (!q) return true
            const nama = String(r?.user?.namaLengkap || "").toLowerCase()
            const username = String(r?.user?.username || "").toLowerCase()
            const nisn = String(r?.user?.nisn || "").toLowerCase()
            return nama.includes(q) || username.includes(q) || nisn.includes(q)
        })
    }, [records, searchQuery, filterKelas, filterUnit, filterPeriode])

    const totalPages = useMemo(() => Math.max(1, Math.ceil(filteredRecords.length / pageSize)), [filteredRecords.length])

    const pagedRecords = useMemo(() => {
        const start = (page - 1) * pageSize
        return filteredRecords.slice(start, start + pageSize)
    }, [filteredRecords, page])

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
                    title="Kehadiran & Kinerja Siswa"
                    subtitle={`Selamat datang, ${user?.namaLengkap || ""}`}
                    onLogout={handleLogout}
                >
                    <li>
                        <a href="#profile" className="hover:bg-blue-50 text-gray-700">Profil</a>
                    </li>
                </AdminTopbar>

                {/* res error */}
                <main className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 max-w-7xl mx-auto w-full">
                    {error ? (
                        <div className="alert alert-error mb-4">
                            <AlertCircle className="w-5 h-5" />
                            <span className="text-sm">{error}</span>
                        </div>
                    ) : null}

                    {/* card statistik */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 mb-6">
                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Total Form</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.total}</h3>
                                    </div>
                                    <div className="bg-blue-500 p-4 rounded-full shadow-lg">
                                        <ClipboardCheck className="w-8 h-8 text-white" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <p className="text-gray-600 text-sm font-medium">Siswa</p>
                                <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.uniqueSiswa}</h3>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <p className="text-gray-600 text-sm font-medium">Rata-rata Disiplin</p>
                                <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.avgDisiplin}</h3>
                            </div>
                        </div>
                    </motion.div>

                    {/* data tebel kineja & kehadiran */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card bg-white shadow-md border border-gray-100 overflow-hidden">
                        <div className="px-4 sm:px-6 pt-4 sm:pt-8 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-base sm:text-lg font-bold text-gray-900">Daftar Kehadiran & Kinerja</h2>
                                <p className="text-sm text-gray-600">Detail berisi rekap kehadiran dan nilai per aspek</p>
                            </div>
                            {/* button group aksi */}
                            <div className="flex gap-2">
                                <button type="button" className="btn btn-primary" onClick={openCreate}>
                                    <Plus className="w-4 h-4" />
                                    Tambah
                                </button>
                                <button type="button" className="btn btn-success" onClick={exportExcel} disabled={loading || records.length === 0}>
                                    <Download className="w-4 h-4" />
                                    Excel
                                </button>
                                <div className="tooltip" data-tip="refresh">
                                    <button type="button" className="btn btn-accent" onClick={() => fetchList({ force: true })} disabled={loading}>
                                        <RotateCcw />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* filter dan serach */}
                        <div className="px-4 sm:px-6 pt-3 pb-2 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                            <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                                <label className="input">
                                    <Search className="w-4 h-4" />
                                    <input
                                        type="search"
                                        className="w-64"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Cari siswa"
                                    />
                                </label>
                                <select className="select select-bordered" value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)}>
                                    <option value="">Semua Kelas</option>
                                    {kelasOptions.map((k) => (
                                        <option key={k} value={k}>
                                            {k}
                                        </option>
                                    ))}
                                </select>
                                <select className="select select-bordered" value={filterUnit} onChange={(e) => setFilterUnit(e.target.value)}>
                                    <option value="">Semua Unit</option>
                                    {unitOptions.map((u) => (
                                        <option key={u} value={u}>
                                            {u}
                                        </option>
                                    ))}
                                </select>
                                <select className="select select-bordered" value={filterPeriode} onChange={(e) => setFilterPeriode(e.target.value)}>
                                    <option value="">Semua Periode</option>
                                    {periodeOptions.map((p) => (
                                        <option key={p} value={p}>
                                            {p}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="text-sm text-gray-600">
                                Menampilkan <b>{filteredRecords.length}</b> data
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex w-full p-10 flex-col gap-4">
                                <div className="skeleton h-4 w-28"></div>
                                <div className="skeleton h-4 w-full"></div>
                                <div className="skeleton h-4 w-full"></div>
                            </div>
                        ) : filteredRecords.length === 0 ? (
                            <div className="card-body text-center py-12">
                                <p className="text-gray-500 text-lg">Belum ada data</p>
                                <p className="text-gray-500 text-sm mt-1">Buat form kehadiran & kinerja dari admin terlebih dahulu</p>
                            </div>
                        ) : (
                            // tabel data
                            <div className="overflow-x-auto">
                                <table className="table table-zebra w-full">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="text-gray-700 font-semibold">Siswa</th>
                                            <th className="text-gray-700 font-semibold">Kelas</th>
                                            <th className="text-gray-700 font-semibold">Periode</th>
                                            <th className="text-gray-700 font-semibold">Unit</th>
                                            <th className="text-gray-700 font-semibold">Pengawas</th>
                                            <th className="text-gray-700 font-semibold">Disiplin</th>
                                            <th className="text-gray-700 font-semibold text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pagedRecords.map((r) => (
                                            <tr key={r.id} className="hover:bg-blue-50 transition-colors">
                                                <td className="text-gray-900 font-medium">{r?.user?.namaLengkap || "-"}</td>
                                                <td className="text-gray-600">{r?.user?.kelas || "-"}</td>
                                                <td className="text-gray-600">{r?.periode || "-"}</td>
                                                <td className="text-gray-600">{r?.unit || "-"}</td>
                                                <td className="text-gray-600">{r?.pengawas || "-"}</td>
                                                <td className="text-gray-600">{typeof r?.nilaiDisiplin === "number" ? r.nilaiDisiplin : r?.nilaiDisiplin ?? "-"}</td>
                                                <td>
                                                    {/* button aksi */}
                                                    <div className="flex justify-end gap-2">
                                                        <button type="button" className="btn btn-xs" onClick={() => openDetail(r.id)} title="Lihat detail">
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                        <button type="button" className="btn btn-xs" onClick={() => openEdit(r.id)} disabled={formLoading} title="Edit">
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-xs"
                                                            onClick={() => handlePrintFromList(r.id)}
                                                            disabled={detailLoading}
                                                            title="Cetak PDF"
                                                        >
                                                            <Printer className="w-4 h-4" />
                                                        </button>
                                                        <button type="button" className="btn btn-xs" onClick={() => handleDelete(r.id)} disabled={formLoading} title="Hapus">
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                {/* pagination */}
                                <div className="px-4 sm:px-6 py-3 flex items-center justify-between">
                                    <div className="text-sm text-gray-600">
                                        Halaman <b>{page}</b> dari <b>{totalPages}</b>
                                    </div>
                                    <div className="join">
                                        <button className="join-item btn" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                                            Prev
                                        </button>
                                        <button className="join-item btn btn-active">{page}</button>
                                        <button
                                            className="join-item btn"
                                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                            disabled={page >= totalPages}
                                        >
                                            Next
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </motion.div>

                    {/* form modal tambah/edit */}
                    <dialog
                        className={`modal ${formOpen ? "modal-open" : ""}`}
                        open={formOpen}
                        onClose={closeForm}
                        onCancel={(e) => {
                            e.preventDefault()
                            closeForm()
                        }}
                    >
                        {/* header form */}
                        <div className="modal-box max-w-6xl bg-white">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-bold text-lg text-gray-900">
                                        {formMode === "edit" ? "Edit Form Kehadiran & Kinerja" : "Tambah Form Kehadiran & Kinerja"}
                                    </h3>
                                    <p className="text-sm text-gray-600">Isi identitas, nilai, dan kehadiran per tanggal</p>
                                </div>
                                <button className="btn btn-sm btn-circle" onClick={closeForm}>
                                    ✕
                                </button>
                            </div>

                            {formError ? (
                                <div className="alert alert-error mt-4">
                                    <AlertCircle className="w-5 h-5" />
                                    <span className="text-sm">{formError}</span>
                                </div>
                            ) : null}

                            {formFieldErrors.length ? (
                                <div className="mt-3 text-sm text-red-600">
                                    {formFieldErrors.map((msg) => (
                                        <div key={msg}>{msg}</div>
                                    ))}
                                </div>
                            ) : null}
                            {/* form data  */}
                            <form key={formInstanceKey} className="mt-4 space-y-6" onSubmit={submitForm}>
                                <div className="border border-gray-200 rounded-lg p-4">
                                    <h4 className="font-semibold text-gray-900 mb-3">Identitas</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Siswa</span>
                                            </div>
                                            <div className="relative">
                                                <input
                                                    className="input input-bordered w-full"
                                                    type="text"
                                                    value={
                                                        formMode === "edit"
                                                            ? selectedSiswa
                                                                ? `${selectedSiswa?.namaLengkap || ""} (${selectedSiswa?.username || ""})`
                                                                : siswaSearch || formData?.username || ""
                                                            : siswaSearch
                                                    }
                                                    placeholder={siswaLoading ? "Memuat siswa..." : "Cari siswa (nama / username / NISN)"}
                                                    disabled={formMode === "edit" || siswaLoading}
                                                    onFocus={() => {
                                                        if (formMode !== "edit") setSiswaSearchOpen(true)
                                                    }}
                                                    onBlur={() => {
                                                        window.setTimeout(() => setSiswaSearchOpen(false), 150)
                                                    }}
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Enter" && siswaSearchOpen) e.preventDefault()
                                                    }}
                                                    onChange={(e) => {
                                                        const v = e.target.value
                                                        setSiswaSearch(v)
                                                        setSiswaSearchOpen(true)
                                                        if (!String(v || "").trim()) {
                                                            setFormData((p) => ({
                                                                ...(p || emptyForm()),
                                                                username: "",
                                                                namaLengkap: "",
                                                                nisn: "",
                                                                kelas: "",
                                                            }))
                                                        }
                                                    }}
                                                />
                                                {formMode !== "edit" && siswaSearchOpen ? (
                                                    <div className="absolute z-50 mt-1 w-full rounded-box border border-gray-200 bg-white shadow">
                                                        {filteredSiswaOptions.length ? (
                                                            <ul className="menu menu-sm max-h-60 overflow-auto">
                                                                {filteredSiswaOptions.map((s) => {
                                                                    const label = `${s?.namaLengkap || ""} (${s?.username || ""})`
                                                                    const sub = [
                                                                        s?.nisn ? `NISN: ${s.nisn}` : "",
                                                                        s?.kelas ? `Kelas: ${s.kelas}` : "",
                                                                    ]
                                                                        .filter(Boolean)
                                                                        .join(" • ")
                                                                    return (
                                                                        <li key={s?.id || s?.username || label}>
                                                                            <button
                                                                                type="button"
                                                                                className="flex flex-col items-start gap-0"
                                                                                onClick={() => {
                                                                                    const username = s?.username || ""
                                                                                    setFormData((p) => ({
                                                                                        ...(p || emptyForm()),
                                                                                        username,
                                                                                        namaLengkap: s?.namaLengkap || "",
                                                                                        nisn: s?.nisn || "",
                                                                                        kelas: s?.kelas || "",
                                                                                    }))
                                                                                    setSiswaSearch(label)
                                                                                    setSiswaSearchOpen(false)
                                                                                }}
                                                                            >
                                                                                <span className="text-sm">{label}</span>
                                                                                {sub ? <span className="text-xs text-gray-500">{sub}</span> : null}
                                                                            </button>
                                                                        </li>
                                                                    )
                                                                })}
                                                            </ul>
                                                        ) : (
                                                            <div className="p-3 text-sm text-gray-500">Siswa tidak ditemukan</div>
                                                        )}
                                                    </div>
                                                ) : null}
                                            </div>
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Nama</span>
                                            </div>
                                            <input className="input input-bordered" value={formData?.namaLengkap || ""} readOnly />
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">NISN</span>
                                            </div>
                                            <input className="input input-bordered" value={formData?.nisn || ""} readOnly />
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Kelas/Jurusan</span>
                                            </div>
                                            <input className="input input-bordered" value={formData?.kelas || ""} readOnly />
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Periode</span>
                                            </div>
                                            <input
                                                className="input input-bordered"
                                                value={formData?.periode || ""}
                                                onChange={(e) => setFormData((p) => ({ ...(p || emptyForm()), periode: e.target.value }))}
                                                placeholder="mis: 2025/2026"
                                            />
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Unit</span>
                                            </div>
                                            <select value={formData?.unit || ""}
                                                onChange={(e) => setFormData((p) => ({ ...(p || emptyForm()), unit: e.target.value }))}
                                                className="select select-bordered"
                                            >
                                                <option value="" disabled>Pilih Unit Tefa</option>
                                                <option value="Animasi 2D & 3D">Animasi 2D & 3D</option>
                                                <option value="Software & Web Desain">Software & Web Desain</option>
                                                <option value="Foto & Video Grafis">Foto & Video Grafis</option>
                                                <option value="Desain Grafis & Percetakan">Desain Grafis & Percetakan</option>
                                            </select>
                                        </label>

                                        <label className="form-control">
                                            <div className="label">
                                                <span className="label-text">Pengawas</span>
                                            </div>
                                            <select className="select select-bordered" value={formData?.pengawas || ""} onChange={(e) => setFormData((p) => ({ ...(p || emptyForm()), pengawas: e.target.value }))}>
                                                <option value="">Pilih Pengawas</option>
                                                <option value="Sopyan Hadiyanto S.Sn">Sopyan Hadiyanto S.Sn</option>
                                                <option value="M Rizki Ramadhan S.Kom">M Rizki Ramadhan S.Kom</option>
                                                <option value="Septiana Indra Permana S.Kom - M Abdu Alafgani S.Kom">Septiana Indra Permana S.Kom - M Abdu Alafgani S.Kom</option>
                                                <option value="Farhan Ainu Bikzy S.Sn - Adi Ardiyansyah S.Kom">Farhan Ainu Bikzy S.Sn - Adi Ardiyansyah S.Kom</option>
                                            </select>
                                        </label>

                                        <div className="md:col-span-3 flex justify-end">
                                            <div className="tooltip tooltip-primary" data-tip="ambil absensi harian dari logbook, harap pilih siswa dahulu ya min!">
                                                <button
                                                    type="button"
                                                    className="btn btn-primary"
                                                    onClick={autofillFromLogbook}
                                                    disabled={logbooksLoading || formLoading}
                                                >
                                                    {logbooksLoading ? "Mengambil logbook..." : "Ambil Kehadiran dari Logbook"}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="border border-gray-200 rounded-lg p-4">
                                    <h4 className="font-semibold text-gray-900 mb-3">Nilai & Catatan</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {[
                                            ["Disiplin", "nilaiDisiplin", "catatanDisiplin"],
                                            ["APD", "nilaiApd", "catatanApd"],
                                            ["Kerjasama", "nilaiKerjasama", "catatanKerjasama"],
                                            ["Teknis", "nilaiTeknis", "catatanTeknis"],
                                            ["Hasil Kerja", "nilaiHasilKerja", "catatanHasilKerja"],
                                        ].map(([label, nilaiKey, catatanKey]) => (
                                            <div key={label} className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                                <div className="text-sm font-semibold text-gray-900">{label}</div>
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={100}
                                                        className="input input-bordered input-sm"
                                                        value={formData?.[nilaiKey] ?? ""}
                                                        onChange={(e) => setFormData((p) => ({ ...(p || emptyForm()), [nilaiKey]: e.target.value }))}
                                                        placeholder="0-100"
                                                    />
                                                    <input
                                                        className="input input-bordered input-sm sm:col-span-2"
                                                        value={formData?.[catatanKey] ?? ""}
                                                        onChange={(e) => setFormData((p) => ({ ...(p || emptyForm()), [catatanKey]: e.target.value }))}
                                                        placeholder="Catatan"
                                                    />
                                                </div>
                                            </div>
                                        ))}

                                        <fieldset className="fieldset">
                                            <legend className="fieldset-legend text-sm">Rekomendasi</legend>
                                            <textarea
                                                className="textarea textarea-bordered w-full"
                                                placeholder="tulis jika ada masukan ke siswa..."
                                                value={formData?.rekomendasi || ""}
                                                onChange={(e) => setFormData((p) => ({ ...(p || emptyForm()), rekomendasi: e.target.value }))}
                                                rows={3}
                                            />
                                        </fieldset>
                                    </div>
                                </div>

                                <div className="border border-gray-200 rounded-lg p-4">
                                    <h4 className="font-semibold text-gray-900 mb-3">Kehadiran Per Tanggal</h4>
                                    <div className="overflow-x-auto">
                                        <table className="table table-sm">
                                            <thead>
                                                <tr>
                                                    <th>No</th>
                                                    <th>Tanggal</th>
                                                    <th>Status</th>
                                                    <th>Catatan</th>
                                                    <th className="text-right">Aksi</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(Array.isArray(formData?.kehadiranItems) ? formData.kehadiranItems : []).map((row, idx) => (
                                                    <tr key={row?.clientId || row?.id || idx}>
                                                        <td>{idx + 1}</td>
                                                        <td>
                                                            <input
                                                                type="date"
                                                                className="input input-bordered input-sm"
                                                                value={row?.tanggal || ""}
                                                                onChange={(e) => updateKehadiranRow(idx, { tanggal: e.target.value })}
                                                            />
                                                        </td>
                                                        <td>
                                                            <select
                                                                className="select select-bordered select-sm"
                                                                value={row?.status || "HADIR"}
                                                                onChange={(e) => updateKehadiranRow(idx, { status: e.target.value })}
                                                            >
                                                                <option value="HADIR">Hadir</option>
                                                                <option value="SAKIT">Sakit</option>
                                                                <option value="IZIN">Izin</option>
                                                                <option value="ALPA">Alpa</option>
                                                            </select>
                                                        </td>
                                                        <td>
                                                            <input
                                                                className="input input-bordered input-sm w-full"
                                                                value={row?.catatan || ""}
                                                                onChange={(e) => updateKehadiranRow(idx, { catatan: e.target.value })}
                                                                placeholder="Opsional"
                                                            />
                                                        </td>
                                                        <td className="text-right">
                                                            <button
                                                                type="button"
                                                                className="btn btn-ghost btn-xs"
                                                                title="Hapus row"
                                                                onClick={() => removeKehadiranRow(idx)}
                                                                disabled={(Array.isArray(formData?.kehadiranItems) ? formData.kehadiranItems : []).length <= 1}
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    <div role="alert" className="alert alert-soft">
                                        <AlertCircle className="w-5 h-5" />
                                        Row akan otomatis bertambah saat diisi.
                                    </div>
                                </div>

                                <div className="modal-action">
                                    <button type="button" className="btn" onClick={closeForm} disabled={formLoading}>
                                        Batal
                                    </button>
                                    <button type="submit" className="btn btn-primary" disabled={formLoading}>
                                        {formLoading ? "Menyimpan..." : "Simpan"}
                                    </button>
                                </div>
                            </form>
                        </div>
                        <form method="dialog" className="modal-backdrop">
                            <button onClick={closeForm}>close</button>
                        </form>
                    </dialog>

                    {/* detail modal */}
                    <dialog className={`modal ${detailOpen ? "modal-open" : ""}`}>
                        <div className="modal-box max-w-4xl bg-white">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-bold text-lg text-gray-900">Detail Kehadiran & Kinerja</h3>
                                    <p className="text-sm text-gray-600">{detailData?.user?.namaLengkap || ""}</p>
                                </div>
                                <button className="btn btn-sm btn-circle" onClick={() => setDetailOpen(false)}>
                                    ✕
                                </button>
                            </div>

                            {detailError ? (
                                <div className="alert alert-error mt-4">
                                    <AlertCircle className="w-5 h-5" />
                                    <span className="text-sm">{detailError}</span>
                                </div>
                            ) : null}

                            {detailLoading ? (
                                <div className="py-10 flex items-center justify-center">
                                    <span className="loading loading-spinner loading-lg text-blue-500"></span>
                                </div>
                            ) : detailData ? (
                                // modal detail content
                                <div className="mt-4 space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <p className="text-xs text-gray-500">Periode</p>
                                            <p className="text-sm font-semibold text-gray-900">{detailData?.periode || "-"}</p>
                                        </div>
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <p className="text-xs text-gray-500">Unit</p>
                                            <p className="text-sm font-semibold text-gray-900">{detailData?.unit || "-"}</p>
                                        </div>
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <p className="text-xs text-gray-500">Pengawas</p>
                                            <p className="text-sm font-semibold text-gray-900">{detailData?.pengawas || "-"}</p>
                                        </div>
                                    </div>

                                    <div className="p-3 rounded-lg border border-gray-200">
                                        <p className="text-xs text-gray-500 mb-2">Nilai & Catatan</p>
                                        <div className="overflow-x-auto">
                                            <table className="table table-sm">
                                                <thead>
                                                    <tr>
                                                        <th>Aspek</th>
                                                        <th>Nilai</th>
                                                        <th>Catatan</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    <tr>
                                                        <td>Disiplin</td>
                                                        <td>{detailData?.nilaiDisiplin ?? "-"}</td>
                                                        <td>{detailData?.catatanDisiplin || "-"}</td>
                                                    </tr>
                                                    <tr>
                                                        <td>APD</td>
                                                        <td>{detailData?.nilaiApd ?? "-"}</td>
                                                        <td>{detailData?.catatanApd || "-"}</td>
                                                    </tr>
                                                    <tr>
                                                        <td>Kerjasama</td>
                                                        <td>{detailData?.nilaiKerjasama ?? "-"}</td>
                                                        <td>{detailData?.catatanKerjasama || "-"}</td>
                                                    </tr>
                                                    <tr>
                                                        <td>Teknis</td>
                                                        <td>{detailData?.nilaiTeknis ?? "-"}</td>
                                                        <td>{detailData?.catatanTeknis || "-"}</td>
                                                    </tr>
                                                    <tr>
                                                        <td>Hasil Kerja</td>
                                                        <td>{detailData?.nilaiHasilKerja ?? "-"}</td>
                                                        <td>{detailData?.catatanHasilKerja || "-"}</td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    <div className="p-3 rounded-lg border border-gray-200">
                                        <p className="text-xs text-gray-500 mb-2">Kehadiran</p>
                                        {(() => {
                                            const k = computeHadirStats(detailData?.kehadiranItems)
                                            return (
                                                <div className="text-sm text-gray-700 mb-3">
                                                    Total: <b>{k.total}</b> | Hadir: <b>{k.hadir}</b> | Sakit: <b>{k.sakit}</b> | Izin: <b>{k.izin}</b> | Alpa: <b>{k.alpa}</b>
                                                </div>
                                            )
                                        })()}
                                        <div className="overflow-x-auto">
                                            <table className="table table-sm">
                                                <thead>
                                                    <tr>
                                                        <th>Tanggal</th>
                                                        <th>Hadir</th>
                                                        <th>Sakit</th>
                                                        <th>Izin</th>
                                                        <th>Alpa</th>
                                                        <th>Catatan</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {(Array.isArray(detailData?.kehadiranItems) ? detailData.kehadiranItems : []).map((i) => (
                                                        <tr key={i.id}>
                                                            <td>{fmtDate(i?.tanggal)}</td>
                                                            <td>{i?.hadir ? "✓" : ""}</td>
                                                            <td>{i?.sakit ? "✓" : ""}</td>
                                                            <td>{i?.izin ? "✓" : ""}</td>
                                                            <td>{i?.alpa ? "✓" : ""}</td>
                                                            <td>{i?.catatan || "-"}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    <div className="p-3 rounded-lg border border-gray-200">
                                        <p className="text-xs text-gray-500">Rekomendasi</p>
                                        <p className="text-sm text-gray-900 whitespace-pre-wrap">{detailData?.rekomendasi || "-"}</p>
                                    </div>
                                </div>
                            ) : (
                                <div className="py-8 text-center text-gray-500">Tidak ada data</div>
                            )}

                            <div className="modal-action">
                                {detailData ? (
                                    <button type="button" className="btn btn-outline" onClick={() => printDetailPdf(detailData)} disabled={detailLoading}>
                                        <Download className="w-4 h-4" />
                                        Cetak PDF
                                    </button>
                                ) : null}
                                <button className="btn" onClick={() => setDetailOpen(false)}>
                                    Tutup
                                </button>
                            </div>
                        </div>
                        <form method="dialog" className="modal-backdrop">
                            <button onClick={() => setDetailOpen(false)}>close</button>
                        </form>
                    </dialog>
                </main>
            </div>

            <AdminSidebar isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
        </div>
    )
}
