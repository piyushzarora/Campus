import axios from "axios";

const apiBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export const api = axios.create({
  baseURL: apiBaseUrl.replace(/\/$/, ""),
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
  timeout: 15_000,
});

let accessToken = null;
let refreshInFlight = null;

export function setAccessToken(token) {
  accessToken = token || null;
}

export function clearAccessToken() {
  accessToken = null;
}

export function getAccessToken() {
  return accessToken;
}

async function refreshAccessToken() {
  if (!refreshInFlight) {
    refreshInFlight = axios
      .post(`${api.defaults.baseURL}/auth/refresh`, {}, { withCredentials: true, timeout: 15_000 })
      .then(({ data }) => {
        setAccessToken(data.accessToken);
        return data;
      })
      .catch((error) => {
        clearAccessToken();
        window.dispatchEvent(new CustomEvent("campus:auth-expired"));
        throw error;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const url = request?.url || "";
    const isSessionEndpoint = ["/auth/refresh", "/auth/logout", "/auth/complete-profile", "/auth/google"]
      .some((endpoint) => url.includes(endpoint));
    if (error.response?.status !== 401 || !request || request._campusRetried || isSessionEndpoint) {
      return Promise.reject(error);
    }

    request._campusRetried = true;
    try {
      await refreshAccessToken();
      request.headers.Authorization = `Bearer ${accessToken}`;
      return api(request);
    } catch {
      return Promise.reject(error);
    }
  },
);

export { refreshAccessToken };
