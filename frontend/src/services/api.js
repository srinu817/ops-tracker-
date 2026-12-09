
import { expireSession } from "./session";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

function getErrorMessage(detail, status) {
  if (typeof detail === "string" && detail) {
    return detail;
  }

  if (Array.isArray(detail)) {
    const messages = detail.map((error) => {
      const location = Array.isArray(error.loc)
        ? error.loc.filter((part) => part !== "body").join(".")
        : "";
      return location ? `${location}: ${error.msg}` : error.msg;
    }).filter(Boolean);

    if (messages.length) {
      return messages.join("; ");
    }
  }

  if (detail && typeof detail === "object" && detail.message) {
    return detail.message;
  }

  return `API request failed (${status})`;
}

export function handleUnauthorizedResponse(response) {
  if (response.status === 401) {
    expireSession();
  }
}

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem("access_token");

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
    handleUnauthorizedResponse(response);
    throw new Error(getErrorMessage(data?.detail, response.status));
  }

  return data;
}
