import axios from "axios";

/* ==========================================
   AXIOS INSTANCE
========================================== */

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: false,
  timeout: 120000,
  headers: {
    "Content-Type": "application/json"
  }
});

/* ==========================================
   REQUEST INTERCEPTOR
   → Automatically attach JWT token
========================================== */

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

/* ==========================================
   RESPONSE INTERCEPTOR
   → Handle global errors
========================================== */

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {

      // 🔴 Token expired or invalid
      if (error.response.status === 401) {
        console.warn("Session expired. Logging out...");

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        window.location.href = "/";
      }

      // 🔴 Server error
      if (error.response.status >= 500) {
        console.error("Server error:", error.response.data);
      }

      return Promise.reject(error.response.data);
    }

    // 🔴 Network error
    console.error("Network error:", error.message);
    return Promise.reject({ message: "Network error" });
  }
);

/* ==========================================
   AUTH APIs
========================================== */

export const loginToSAP = async (payload) => {
  const response = await api.post("/api/sap/login", payload);

  if (response.data.token) {
    localStorage.setItem("token", response.data.token);
    localStorage.setItem("user", JSON.stringify(response.data.user));
  }

  return response.data;
};

export const getUserInfo = async () => {
  const response = await api.get("/api/sap/user-info");
  return response.data;
};

/* ==========================================
   CHAT API
========================================== */

export const sendChatMessage = async (message, history = []) => {
  try {
    const response = await api.post("/api/chat", {
      message,
      // Send last 10 turns of history so OpenAI has full conversation context
      history: history.slice(-10).map(m => ({ role: m.role, content: m.content }))
    });
    return response.data;
  } catch (err) {
    console.error("AI Bridge Error:", err.response?.data || err.message);
    throw err.response?.data || err;
  }
};

/* ==========================================
   HEALTH CHECK (Optional)
========================================== */

export const checkHealth = async () => {
  const response = await api.get("/api/health");
  return response.data;
};

export default api;