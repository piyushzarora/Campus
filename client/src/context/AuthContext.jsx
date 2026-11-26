import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, clearAccessToken, refreshAccessToken, setAccessToken } from "../services/api.js";
import { addFavourite, fetchFavouriteIds, removeFavourite } from "../services/favouriteService.js";
import { rememberPostAuthPath } from "../utils/authRedirect.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [favouriteIds, setFavouriteIds] = useState([]);
  const [loading, setLoading] = useState(true);

  const acceptSession = useCallback((data) => {
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await refreshAccessToken();
      return acceptSession(data);
    } catch {
      clearAccessToken();
      setUser(null);
      return null;
    }
  }, [acceptSession]);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setFavouriteIds([]);
      return undefined;
    }
    fetchFavouriteIds()
      .then((ids) => { if (active) setFavouriteIds(ids); })
      .catch(() => { if (active) setFavouriteIds([]); });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    refreshAccessToken()
      .then((data) => {
        if (active) acceptSession(data);
      })
      .catch(() => {
        if (active) {
          clearAccessToken();
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const handleExpired = () => {
      setUser(null);
      clearAccessToken();
    };
    window.addEventListener("campus:auth-expired", handleExpired);
    return () => {
      active = false;
      window.removeEventListener("campus:auth-expired", handleExpired);
    };
  }, [acceptSession]);

  const loginWithGoogle = useCallback((returnTo = "/") => {
    rememberPostAuthPath(returnTo);
    window.location.assign(`${api.defaults.baseURL}/auth/google`);
  }, []);

  const completeProfile = useCallback(async (profile) => {
    const { data } = await api.post("/auth/complete-profile", profile);
    acceptSession(data);
    return data.user;
  }, [acceptSession]);

  const toggleFavourite = useCallback(async (productId) => {
    if (!user) throw new Error("Sign in to save items.");
    const alreadyFavourited = favouriteIds.includes(productId);
    if (alreadyFavourited) {
      await removeFavourite(productId);
      setFavouriteIds((current) => current.filter((id) => id !== productId));
      return false;
    }
    await addFavourite(productId);
    setFavouriteIds((current) => current.includes(productId) ? current : [...current, productId]);
    return true;
  }, [user, favouriteIds]);

  const updateProfile = useCallback(async (profile) => {
    const config = profile instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : undefined;
    const { data } = await api.put("/users/me", profile, config);
    setUser(data.user);
    return data.user;
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await api.get("/users/me");
    setUser(data.user);
    return data.user;
  }, []);

  const deactivateAccount = useCallback(async () => {
    await api.patch("/users/me/deactivate");
    clearAccessToken();
    setUser(null);
    setFavouriteIds([]);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      clearAccessToken();
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const updateProfileFromServer = () => { refreshProfile().catch(() => {}); };
    window.addEventListener("campus:profile-refresh", updateProfileFromServer);
    return () => window.removeEventListener("campus:profile-refresh", updateProfileFromServer);
  }, [refreshProfile]);

  const value = useMemo(() => ({
    user,
    loading,
    isAuthenticated: Boolean(user),
    favouriteIds,
    loginWithGoogle,
    completeProfile,
    updateProfile,
    refreshProfile,
    deactivateAccount,
    toggleFavourite,
    refreshAuth,
    logout,
  }), [user, loading, favouriteIds, loginWithGoogle, completeProfile, updateProfile, refreshProfile, deactivateAccount, toggleFavourite, refreshAuth, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside an AuthProvider.");
  return context;
}
