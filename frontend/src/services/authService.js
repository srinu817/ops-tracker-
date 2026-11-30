
const API_BASE_URL = "http://127.0.0.1:8000";

export async function signupUser(userData) {
  const response = await fetch(`${API_BASE_URL}/api/auth/signup`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(userData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Signup failed");
  }

  return data;
}

export async function loginUser(userData) {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(userData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Login failed");
  }

  if (!data.access_token) {
    throw new Error("Login response does not contain an access token.");
  }

  // Store token using the key expected by api.js
  localStorage.setItem("access_token", data.access_token);

  // Keep the existing key for compatibility
  localStorage.setItem("opstrack_token", data.access_token);

  // Store logged-in user information
  localStorage.setItem("opstrack_user", JSON.stringify(data.user));
  localStorage.setItem("user", JSON.stringify(data.user));

  return data;
}

export function logoutUser() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("opstrack_token");
  localStorage.removeItem("opstrack_user");
  localStorage.removeItem("user");
}
