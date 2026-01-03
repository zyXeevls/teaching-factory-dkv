import { useEffect, useMemo, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { motion } from "framer-motion"
import { AlertCircle, Download, Eye, Printer, Award, Plus, Pencil, Trash2, RefreshCw } from "lucide-react"
import AdminSidebar from "@/components/admin/AdminSidebar"
import AdminTopbar from "@/components/admin/AdminTopbar"
import { pasporSkillAdminService } from "@/services/pasporSkillAdminService"
import { userAdminService } from "@/services/userAdminService"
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

// convert date input value to YYYY-MM-DD 
const toDateInputValue = (value) => {
    if (!value) return ""
    try {
        const d = new Date(value)
        if (Number.isNaN(d.getTime())) return ""
        const yyyy = d.getFullYear()
        const mm = String(d.getMonth() + 1).padStart(2, "0")
        const dd = String(d.getDate()).padStart(2, "0")
        return `${yyyy}-${mm}-${dd}`
    } catch {
        return ""
    }
}

// error zod agar bisa dibaca di frontend
const normalizeZodErrors = (errors) => {
    if (!Array.isArray(errors)) return []
    return errors
        .map((e) => {
            const field = e?.field ? String(e.field) : ""
            const message = e?.message ? String(e.message) : "Validasi gagal"
            return field ? `${field}: ${message}` : message
        })
        .filter(Boolean)
}

// conver ke number atau null jika ggal
const toNumberOrNull = (value) => {
    const v = String(value ?? "").trim()
    if (!v) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
}

//cek apakah row kosong berdasarkan keys
const isEmptyRow = (row, keys) => keys.every((k) => !String(row?.[k] ?? "").trim())

const STATUS_PENGUASAAN_OPTIONS = ["LANJUT", "MENENGAH", "DASAR"]

const REKAP_STORAGE_PREFIX = "pasporSkillRekap::"

const todayInput = () => new Date().toISOString().slice(0, 10)

const DEFAULT_SOFT_ASPEK = ["Disiplin Waktu", "Kerja Sama Tim", "Komunikasi", "Kepemimpinan"]

const TEKNIS_KEYS = ["kompetensi", "bukti", "tanggal", "verifikasi", "level"]
const SOFT_KEYS = ["aspek", "bukti", "verifikasi", "level"]
const PORTOFOLIO_KEYS = ["nama", "deskripsi", "hasil", "nilai", "status"]

// generate clientId unique untuk row otomatis
const newClientId = () => {
    try {
        if (globalThis?.crypto?.randomUUID) return globalThis.crypto.randomUUID()
    } catch {
        // ignore
    }
    return `${Date.now()}_${Math.random().toString(16).slice(2)}`
}

//buat row kosong
const emptyTeknisRow = () => ({ clientId: newClientId(), id: null, kompetensi: "", bukti: "", tanggal: "", verifikasi: "", level: "" })
const emptySoftRow = () => ({ clientId: newClientId(), id: null, aspek: "", bukti: "", verifikasi: "", level: "" })
const emptyPortofolioRow = () => ({ clientId: newClientId(), id: null, nama: "", deskripsi: "", hasil: "", nilai: "", status: "" })

//menambahkan row kosong di akhir 
const withTrailingEmptyRow = (rows, makeEmptyRow, keys, minLen = 0) => {
    const list = Array.isArray(rows) ? [...rows] : []
    while (list.length < minLen) list.push(makeEmptyRow())
    if (!list.length) list.push(makeEmptyRow())
    if (!isEmptyRow(list[list.length - 1], keys)) list.push(makeEmptyRow())
    return list
}

export default function PasporSkillSiswaDashboard() {
    const { user, logout } = useAuth()
    const [isDrawerOpen, setIsDrawerOpen] = useState(false)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState("")
    const [skills, setSkills] = useState([])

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

    const [siswaOptions, setSiswaOptions] = useState([])
    const [siswaLoading, setSiswaLoading] = useState(false)
    const [siswaSearch, setSiswaSearch] = useState("")
    const [siswaSearchOpen, setSiswaSearchOpen] = useState(false)

    const [formData, setFormData] = useState({
        username: "",
        namaLengkap: "",
        nisn: "",
        kelas: "",
        periode: "",
        unit: "",
        verifikasiDefault: "",

        rekap: {
            avgTeknis: "",
            avgSoft: "",
            csi: "",
            statusPenguasaan: "",
        },

        teknis: Array.from({ length: 1 }).map(() => emptyTeknisRow()),
        soft: [...DEFAULT_SOFT_ASPEK.map((aspek) => ({ clientId: newClientId(), id: null, aspek, bukti: "", verifikasi: "", level: "" })), emptySoftRow()],
        portofolio: Array.from({ length: 1 }).map(() => emptyPortofolioRow()),
    })

    const handleLogout = (e) => {
        e?.preventDefault?.()
        logout()
        window.location.assign("/")
    }

    //fetch list paspor skill
    const fetchList = async ({ force = false } = {}) => {
        try {
            setLoading(true)
            setError("")
            const data = await pasporSkillAdminService.listAll({ force })
            setSkills(data)
        } catch (e) {
            console.error("Error fetching paspor skill admin list:", e)
            setSkills([])
            setError(e?.response?.data?.message || e?.message || "Gagal memuat paspor skill")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchList()
    }, [])

    //key untuk penyimpanan rekap di localstorage
    const rekapStorageKey = (username, periode, unit) => {
        const u = String(username || "").trim()
        const p = String(periode || "").trim()
        const un = String(unit || "").trim()
        return `${REKAP_STORAGE_PREFIX}${u}__${p}__${un}`
    }

    //load rekap dari localsorege
    const loadStoredRekap = (username, periode, unit) => {
        try {
            const key = rekapStorageKey(username, periode, unit)
            const raw = localStorage.getItem(key)
            if (!raw) return null
            const parsed = JSON.parse(raw)
            if (!parsed || typeof parsed !== "object") return null
            return {
                avgTeknis: String(parsed?.avgTeknis ?? ""),
                avgSoft: String(parsed?.avgSoft ?? ""),
                csi: String(parsed?.csi ?? ""),
                statusPenguasaan: String(parsed?.statusPenguasaan ?? ""),
            }
        } catch {
            return null
        }
    }

    //save rekap ke localstorage
    const saveStoredRekap = (username, periode, unit, rekap) => {
        const key = rekapStorageKey(username, periode, unit)
        const payload = {
            avgTeknis: String(rekap?.avgTeknis ?? "").trim(),
            avgSoft: String(rekap?.avgSoft ?? "").trim(),
            csi: String(rekap?.csi ?? "").trim(),
            statusPenguasaan: String(rekap?.statusPenguasaan ?? "").trim(),
        }

        const allEmpty = !payload.avgTeknis && !payload.avgSoft && !payload.csi && !payload.statusPenguasaan
        if (allEmpty) {
            try {
                localStorage.removeItem(key)
            } catch {
                // ignore
            }
            return
        }

        try {
            localStorage.setItem(key, JSON.stringify(payload))
        } catch {
            // ignore
        }
    }

    //fetch list siswa untuk dropdown
    useEffect(() => {
        const run = async () => {
            try {
                setSiswaLoading(true)
                const list = await userAdminService.listSiswa()
                setSiswaOptions(list)
            } catch (e) {
                console.error("Error fetching siswa list:", e)
                setSiswaOptions([])
            } finally {
                setSiswaLoading(false)
            }
        }

        run()
    }, [])

    //selected siswa dari data form
    const selectedSiswa = useMemo(() => {
        const username = String(formData?.username || "").trim()
        if (!username) return null
        return siswaOptions.find((s) => String(s?.username) === String(username)) || null
    }, [formData?.username, siswaOptions])

    //filter dropdown siswa berdasarkan pencarian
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

    //mengelompokan skills berdasarkan siswa, periode, unit
    const packages = useMemo(() => {
        const keyOf = (s) => {
            const username = s?.user?.username || s?.username || ""
            const periode = s?.periode || ""
            const unit = s?.unit || ""
            return `${username}__${periode}__${unit}`
        }

        const map = new Map()
        for (const s of skills) {
            const key = keyOf(s)
            const existing = map.get(key)
            const items = existing?.items ? existing.items : []
            const next = {
                key,
                username: s?.user?.username || s?.username || "",
                periode: s?.periode || "",
                unit: s?.unit || "",
                user: s?.user || existing?.user || null,
                items: [...items, s],
            }
            map.set(key, next)
        }

        const list = Array.from(map.values()).map((pkg) => {
            const items = Array.isArray(pkg.items) ? pkg.items : []
            const count = (tipe) => items.filter((s) => String(s?.tipe) === tipe).length
            return {
                ...pkg,
                representativeId: items.find((x) => x?.id)?.id ?? null,
                countTeknis: count("TEKNIS"),
                countSoft: count("SOFT"),
                countPortofolio: count("PORTOFOLIO"),
            }
        })

        list.sort((a, b) => {
            const an = String(a?.user?.namaLengkap || "").toLowerCase()
            const bn = String(b?.user?.namaLengkap || "").toLowerCase()
            if (an !== bn) return an.localeCompare(bn)
            const ap = String(a?.periode || "")
            const bp = String(b?.periode || "")
            if (ap !== bp) return ap.localeCompare(bp)
            return String(a?.unit || "").localeCompare(String(b?.unit || ""))
        })

        return list
    }, [skills])

    const stats = useMemo(() => {
        const total = packages.length
        const uniqueSiswa = new Set(packages.map((p) => p?.username).filter(Boolean)).size
        const countTipe = (tipe) => skills.filter((s) => String(s?.tipe) === tipe).length
        return {
            total,
            uniqueSiswa,
            teknis: countTipe("TEKNIS"),
            soft: countTipe("SOFT"),
            portofolio: countTipe("PORTOFOLIO"),
        }
    }, [packages, skills])

    //open dtail paket paspor skill
    const openDetailPackage = async (pkg) => {
        try {
            setDetailOpen(true)
            setDetailLoading(true)
            setDetailError("")
            setDetailData(null)

            const username = String(pkg?.username || "").trim()
            const periode = String(pkg?.periode || "").trim()
            const unit = String(pkg?.unit || "").trim()
            if (!username || !periode || !unit) throw new Error("Data paket tidak lengkap")

            const data = await pasporSkillAdminService.byPeriodeUnit(username, periode, unit)
            const storedRekap = loadStoredRekap(username, periode, unit)
            setDetailData({
                ...(data || {}),
                rekapManual: storedRekap,
            })
        } catch (e) {
            console.error("Error fetching paspor skill detail:", e)
            setDetailError(e?.response?.data?.message || e?.message || "Gagal memuat detail")
        } finally {
            setDetailLoading(false)
        }
    }

    //empty form data
    const emptyForm = () => ({
        username: "",
        namaLengkap: "",
        nisn: "",
        kelas: "",
        periode: "",
        unit: "",
        verifikasiDefault: "",
        rekap: {
            avgTeknis: "",
            avgSoft: "",
            csi: "",
            statusPenguasaan: "",
        },
        teknis: Array.from({ length: 1 }).map(() => emptyTeknisRow()),
        soft: [...DEFAULT_SOFT_ASPEK.map((aspek) => ({ clientId: newClientId(), id: null, aspek, bukti: "", verifikasi: "", level: "" })), emptySoftRow()],
        portofolio: Array.from({ length: 1 }).map(() => emptyPortofolioRow()),
    })

    //update field rekap di form
    const updateRekapField = (key, value) => {
        setFormData((p) => ({
            ...p,
            rekap: {
                ...(p.rekap || {}),
                [key]: value,
            },
        }))
    }

    //upate row teknis di form
    const updateTeknisRow = (idx, patch) => {
        setFormData((p) => {
            const teknis = Array.isArray(p.teknis) ? [...p.teknis] : []
            teknis[idx] = { ...(teknis[idx] || emptyTeknisRow()), ...patch }
            return { ...p, teknis: withTrailingEmptyRow(teknis, emptyTeknisRow, TEKNIS_KEYS, 1) }
        })
    }

    //update row non teknis (soft skill) 
    const updateSoftRow = (idx, patch) => {
        setFormData((p) => {
            const soft = Array.isArray(p.soft) ? [...p.soft] : []
            soft[idx] = { ...(soft[idx] || emptySoftRow()), ...patch }
            return { ...p, soft: withTrailingEmptyRow(soft, emptySoftRow, SOFT_KEYS, DEFAULT_SOFT_ASPEK.length + 1) }
        })
    }

    //update row porto
    const updatePortofolioRow = (idx, patch) => {
        setFormData((p) => {
            const portofolio = Array.isArray(p.portofolio) ? [...p.portofolio] : []
            portofolio[idx] = { ...(portofolio[idx] || emptyPortofolioRow()), ...patch }
            return { ...p, portofolio: withTrailingEmptyRow(portofolio, emptyPortofolioRow, PORTOFOLIO_KEYS, 1) }
        })
    }

    //open form buat baru
    const openCreate = () => {
        setFormMode("create")
        setFormError("")
        setFormFieldErrors([])
        setFormData(emptyForm())
        setSiswaSearch("")
        setSiswaSearchOpen(false)
        setFormInstanceKey((k) => k + 1)
        setFormOpen(true)
    }

    //open form edit
    const openEdit = async (id) => {
        try {
            setFormMode("edit")
            setFormError("")
            setFormFieldErrors([])
            setFormLoading(true)
            setFormInstanceKey((k) => k + 1)
            setFormOpen(true)

            const one = await pasporSkillAdminService.detail(id)
            if (!one) throw new Error("Data tidak ditemukan")
            const username = one?.user?.username
            const periode = one?.periode
            const unit = one?.unit
            if (!username || !periode || !unit) throw new Error("Data paket tidak lengkap")

            const storedRekap = loadStoredRekap(username, periode, unit)

            const pkg = await pasporSkillAdminService.byPeriodeUnit(username, periode, unit)
            if (!pkg?.skills) throw new Error("Gagal memuat paket paspor skill")

            const skillsPkg = Array.isArray(pkg.skills) ? pkg.skills : []
            const teknisExisting = skillsPkg.filter((s) => String(s?.tipe) === "TEKNIS")
            const softExisting = skillsPkg.filter((s) => String(s?.tipe) === "SOFT")
            const portExisting = skillsPkg.filter((s) => String(s?.tipe) === "PORTOFOLIO")

            const teknisCount = Math.max(1, teknisExisting.length)
            const portCount = Math.max(1, portExisting.length)

            const teknis = Array.from({ length: teknisCount }).map((_, idx) => {
                const r = teknisExisting[idx]
                return {
                    clientId: newClientId(),
                    id: r?.id ?? null,
                    kompetensi: r?.nama || "",
                    bukti: r?.bukti || "",
                    tanggal: toDateInputValue(r?.tanggal) || "",
                    verifikasi: r?.verifikasi || "",
                    level: typeof r?.level === "number" ? String(r.level) : r?.level ? String(r.level) : "",
                }
            })

            const softMap = new Map(softExisting.map((r) => [String(r?.nama || "").toLowerCase(), r]))
            const soft = DEFAULT_SOFT_ASPEK.map((aspek) => {
                const r = softMap.get(aspek.toLowerCase())
                return {
                    clientId: newClientId(),
                    id: r?.id ?? null,
                    aspek,
                    bukti: r?.bukti || "",
                    verifikasi: r?.verifikasi || "",
                    level: typeof r?.level === "number" ? String(r.level) : r?.level ? String(r.level) : "",
                }
            })
            const softUsedKeys = new Set(DEFAULT_SOFT_ASPEK.map((a) => a.toLowerCase()))
            const softExtras = softExisting
                .filter((r) => !softUsedKeys.has(String(r?.nama || "").toLowerCase()))
                .map((r) => ({
                    clientId: newClientId(),
                    id: r?.id ?? null,
                    aspek: r?.nama || "",
                    bukti: r?.bukti || "",
                    verifikasi: r?.verifikasi || "",
                    level: typeof r?.level === "number" ? String(r.level) : r?.level ? String(r.level) : "",
                }))

            const portofolio = Array.from({ length: portCount }).map((_, idx) => {
                const r = portExisting[idx]
                return {
                    clientId: newClientId(),
                    id: r?.id ?? null,
                    nama: r?.nama || "",
                    deskripsi: r?.deksripsi || "",
                    hasil: r?.hasil || r?.bukti || "",
                    nilai: r?.nilai || "",
                    status: r?.status || "",
                }
            })

            setFormData({
                username: pkg?.siswa?.username || username,
                namaLengkap: pkg?.siswa?.namaLengkap || one?.user?.namaLengkap || "",
                nisn: pkg?.siswa?.nisn || "",
                kelas: pkg?.siswa?.kelas || one?.user?.kelas || "",
                periode: pkg?.periode || periode,
                unit: pkg?.unit || unit,
                verifikasiDefault: "",
                rekap:
                    storedRekap ||
                    {
                        avgTeknis: "",
                        avgSoft: "",
                        csi: "",
                        statusPenguasaan: "",
                    },
                teknis: withTrailingEmptyRow(teknis, emptyTeknisRow, TEKNIS_KEYS, 1),
                soft: withTrailingEmptyRow([...soft, ...softExtras], emptySoftRow, SOFT_KEYS, DEFAULT_SOFT_ASPEK.length + 1),
                portofolio: withTrailingEmptyRow(portofolio, emptyPortofolioRow, PORTOFOLIO_KEYS, 1),
            })

            const nama = String(pkg?.siswa?.namaLengkap || one?.user?.namaLengkap || "").trim()
            const u = String(pkg?.siswa?.username || username || "").trim()
            setSiswaSearch(nama && u ? `${nama} (${u})` : u)
            setSiswaSearchOpen(false)
        } catch (e) {
            console.error("Error opening edit paspor skill:", e)
            setFormError(e?.response?.data?.message || e?.message || "Gagal memuat data untuk edit")
        } finally {
            setFormLoading(false)
        }
    }

    //tutup form
    const closeForm = () => {
        setFormOpen(false)
        setFormLoading(false)
        setFormError("")
        setFormFieldErrors([])
        setFormMode("create")
        setFormData(emptyForm())
        setSiswaSearch("")
        setSiswaSearchOpen(false)
        setFormInstanceKey((k) => k + 1)
    }

    const rekapDraft = formData?.rekap || { avgTeknis: "", avgSoft: "", csi: "", statusPenguasaan: "" }

    const submitForm = async (e) => {
        e?.preventDefault?.()

        setFormError("")
        setFormFieldErrors([])

        const username = String(formData.username || "").trim()
        const periode = String(formData.periode || "").trim()
        const unit = String(formData.unit || "").trim()
        const verifikasiDefault = String(formData.verifikasiDefault || "").trim()

        if (!username || !periode || !unit) {
            setFormError("Lengkapi Identitas: siswa, periode, unit")
            return
        }

        const teknisRows = formData.teknis || []
        const softRows = formData.soft || []
        const portRows = formData.portofolio || []

        const anyTeknis = teknisRows.some((r) => !isEmptyRow(r, TEKNIS_KEYS))
        const anySoft = softRows.some((r) => !isEmptyRow(r, ["bukti", "verifikasi", "level"]))
        const anyPort = portRows.some((r) => !isEmptyRow(r, ["nama", "hasil"]))

        if (!anyTeknis || !anySoft || !anyPort) {
            setFormError("Wajib ada data di A (Teknis), B (Soft Skills), dan C (Portofolio)")
            return
        }

        const defaultTanggal = teknisRows.find((r) => String(r?.tanggal || "").trim())?.tanggal || todayInput()

        try {
            setFormLoading(true)

            // A. Kompetensi Teknis
            for (const row of teknisRows) {
                const empty = isEmptyRow(row, TEKNIS_KEYS)
                if (empty) continue

                const kompetensi = String(row.kompetensi || "").trim()
                const bukti = String(row.bukti || "").trim()
                const tanggal = String(row.tanggal || "").trim()
                const verifikasi = String(row.verifikasi || "").trim()
                const level = toNumberOrNull(row.level)

                if (!kompetensi || !bukti || !tanggal || !verifikasi || level === null) {
                    setFormError("Lengkapi semua kolom pada baris Kompetensi Teknis yang diisi")
                    setFormLoading(false)
                    return
                }

                const payload = {
                    username,
                    periode,
                    unit,
                    tipe: "TEKNIS",
                    nama: kompetensi,
                    bukti,
                    tanggal,
                    verifikasi,
                    level,
                }

                if (formMode === "edit" && row.id) await pasporSkillAdminService.update(row.id, payload)
                else await pasporSkillAdminService.create(payload)
            }

            // B. Soft Skills
            for (const row of softRows) {
                const empty = isEmptyRow(row, ["bukti", "verifikasi", "level"])
                if (empty) continue

                const aspek = String(row.aspek || "").trim()
                const bukti = String(row.bukti || "").trim()
                const verifikasi = String(row.verifikasi || "").trim()
                const level = toNumberOrNull(row.level)

                if (!aspek || !bukti || !verifikasi || level === null) {
                    setFormError("Lengkapi Bukti/Verifikasi/Level pada Soft Skills yang diisi")
                    setFormLoading(false)
                    return
                }

                const payload = {
                    username,
                    periode,
                    unit,
                    tipe: "SOFT",
                    nama: aspek,
                    bukti,
                    tanggal: defaultTanggal,
                    verifikasi,
                    level,
                }

                if (formMode === "edit" && row.id) await pasporSkillAdminService.update(row.id, payload)
                else await pasporSkillAdminService.create(payload)
            }

            // C. Portofolio
            for (const row of portRows) {
                const empty = isEmptyRow(row, PORTOFOLIO_KEYS)
                if (empty) continue

                const nama = String(row.nama || "").trim()
                const hasil = String(row.hasil || "").trim()
                const deskripsi = String(row.deskripsi || "").trim()
                const nilai = String(row.nilai || "").trim()
                const status = String(row.status || "").trim()

                const verifikasi = verifikasiDefault || "-"
                if (!nama || !hasil) {
                    setFormError("Lengkapi minimal Nama Proyek dan Hasil (foto/link) pada Portofolio yang diisi")
                    setFormLoading(false)
                    return
                }

                const payload = {
                    username,
                    periode,
                    unit,
                    tipe: "PORTOFOLIO",
                    nama,
                    bukti: hasil,
                    tanggal: defaultTanggal,
                    verifikasi,
                    ...(deskripsi ? { deskripsi } : {}),
                    ...(hasil ? { hasil } : {}),
                    ...(nilai ? { nilai } : {}),
                    ...(status ? { status } : {}),
                }

                if (formMode === "edit" && row.id) await pasporSkillAdminService.update(row.id, payload)
                else await pasporSkillAdminService.create(payload)
            }

            saveStoredRekap(username, periode, unit, formData?.rekap)

            closeForm()
            await fetchList()
        } catch (e2) {
            console.error("Error saving paspor skill:", e2)
            const message = e2?.response?.data?.message || e2?.message || "Gagal menyimpan"
            setFormError(message)
            const fieldErrors = normalizeZodErrors(e2?.response?.data?.errors)
            if (fieldErrors.length) setFormFieldErrors(fieldErrors)
        } finally {
            setFormLoading(false)
        }
    }

    const handleDelete = async (id) => {
        const ok = window.confirm("Hapus 1 paket paspor skill (TEKNIS+SOFT+PORTOFOLIO) untuk periode & unit ini?")
        if (!ok) return

        try {
            setError("")

            const one = await pasporSkillAdminService.detail(id)
            if (!one?.user?.username || !one?.periode || !one?.unit) throw new Error("Data paket tidak lengkap")

            const pkg = await pasporSkillAdminService.byPeriodeUnit(one.user.username, one.periode, one.unit)
            const ids = Array.isArray(pkg?.skills) ? pkg.skills.map((s) => s.id).filter(Boolean) : []
            for (const skillId of ids) {
                await pasporSkillAdminService.remove(skillId)
            }

            await fetchList()
        } catch (e) {
            console.error("Error deleting paspor skill package:", e)
            setError(e?.response?.data?.message || e?.message || "Gagal menghapus paket")
        }
    }

    //function export ke excel
    const exportExcel = () => {
        const rows = skills.map((r) => ({
            ID: r.id,
            Siswa: r?.user?.namaLengkap || "",
            Username: r?.user?.username || "",
            Kelas: r?.user?.kelas || "",
            Periode: r?.periode || "",
            Unit: r?.unit || "",
            Tipe: r?.tipe || "",
            Nama: r?.nama || "",
            Bukti: r?.bukti || "",
            Tanggal: r?.tanggal ? new Date(r.tanggal).toLocaleDateString("id-ID") : "",
            Verifikasi: r?.verifikasi || "",
            Level: typeof r?.level === "number" ? r.level : r?.level ?? "",
            Deskripsi: r?.deksripsi || "",
            Hasil: r?.hasil || "",
            Nilai: r?.nilai || "",
            Status: r?.status || "",
        }))

        const ws = XLSX.utils.json_to_sheet(rows)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, "PasporSkill")
        XLSX.writeFile(wb, `paspor_skill_${new Date().toISOString().slice(0, 10)}.xlsx`)
    }

    //saniitize nama file yang aman
    const safeFilePart = (value) => String(value || "").trim().replace(/[^a-z0-9._-]+/gi, "_")

    //function export ke pdf
    const printPackagePdf = (pkg) => {
        const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" })
        doc.setFontSize(14)
        doc.text("Paspor Skill Siswa", 40, 40)

        doc.setFontSize(12)
        doc.text("Teaching Factory DKV SMK Negeri 1 Rangkasbitung", 40, 58)

        doc.setFontSize(10)
        doc.text(`Export: ${new Date().toLocaleString("id-ID")}`, 40, 74)

        const siswa = pkg?.siswa || pkg?.user || {}
        const skillsPkg = Array.isArray(pkg?.skills) ? pkg.skills : []
        const teknis = skillsPkg.filter((s) => String(s?.tipe) === "TEKNIS")
        const soft = skillsPkg.filter((s) => String(s?.tipe) === "SOFT")
        const portofolio = skillsPkg.filter((s) => String(s?.tipe) === "PORTOFOLIO")

        const meta = [
            ["Siswa", `${siswa?.namaLengkap || "-"} (${siswa?.username || "-"})`],
            ["Kelas", siswa?.kelas || "-"],
            ["Periode", pkg?.periode || "-"],
            ["Unit", pkg?.unit || "-"],
            ["Jumlah Teknis", String(teknis.length)],
            ["Jumlah Soft", String(soft.length)],
            ["Jumlah Portofolio", String(portofolio.length)],
        ]

        autoTable(doc, {
            startY: 92,
            head: [["Field", "Value"]],
            body: meta,
            styles: { fontSize: 9 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
        })

        const rekap = pkg?.rekapManual || {}
        const rekapRows = [
            ["Rata-rata Kemampuan Teknis", String(rekap?.avgTeknis || "-")],
            ["Rata-rata Kemampuan Non-Teknis", String(rekap?.avgSoft || "-")],
            ["CSI", String(rekap?.csi || "-")],
            ["Status Penguasaan", String(rekap?.statusPenguasaan || "-")],
        ]

        autoTable(doc, {
            startY: (doc.lastAutoTable?.finalY || 75) + 12,
            head: [["Rekap Indeks Skill", "Nilai"]],
            body: rekapRows,
            styles: { fontSize: 9 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
            columnStyles: {
                0: { cellWidth: 160 },
                1: { cellWidth: 340 },
            },
        })

        let y = (doc.lastAutoTable?.finalY || 75) + 18

        doc.setFontSize(11)
        doc.text("A. Kompetensi Teknis", 40, y)
        y += 10
        autoTable(doc, {
            startY: y,
            head: [["No", "Kompetensi", "Bukti", "Tanggal", "Verifikasi", "Level"]],
            body: (teknis.length
                ? teknis
                : [{ nama: "-", bukti: "-", tanggal: null, verifikasi: "-", level: "-" }]
            ).map((r, idx) => [
                String(idx + 1),
                String(r?.nama || "-"),
                String(r?.bukti || "-"),
                fmtDate(r?.tanggal),
                String(r?.verifikasi || "-"),
                typeof r?.level === "number" ? String(r.level) : String(r?.level ?? "-"),
            ]),
            styles: { fontSize: 8 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
        })

        y = (doc.lastAutoTable?.finalY || y) + 18
        doc.text("B. Kompetensi Non-Teknis (Soft Skills)", 40, y)
        y += 10
        autoTable(doc, {
            startY: y,
            head: [["No", "Aspek", "Bukti", "Verifikasi", "Level"]],
            body: (soft.length ? soft : [{ nama: "-", bukti: "-", verifikasi: "-", level: "-" }]).map((r, idx) => [
                String(idx + 1),
                String(r?.nama || "-"),
                String(r?.bukti || "-"),
                String(r?.verifikasi || "-"),
                typeof r?.level === "number" ? String(r.level) : String(r?.level ?? "-"),
            ]),
            styles: { fontSize: 8 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
        })

        y = (doc.lastAutoTable?.finalY || y) + 18
        doc.text("C. Portofolio Produk/Proyek", 40, y)
        y += 10
        autoTable(doc, {
            startY: y,
            head: [["No", "Nama", "Deskripsi", "Hasil", "Nilai", "Status"]],
            body: (portofolio.length
                ? portofolio
                : [{ nama: "-", deksripsi: "-", hasil: "-", bukti: "-", nilai: "-", status: "-" }]
            ).map((r, idx) => [
                String(idx + 1),
                String(r?.nama || "-"),
                String(r?.deksripsi || r?.deskripsi || "-"),
                String(r?.hasil || r?.bukti || "-"),
                String(r?.nilai || "-"),
                String(r?.status || "-"),
            ]),
            styles: { fontSize: 8 },
            headStyles: { fillColor: [245, 245, 245], textColor: [17, 24, 39] },
        })

        const fileName = `paspor_skill_${safeFilePart(siswa?.username || siswa?.id || "siswa")}_${safeFilePart(pkg?.periode || "periode")}_${safeFilePart(pkg?.unit || "unit")}_${new Date().toISOString().slice(0, 10)}.pdf`
        doc.save(fileName)
    }

    //handle print dari list
    const handlePrintFromList = async (pkg) => {
        try {
            setDetailError("")
            setDetailLoading(true)

            const username = String(pkg?.username || "").trim()
            const periode = String(pkg?.periode || "").trim()
            const unit = String(pkg?.unit || "").trim()
            if (!username || !periode || !unit) throw new Error("Data paket tidak lengkap")

            const data = await pasporSkillAdminService.byPeriodeUnit(username, periode, unit)
            if (!data) throw new Error("Detail paket tidak ditemukan")
            const storedRekap = loadStoredRekap(username, periode, unit)
            printPackagePdf({
                ...(data || {}),
                rekapManual: storedRekap,
            })
        } catch (e) {
            setError(e?.response?.data?.message || e?.message || "Gagal cetak PDF")
        } finally {
            setDetailLoading(false)
        }
    }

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
                    title="Paspor Skill Siswa"
                    subtitle={`Selamat datang, ${user?.namaLengkap || ""}`}
                    onLogout={handleLogout}
                >
                    <li>
                        <a href="#profile" className="hover:bg-blue-50 text-gray-700">Profil</a>
                    </li>
                </AdminTopbar>

                {/* DATA CONTENT  */}
                <main className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-6 max-w-7xl mx-auto w-full">
                    {error ? (
                        <div className="alert alert-error mb-4">
                            <AlertCircle className="w-5 h-5" />
                            <span className="text-sm">{error}</span>
                        </div>
                    ) : null}

                    {/* CARD STATISTIK */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-5 gap-4 sm:gap-6 mb-6">
                        <div className="card bg-white shadow-md border border-gray-100 md:col-span-2">
                            <div className="card-body">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-gray-600 text-sm font-medium">Total Paspor Skill</p>
                                        <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.total}</h3>
                                    </div>
                                    <div className="bg-blue-500 p-4 rounded-full shadow-lg">
                                        <Award className="w-8 h-8 text-white" />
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
                                <p className="text-gray-600 text-sm font-medium">Teknis</p>
                                <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.teknis}</h3>
                            </div>
                        </div>

                        <div className="card bg-white shadow-md border border-gray-100">
                            <div className="card-body">
                                <p className="text-gray-600 text-sm font-medium">Soft</p>
                                <h3 className="text-3xl sm:text-4xl font-bold text-gray-900 mt-2">{stats.soft}</h3>
                            </div>
                        </div>
                    </motion.div>

                    {/* DATA TABEL */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card bg-white shadow-md border border-gray-100 overflow-hidden">
                        <div className="px-4 sm:px-6 pt-4 sm:pt-6 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-base sm:text-lg font-bold text-gray-900">Daftar Paspor Skill</h2>
                                <p className="text-sm text-gray-600">Klik detail untuk lihat data lengkap</p>
                            </div>
                            {/* action button */}
                            <div className="flex gap-2">
                                <button type="button" className="btn btn-primary" onClick={openCreate}>
                                    <Plus className="w-4 h-4" />
                                    Tambah
                                </button>
                                <button type="button" className="btn btn-success" onClick={exportExcel} disabled={loading || skills.length === 0}>
                                    <Download className="w-4 h-4" />
                                    Excel
                                </button>
                                <div className="tooltip" data-tip="refresh">
                                    <button type="button" className="btn btn-info" onClick={() => fetchList({ force: true })} disabled={loading}>
                                        <RefreshCw className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex w-full p-10 flex-col gap-4">
                                <div className="skeleton h-4 w-28"></div>
                                <div className="skeleton h-4 w-full"></div>
                                <div className="skeleton h-4 w-full"></div>
                            </div>
                        ) : packages.length === 0 ? (
                            <div className="card-body text-center py-12">
                                <p className="text-gray-500 text-lg">Belum ada data paspor skill</p>
                                <p className="text-gray-500 text-sm mt-1">Buat data paspor skill dari admin terlebih dahulu</p>
                            </div>

                            // DATA TABEL
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="table table-zebra w-full">
                                    <thead className="bg-gray-50 border-b border-gray-200">
                                        <tr>
                                            <th className="text-gray-700 font-semibold">Siswa</th>
                                            <th className="text-gray-700 font-semibold">Kelas</th>
                                            <th className="text-gray-700 font-semibold">Periode</th>
                                            <th className="text-gray-700 font-semibold">Unit</th>
                                            <th className="text-gray-700 font-semibold">Ringkasan</th>
                                            <th className="text-gray-700 font-semibold text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {packages.map((p) => (
                                            <tr key={p.key} className="hover:bg-blue-50 transition-colors">
                                                <td className="text-gray-900 font-medium">{p?.user?.namaLengkap || "-"}</td>
                                                <td className="text-gray-600">{p?.user?.kelas || "-"}</td>
                                                <td className="text-gray-600">{p?.periode || "-"}</td>
                                                <td className="text-gray-600">{p?.unit || "-"}</td>
                                                <td className="text-gray-600">
                                                    Teknis: {p.countTeknis} • Soft: {p.countSoft} • Portofolio: {p.countPortofolio}
                                                </td>
                                                <td>
                                                    <div className="flex justify-end gap-2">
                                                        <button type="button" className="btn btn-xs" onClick={() => openDetailPackage(p)} title="Lihat Detail">
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                        <button type="button" className="btn btn-xs" onClick={() => openEdit(p.representativeId)} disabled={formLoading || !p.representativeId} title="Edit">
                                                            <Pencil className="w-4 h-4" />
                                                        </button>
                                                        <button type="button" className="btn btn-xs" onClick={() => handlePrintFromList(p)} disabled={detailLoading} title="Print PDF">
                                                            <Printer className="w-4 h-4" />
                                                        </button>
                                                        <button type="button" className="btn btn-xs" onClick={() => handleDelete(p.representativeId)} disabled={formLoading || !p.representativeId} title="Hapus">
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </motion.div>

                    {/* FORM MODAL */}
                    <dialog
                        className={`modal ${formOpen ? "modal-open" : ""}`}
                        open={formOpen}
                        onClose={closeForm}
                        onCancel={(e) => {
                            e.preventDefault()
                            closeForm()
                        }}
                    >
                        <div className="modal-box max-w-6xl bg-white">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-bold text-lg text-gray-900">{formMode === "edit" ? "Edit Form Paspor Skill" : "Tambah Form Paspor Skill"}</h3>
                                    <p className="text-sm text-gray-600">Format sesuai lembar Paspor Skill</p>
                                </div>
                                <button className="btn btn-sm btn-circle btn-error" onClick={closeForm}>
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

                            <form key={formInstanceKey} className="mt-4 space-y-6" onSubmit={submitForm}>
                                <div className="border border-gray-200 rounded-lg p-4">
                                    <h4 className="font-semibold text-gray-900 mb-3">Identitas Siswa</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                        <label className="form-control">
                                            <div className="label"><span className="label-text">Siswa</span></div>
                                            <div className="relative">
                                                <input
                                                    className="input input-bordered w-full"
                                                    type="text"
                                                    value={formMode === "edit" ? (selectedSiswa ? `${selectedSiswa?.namaLengkap || ""} (${selectedSiswa?.username || ""})` : (siswaSearch || formData.username || "")) : siswaSearch}
                                                    placeholder={siswaLoading ? "Memuat siswa..." : "Cari siswa (nama / username / NISN)"}
                                                    disabled={formMode === "edit" || siswaLoading}
                                                    onFocus={() => {
                                                        if (formMode !== "edit") setSiswaSearchOpen(true)
                                                    }}
                                                    onBlur={() => {
                                                        // allow click on dropdown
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
                                                                ...p,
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
                                                                    const sub = [s?.nisn ? `NISN: ${s.nisn}` : "", s?.kelas ? `Kelas: ${s.kelas}` : ""].filter(Boolean).join(" • ")
                                                                    return (
                                                                        <li key={s?.id || s?.username || label}>
                                                                            <button
                                                                                type="button"
                                                                                className="flex flex-col items-start gap-0"
                                                                                onClick={() => {
                                                                                    const username = s?.username || ""
                                                                                    setFormData((p) => ({
                                                                                        ...p,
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
                                            <div className="label"><span className="label-text">Nama</span></div>
                                            <input className="input input-bordered" value={formData.namaLengkap || ""} readOnly />
                                        </label>

                                        <label className="form-control">
                                            <div className="label"><span className="label-text">NISN</span></div>
                                            <input className="input input-bordered" value={formData.nisn || ""} readOnly />
                                        </label>

                                        <label className="form-control">
                                            <div className="label"><span className="label-text">Kelas/Jurusan</span></div>
                                            <input className="input input-bordered" value={formData.kelas || ""} readOnly />
                                        </label>

                                        <label className="form-control">
                                            <div className="label"><span className="label-text">Periode TEFA</span></div>
                                            <input className="input input-bordered" value={formData.periode} onChange={(e) => setFormData((p) => ({ ...p, periode: e.target.value }))} placeholder="mis: 2025/2026" />
                                        </label>

                                        <label className="form-control">
                                            <div className="label"><span className="label-text">Unit TEFA</span></div>
                                            <select
                                                className="select"
                                                name="unit"
                                                value={formData.unit}
                                                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                                            >
                                                <option value="" disabled>Pilih Unit Tefa</option>
                                                <option value="Animasi 2D & 3D">Animasi 2D & 3D</option>
                                                <option value="Software & Web Desain">Software & Web Desain</option>
                                                <option value="Foto & Video Grafis">Foto & Video Grafis</option>
                                                <option value="Desain Grafis & Percetakan">Desain Grafis & Percetakan</option>
                                            </select>
                                        </label>
                                    </div>
                                </div>

                                {/* A.Kompetensi teknis */}
                                <div className="border border-gray-200 rounded-lg p-4">
                                    <h4 className="font-semibold text-gray-900 mb-3">A. Kompetensi Teknis</h4>
                                    <div className="overflow-x-auto">
                                        <table className="table table-sm">
                                            <thead>
                                                <tr>
                                                    <th>No</th>
                                                    <th>Kompetensi Teknis</th>
                                                    <th>Bukti Kegiatan/Proyek</th>
                                                    <th>Tanggal</th>
                                                    <th>Verifikasi (Guru/Instruktur)</th>
                                                    <th>Level (1–5)</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {formData.teknis.map((row, idx) => (
                                                    <tr key={row?.clientId || row?.id || idx}>
                                                        <td>{idx + 1}</td>
                                                        <td><input className="input input-bordered input-sm w-full" value={row.kompetensi} onChange={(e) => updateTeknisRow(idx, { kompetensi: e.target.value })} /></td>
                                                        <td><input className="input input-bordered input-sm w-full" value={row.bukti} onChange={(e) => updateTeknisRow(idx, { bukti: e.target.value })} /></td>
                                                        <td><input type="date" className="input input-bordered input-sm" value={row.tanggal} onChange={(e) => updateTeknisRow(idx, { tanggal: e.target.value })} /></td>
                                                        <td><input className="input input-bordered input-sm w-full" value={row.verifikasi} onChange={(e) => updateTeknisRow(idx, { verifikasi: e.target.value })} /></td>
                                                        <td><input type="number" min={1} max={5} className="input input-bordered input-sm w-24" value={row.level} onChange={(e) => updateTeknisRow(idx, { level: e.target.value })} /></td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                        <div role="alert" className="alert">
                                            <AlertCircle />
                                            <span>Row otomatis bertambah saat mengisi, jika tidak ingin mengisi cuekin aja hehe</span>
                                        </div>
                                    </div>
                                    <div className="mt-3 text-xs text-gray-600">
                                        <div><b>Level Penguasaan:</b> 1 = Mengenal, 2 = Memahami, 3 = Menerapkan, 4 = Mahir, 5 = Ahli/Mandiri.</div>
                                    </div>
                                </div>

                                {/* B.Kompetensi Non Teknis */}
                                <div className="border border-gray-200 rounded-lg p-4">
                                    <h4 className="font-semibold text-gray-900 mb-3">B. Kompetensi Non-Teknis (Soft Skills)</h4>
                                    <div className="overflow-x-auto">
                                        <table className="table table-sm">
                                            <thead>
                                                <tr>
                                                    <th>No</th>
                                                    <th>Aspek</th>
                                                    <th>Bukti Kegiatan</th>
                                                    <th>Verifikasi</th>
                                                    <th>Level (1–5)</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {formData.soft.map((row, idx) => (
                                                    <tr key={row?.clientId || row?.id || `${row.aspek}-${idx}`}>
                                                        <td>{idx + 1}</td>
                                                        <td>
                                                            <input
                                                                className="input input-bordered input-sm w-full"
                                                                value={row.aspek}
                                                                readOnly={DEFAULT_SOFT_ASPEK.map((a) => a.toLowerCase()).includes(String(row.aspek || "").toLowerCase())}
                                                                onChange={(e) => updateSoftRow(idx, { aspek: e.target.value })}
                                                            />
                                                        </td>
                                                        <td><input className="input input-bordered input-sm w-full" value={row.bukti} onChange={(e) => updateSoftRow(idx, { bukti: e.target.value })} /></td>
                                                        <td><input className="input input-bordered input-sm w-full" value={row.verifikasi} onChange={(e) => updateSoftRow(idx, { verifikasi: e.target.value })} /></td>
                                                        <td><input type="number" min={1} max={5} className="input input-bordered input-sm w-24" value={row.level} onChange={(e) => updateSoftRow(idx, { level: e.target.value })} /></td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                        <div role="alert" className="alert">
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" className="stroke-info h-6 w-6 shrink-0">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                                            </svg>
                                            <span>Row otomatis bertambah saat mengisi, jika tidak ingin mengisi cuekin aja hehe</span>
                                        </div>
                                    </div>
                                </div>

                                {/* C.PORTOFOLIO PRODUK/PROYEK */}
                                <div className="border border-gray-200 rounded-lg p-4">
                                    <h4 className="font-semibold text-gray-900 mb-3">C. Portofolio Produk/Proyek</h4>
                                    <div className="overflow-x-auto">
                                        <table className="table table-sm">
                                            <thead>
                                                <tr>
                                                    <th>No</th>
                                                    <th>Nama Proyek/Produk</th>
                                                    <th>Deskripsi</th>
                                                    <th>Hasil (Foto/Link)</th>
                                                    <th>Nilai/Feedback Pelanggan</th>
                                                    <th>Status (Selesai/Proses)</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {formData.portofolio.map((row, idx) => (
                                                    <tr key={row?.clientId || row?.id || idx}>
                                                        <td>{idx + 1}</td>
                                                        <td><input className="input input-bordered input-sm w-full" value={row.nama} onChange={(e) => updatePortofolioRow(idx, { nama: e.target.value })} /></td>
                                                        <td><input className="input input-bordered input-sm w-full" value={row.deskripsi} onChange={(e) => updatePortofolioRow(idx, { deskripsi: e.target.value })} /></td>
                                                        <td><input className="input input-bordered input-sm w-full" value={row.hasil} onChange={(e) => updatePortofolioRow(idx, { hasil: e.target.value })} placeholder="URL / path" /></td>
                                                        <td><input className="input input-bordered input-sm w-full" value={row.nilai} onChange={(e) => updatePortofolioRow(idx, { nilai: e.target.value })} /></td>
                                                        <td>
                                                            <select
                                                                className="select"
                                                                name="unit"
                                                                value={row.status}
                                                                onChange={(e) => updatePortofolioRow(idx, { status: e.target.value })}
                                                                disabled={formMode === "edit" || siswaLoading}
                                                            >
                                                                <option value="" disabled>Status</option>
                                                                <option value="Selesai">Selesai</option>
                                                                <option value="Proses">Proses</option>
                                                            </select>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                        <div role="alert" className="alert">
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" className="stroke-info h-6 w-6 shrink-0">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                                            </svg>
                                            <span>Row otomatis bertambah saat mengisi, jika tidak ingin mengisi cuekin aja hehe</span>
                                        </div>
                                    </div>
                                </div>

                                {/* D.REKAP INDEKS SKILL */}
                                <div className="border border-gray-200 rounded-lg p-4">
                                    <h4 className="font-semibold text-gray-900 mb-3">D. Rekap Indeks Skill</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <div className="text-xs text-gray-600">Rata-rata Kompetensi Teknis</div>
                                            <input
                                                type="number"
                                                step="0.01"
                                                className="input input-bordered input-sm w-full mt-2"
                                                value={rekapDraft.avgTeknis}
                                                onChange={(e) => updateRekapField("avgTeknis", e.target.value)}
                                                placeholder="mis: 3.50"
                                            />
                                        </div>
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <div className="text-xs text-gray-600">Rata-rata Kompetensi Non-Teknis</div>
                                            <input
                                                type="number"
                                                step="0.01"
                                                className="input input-bordered input-sm w-full mt-2"
                                                value={rekapDraft.avgSoft}
                                                onChange={(e) => updateRekapField("avgSoft", e.target.value)}
                                                placeholder="mis: 3.20"
                                            />
                                        </div>
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <div className="text-xs text-gray-600">CSI (Kepuasan Pelanggan)</div>
                                            <input
                                                type="number"
                                                step="0.01"
                                                className="input input-bordered input-sm w-full mt-2"
                                                value={rekapDraft.csi}
                                                onChange={(e) => updateRekapField("csi", e.target.value)}
                                                placeholder="mis: 4.10"
                                            />
                                        </div>
                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                            <div className="text-xs text-gray-600">Status Penguasaan</div>
                                            <select
                                                className="select select-bordered select-sm w-full mt-2"
                                                value={rekapDraft.statusPenguasaan}
                                                onChange={(e) => updateRekapField("statusPenguasaan", e.target.value)}
                                            >
                                                <option value="">Pilih status</option>
                                                {STATUS_PENGUASAAN_OPTIONS.map((opt) => (
                                                    <option key={opt} value={opt}>
                                                        {opt}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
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

                    {/* DETAIL MODAL */}
                    <dialog className={`modal ${detailOpen ? "modal-open" : ""}`}>
                        <div className="modal-box max-w-3xl bg-white">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-bold text-lg text-gray-900">Detail Paspor Skill</h3>
                                    <p className="text-sm text-gray-600">{detailData?.siswa?.namaLengkap || ""}</p>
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
                                <div className="mt-4 space-y-4">
                                    {(() => {
                                        const skillsPkg = Array.isArray(detailData?.skills) ? detailData.skills : []
                                        const teknis = skillsPkg.filter((s) => String(s?.tipe) === "TEKNIS")
                                        const soft = skillsPkg.filter((s) => String(s?.tipe) === "SOFT")
                                        const portofolio = skillsPkg.filter((s) => String(s?.tipe) === "PORTOFOLIO")

                                        return (
                                            <>
                                                {/* A.KOMPETENSI TEKNIS */}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                                        <p className="text-xs text-gray-500">Periode</p>
                                                        <p className="text-sm font-semibold text-gray-900">{detailData?.periode || "-"}</p>
                                                    </div>
                                                    <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                                        <p className="text-xs text-gray-500">Unit</p>
                                                        <p className="text-sm font-semibold text-gray-900">{detailData?.unit || "-"}</p>
                                                    </div>
                                                    <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                                        <p className="text-xs text-gray-500">Teknis</p>
                                                        <p className="text-sm font-semibold text-gray-900">{teknis.length}</p>
                                                    </div>
                                                    <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                                        <p className="text-xs text-gray-500">Soft</p>
                                                        <p className="text-sm font-semibold text-gray-900">{soft.length}</p>
                                                    </div>
                                                </div>

                                                <div className="border border-gray-200 rounded-lg p-3">
                                                    <h4 className="font-semibold text-gray-900 mb-2">A. Kompetensi Teknis</h4>
                                                    <div className="overflow-x-auto">
                                                        <table className="table table-sm">
                                                            <thead>
                                                                <tr>
                                                                    <th>No</th>
                                                                    <th>Kompetensi</th>
                                                                    <th>Bukti</th>
                                                                    <th>Tanggal</th>
                                                                    <th>Verifikasi</th>
                                                                    <th>Level</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {(teknis.length ? teknis : [null]).map((r, idx) => (
                                                                    <tr key={r?.id ?? `t-${idx}`}>
                                                                        <td>{idx + 1}</td>
                                                                        <td>{r?.nama || "-"}</td>
                                                                        <td className="whitespace-pre-wrap">{r?.bukti || "-"}</td>
                                                                        <td>{fmtDate(r?.tanggal)}</td>
                                                                        <td>{r?.verifikasi || "-"}</td>
                                                                        <td>{typeof r?.level === "number" ? r.level : r?.level ?? "-"}</td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>

                                                {/* B.Kompetensi Non-Teknis */}
                                                <div className="border border-gray-200 rounded-lg p-3">
                                                    <h4 className="font-semibold text-gray-900 mb-2">B. Kompetensi Non-Teknis (Soft Skills)</h4>
                                                    <div className="overflow-x-auto">
                                                        <table className="table table-sm">
                                                            <thead>
                                                                <tr>
                                                                    <th>No</th>
                                                                    <th>Aspek</th>
                                                                    <th>Bukti</th>
                                                                    <th>Verifikasi</th>
                                                                    <th>Level</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {(soft.length ? soft : [null]).map((r, idx) => (
                                                                    <tr key={r?.id ?? `s-${idx}`}>
                                                                        <td>{idx + 1}</td>
                                                                        <td>{r?.nama || "-"}</td>
                                                                        <td className="whitespace-pre-wrap">{r?.bukti || "-"}</td>
                                                                        <td>{r?.verifikasi || "-"}</td>
                                                                        <td>{typeof r?.level === "number" ? r.level : r?.level ?? "-"}</td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>

                                                {/* C.PORTOFOLIO */}
                                                <div className="border border-gray-200 rounded-lg p-3">
                                                    <h4 className="font-semibold text-gray-900 mb-2">C. Portofolio Produk/Proyek</h4>
                                                    <div className="overflow-x-auto">
                                                        <table className="table table-sm">
                                                            <thead>
                                                                <tr>
                                                                    <th>No</th>
                                                                    <th>Nama</th>
                                                                    <th>Deskripsi</th>
                                                                    <th>Hasil</th>
                                                                    <th>Nilai</th>
                                                                    <th>Status</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {(portofolio.length ? portofolio : [null]).map((r, idx) => (
                                                                    <tr key={r?.id ?? `p-${idx}`}>
                                                                        <td>{idx + 1}</td>
                                                                        <td>{r?.nama || "-"}</td>
                                                                        <td className="whitespace-pre-wrap">{r?.deksripsi || r?.deskripsi || "-"}</td>
                                                                        <td className="whitespace-pre-wrap">{r?.hasil || r?.bukti || "-"}</td>
                                                                        <td className="whitespace-pre-wrap">{r?.nilai || "-"}</td>
                                                                        <td className="whitespace-pre-wrap">{r?.status || "-"}</td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>

                                                {/* D. REKAP INDEKS SKILL (manual) */}
                                                <div>
                                                    <h4 className="font-semibold text-gray-900">Rekap Indeks Skill (Manual)</h4>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 mt-2">
                                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                                            <p className="text-xs text-gray-500">Rata-rata Kompetensi Teknis</p>
                                                            <p className="text-sm font-semibold text-gray-900">{detailData?.rekapManual?.avgTeknis || "-"}</p>
                                                        </div>
                                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                                            <p className="text-xs text-gray-500">Rata-rata Kompetensi Non-Teknis</p>
                                                            <p className="text-sm font-semibold text-gray-900">{detailData?.rekapManual?.avgSoft || "-"}</p>
                                                        </div>
                                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                                            <p className="text-xs text-gray-500">CSI (Kepuasan Pelanggan)</p>
                                                            <p className="text-sm font-semibold text-gray-900">{detailData?.rekapManual?.csi || "-"}</p>
                                                        </div>
                                                        <div className="p-3 rounded-lg border border-gray-200 bg-gray-50">
                                                            <p className="text-xs text-gray-500">Status Penguasaan</p>
                                                            <p className="text-sm font-semibold text-gray-900">{detailData?.rekapManual?.statusPenguasaan || "-"}</p>
                                                        </div>
                                                    </div>
                                                    <p className="text-xs text-gray-500 mt-2">Rekap ini diambil dari input manual terakhir (tersimpan di browser).</p>
                                                </div>
                                            </>
                                        )
                                    })()}
                                </div>
                            ) : (
                                <div className="py-8 text-center text-gray-500">Tidak ada data</div>
                            )}

                            <div className="modal-action">
                                {detailData ? (
                                    <button type="button" className="btn btn-success" onClick={() => printPackagePdf(detailData)} disabled={detailLoading}>
                                        <Download className="w-4 h-4" />
                                        Cetak PDF
                                    </button>
                                ) : null}
                                <button className="btn btn-secondary" onClick={() => setDetailOpen(false)}>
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

            {/* SIDEBAR */}
            <AdminSidebar isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
        </div>
    )
}
