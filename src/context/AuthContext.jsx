import { useEffect, createContext, useContext, useState } from "react";
import { authService } from "@/services/authService";
import PropTypes from "prop-types";

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    //cek apakah user sudah login
    useEffect(() => {
        const token = authService.getToken()
        if (token) {
            checkAuthStatus()
        } else {
            setLoading(false)
        }
    }, []);

    const checkAuthStatus = async () => {
        try {
            const userData = await authService.getMe();
            setUser(userData);
            setIsAuthenticated(true);
        } catch (error) {
            console.error("Gagal mengambil data user:", error);
            authService.logout();
            setUser(null);
            setIsAuthenticated(false);
        } finally {
            setLoading(false);
        }
    };

    const login = async (username, password, captchaToken) => {
        const data = await authService.login(username, password, captchaToken);
        setUser(data.user);
        setIsAuthenticated(true);
        return data;
    };

    const register = (userData) => authService.register(userData);

    const logout = () => {
        authService.logout();
        setUser(null);
        setIsAuthenticated(false);
    }

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                isAuthenticated,
                login,
                register,
                logout,
                checkAuthStatus
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth diperlukan di dalam AuthProvider");
    }
    return context;
}

AuthProvider.propTypes = {
    children: PropTypes.node.isRequired,
}