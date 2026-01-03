import { LogOut, Menu} from "lucide-react"
import PropTypes from "prop-types"

export default function AdminTopbar({
    user,
    title,
    subtitle,
    drawerToggleId = "my-drawer-2",
    onLogout,
    children,
}) {
    return (
        <div
            className="navbar bg-white shadow-md sticky top-0 z-40 border-b border-gray-200"
        >
            <div className="flex-1">
                <label htmlFor={drawerToggleId} className="btn btn-ghost drawer-button lg:hidden">
                    <Menu className="w-6 h-6 text-gray-700" />
                </label>
                <div className="px-4">
                    <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
                    {subtitle ? <p className="text-sm text-gray-600">{subtitle}</p> : null}
                </div>
            </div>

            <div className="flex-none gap-4 mr-4">
                <div className="dropdown dropdown-end">
                    <button className="btn btn-ghost btn-circle avatar" type="button">
                        <div className="w-10 rounded-full bg-linear-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold shadow-lg">
                            {user?.namaLengkap?.charAt(0)?.toUpperCase()}
                        </div>
                    </button>
                    <ul className="dropdown-content menu p-2 shadow bg-white rounded-box w-52 border border-gray-200">
                        <li className="menu-title">
                            <span className="text-gray-900">{user?.namaLengkap}</span>
                        </li>
                        {children}
                        <li>
                            <a href="/" className="text-gray-700" > Halaman Utama</a>
                        </li>
                        <li>
                            <button
                                type="button"
                                onClick={onLogout}
                                className="text-red-600 hover:bg-red-50 flex items-center gap-2"
                            >
                                <LogOut className="w-4 h-4" />
                                Logout
                            </button>
                        </li>
                    </ul>
                </div>
            </div>
        </div>
    )
}

AdminTopbar.propTypes = {
    user: PropTypes.shape({
        namaLengkap: PropTypes.string,
    }),
    title: PropTypes.string.isRequired,
    subtitle: PropTypes.string,
    drawerToggleId: PropTypes.string,
    onLogout: PropTypes.func,
    children: PropTypes.node,
}
