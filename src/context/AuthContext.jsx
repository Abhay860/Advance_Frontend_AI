import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import axios from "axios";
import client from "../services/api/client";
function getBackendUrl() {
  let url = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api";
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = `http://${url}`;
  }
  return url.replace(/\/+$/, "").replace(/\/api$/, "");
}

const BACKEND_URL = getBackendUrl();
const AuthContext = createContext(null);

let csrfPromise = null;

async function getCsrfCookie() {
  if (csrfPromise) return csrfPromise;

  csrfPromise = axios.get(`${BACKEND_URL}/sanctum/csrf-cookie`, {
    withCredentials: true,
    headers: {
      Accept: "application/json",
    },
  }).catch((err) => {
    console.log("CSRF Cookie Error:", err.response?.status, err.response?.data || err.message);
    throw err;
  }).finally(() => {
    setTimeout(() => { csrfPromise = null; }, 1000);
  });

  return csrfPromise;
}

export const authApi = {
  async register(payload) {
    await getCsrfCookie();
    return client.post("/register", payload);
  },

  async login(payload) {
    await getCsrfCookie();
    return client.post("/login", payload);
  },

  async me(config = {}) {
    return client.get("/user", config);
  },

  // FIXED: Logout me getCsrfCookie mat bulayo
  async logout() {
    return client.post("/logout");
  },
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const fetchingRef = useRef(false);
  const abortRef = useRef(null);

  const fetchUser = useCallback(async () => {
    if (fetchingRef.current) return null;
    fetchingRef.current = true;

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await authApi.me({ signal: controller.signal });
      const userData = response.data.user ?? response.data.data ?? response.data;
      if (userData && userData.id) {
        setUser(userData);
        return userData;
      }
      setUser(null);
      return null;
    } catch (error) {
      if (error.name === "CanceledError" || error.name === "AbortError" || error.code === "ERR_CANCELED") {
        console.log("Session check timeout - backend se 10 sec me jawab nahi aaya");
      } else {
        console.log("Session check:", error.response?.status || error.message);
      }
      setUser(null);
      return null;
    } finally {
      clearTimeout(timeoutId);
      fetchingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchUser]);

  const register = async (payload) => {
    const response = await authApi.register(payload);
    const userData = response.data.user ?? response.data.data ?? null;
    if (userData && userData.id) setUser(userData);
    return response.data;
  };

  const login = async (payload) => {
    const response = await authApi.login(payload);
    const userData = response.data.user ?? response.data.data ?? null;
    if (userData && userData.id) setUser(userData);
    return response.data;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (error) {
      // logout me error aaye to bhi user ko bahar nikal do
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, fetchUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
};

export default authApi;