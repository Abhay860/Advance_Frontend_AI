import axios from "axios";

// FIXED: http:// missing ho to bhi sahi URL banega
function getBackendUrl() {
  let url = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

  // Agar http:// ya https:// nahi hai, to laga do
  // Nahi to "localhost:8000" galat URL ban jata hai aur request pending rehti hai
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = `http://${url}`;
  }

  // Aakhri / hatao aur /api hatao
  return url.replace(/\/+$/, "").replace(/\/api$/, "");
}

const backendUrl = getBackendUrl();

const client = axios.create({
  baseURL: `${backendUrl}/api`,
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: "XSRF-TOKEN",
  xsrfHeaderName: "X-XSRF-TOKEN",
  // FIXED: Ye sabse zaroori line thi jo missing thi
  // 10 second me backend se jawab nahi aaya to request khud band ho jayegi
  // Taaki "Checking your session..." par hamesha na atke
  timeout: 30000,
  headers: {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
});

// Agar 401 aaye to user ko login par bhej dena
client.interceptors.response.use(
  (response) => response,
  (error) => {
    // FIXED: Timeout / Network error ko console me saaf dikhao
    if (error.code === "ECONNABORTED") {
      console.error("Backend se 10 sec me jawab nahi aaya - kya php artisan serve chal raha hai?");
    }
    if (error.message === "Network Error") {
      console.error("Backend se connect nahi ho paya - http://localhost:8000 kholo aur check karo");
    }
    if (error.response?.status === 401 && !window.location.pathname.includes("/login")) {
      // Yahan aap chahein to redirect kar sakte hain
      // window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default client;