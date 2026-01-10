const envNum = (v) => {
    if (v === undefined || v === null || String(v).trim() === "") return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
}

export const ABSEN_CONFIG = {
    SCHOOL_LAT: envNum(import.meta.env.VITE_SCHOOL_LAT),
    SCHOOL_LON: envNum(import.meta.env.VITE_SCHOOL_LON),
    RADIUS_M: envNum(import.meta.env.VITE_ABSEN_RADIUS_M) ?? 20,
}

export default ABSEN_CONFIG
