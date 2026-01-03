const frontPageVideo = new URL('../assets/video/Frontpage_vid.webm', import.meta.url).href

export const heroSlides = [
    {
        id: 1,
        type: "video",
        src: frontPageVideo,
        title: "TEFA DKV Skensa",
        subtitle: "Teaching Factory SMKN 1 Rangkasbitung",
        desc: "Menghasilkan lulusan DKV yang kreatif, adaptif, dan siap kerja lewat sistem Teaching Factory.",
        duration: 60000,
    },
    {
        id: 2,
        type: "image",
        src: new URL('../assets/img/_MG_0127.webp', import.meta.url).href,
        title: "Project Based Learning",
        subtitle: "Dengan pendekatan industri",
        desc: "Siswa mengasah kreativitas dan problem solving lewat proyek terukur, kerja tim, dan presentasi karya.",
        duration: 7000,
    },
    {
        id: 3,
        type: "image",
        src: new URL('../assets/img/bang-mantap.webp', import.meta.url).href,
        title: "Pembelajaran Praktis",
        subtitle: "Pembelajaran yang terjun langsung ke praktik dan dunia usaha",
        desc: "Siswa fokus pada praktik dan proyek dunia usaha, didukung teori yang relevan.",
        duration: 7000,
    },
];
