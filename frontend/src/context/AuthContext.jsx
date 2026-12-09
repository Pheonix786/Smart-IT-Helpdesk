
import {
  createContext,
  useContext,
  useEffect,
  useState
} from "react";

import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const completeForcedPasswordChange = async () => {
    const response = await api.get("/users/me");
    const enrichedProfile = await enrichProfileWithAdminAccess(response.data);
    setUser(enrichedProfile);
    return enrichedProfile;
  };

  const enrichProfileWithAdminAccess = async (profile) => {
    const roleName = typeof profile?.role === "string"
      ? profile.role.toLowerCase()
      : (profile?.role?.name || profile?.role_name || "").toLowerCase();
    if (roleName !== "admin" && !profile?.is_main_super_admin && !profile?.is_delegated_super_admin) {
      return profile;
    }

    try {
      const accessResponse = await api.get("/admin/my-access");
      return { ...profile, ...accessResponse.data };
    } catch {
      // Fail closed for delegated administrators if access details cannot be loaded.
      if (profile?.is_delegated_super_admin) {
        return { ...profile, admin_permissions: [] };
      }
      return profile;
    }
  };

  // Restore login session when the page refreshes
  useEffect(() => {
    const restoreSession = async () => {
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.get("/users/me");
        const enrichedProfile = await enrichProfileWithAdminAccess(response.data);
        setUser(enrichedProfile);
      } catch (error) {
        sessionStorage.removeItem("access_token");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  // Login
  const login = async (credentials) => {
    const response = await api.post("/auth/login", credentials);

    const token = response.data.access_token;

    sessionStorage.setItem("access_token", token);

    try {
      const profile = await api.get("/users/me");
      const enrichedProfile = await enrichProfileWithAdminAccess(profile.data);
      setUser(enrichedProfile);
      return enrichedProfile;
    } catch (error) {
      sessionStorage.removeItem("access_token");
      setUser(null);
      throw error;
    }
  };

  // Logout
  const logout = () => {
    sessionStorage.removeItem("access_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, completeForcedPasswordChange }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
