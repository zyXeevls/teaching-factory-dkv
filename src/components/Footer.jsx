import LogoTefaLight from "@/assets/img/logo-dkv-light.png";

export default function Footer() {
    return (
        <footer className="footer sm:footer-horizontal bg-base-200 text-base-content p-10">
            <aside>
                <img src={LogoTefaLight} alt="Tefa Logo" className="w-50" />
                <p>
                    Teaching Factory Desain Komunikasi Visual
                    <br />
                    SMKN 1 Rangkasbitung
                </p>
                <span className="badge badge-sm badge-outline">Create by<a href="https://jaelanim.tech">Zyxevls</a></span>
            </aside>
            <nav>
                <h6 className="footer-title">Link cepat</h6>
                <a href="/" className="link link-hover">Home</a>
                <a href="/produk" className="link link-hover">Produk</a>
                <a href="/about" className="link link-hover">Tentang Kami</a>
                <a href="/blog" className="link link-hover">Berita Terkini</a>
            </nav>
            <nav>
                <h6 className="footer-title">Sosial Media</h6>
                <a href="https://www.instagram.com/tefadkvskensa/" target="__blank" className="link link-hover">Instagram</a>
                <a href="https://www.tiktok.com/@tefa.dkv.skensa" target="__blank" className="link link-hover">Tiktok</a>
                <a href="https://www.youtube.com/@tefamultimediasmknegeri1ra171" target="__blank" className="link link-hover">Youtube</a>
            </nav>
        </footer>
    )
}
