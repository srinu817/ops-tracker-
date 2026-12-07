
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "https://ops-tracker-kuxz.onrender.com/api/auth/signup"
).replace(/\/$/, "");

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem("access_token");

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const responseText = await response.text();

  let data = null;

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { detail: responseText };
    }
  }

  if (!response.ok) {
    throw new Error(
      data?.detail || `API request failed (${response.status})`
    );
  }

  return data;
}
