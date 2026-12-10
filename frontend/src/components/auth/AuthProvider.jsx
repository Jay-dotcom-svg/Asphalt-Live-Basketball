import { createContext, useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:8000";
const API = `${BACKEND_URL}/api`;
const STORAGE_KEY = "aa_auth_session";

const AuthContext = createContext(null);

function readStoredSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readStoredSession());
  const [isLoaded, setIsLoaded] = useState(() => !readStoredSession()?.token);

  const persist = useCallback((next) => {
    setSession(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted browser contexts.
    }
  }, []);

  useEffect(() => {
    if (!session?.token) {
      setIsLoaded(true);
      return;
    }
    let cancelled = false;
    axios
      .get(`${API}/me`, { headers: { Authorization: `Bearer ${session.token}` } })
      .then((res) => {
        if (!cancelled) persist({ token: session.token, user: res.data });
      })
      .catch((err) => {
        if (!cancelled && err?.response?.status === 401) persist(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [session?.token, persist]);

  const signIn = useCallback(
    async (email, password) => {
      const { data } = await axios.post(`${API}/auth/login`, { email, password });
      persist({ token: data.access_token, user: data.user });
      return data.user;
    },
    [persist],
  );

  const signUp = useCallback(
    async ({ name, email, password }) => {
      const { data } = await axios.post(`${API}/auth/register`, { name, email, password });
      persist({ token: data.access_token, user: data.user });
      return data.user;
    },
    [persist],
  );

  const signOut = useCallback(() => {
    persist(null);
  }, [persist]);

  const getToken = useCallback(async () => session?.token || null, [session?.token]);

  const value = {
    isLoaded,
    isSignedIn: !!session?.token,
    userId: session?.user?.user_id || null,
    user: session?.user || null,
    token: session?.token || null,
    getToken,
    signIn,
    signUp,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
