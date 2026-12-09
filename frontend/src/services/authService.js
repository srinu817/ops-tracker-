
import { API_BASE_URL } from "./api";

async function handleAuthRequest(endpoint, userData, errorMessage) {
  const response = await fetch(`${API_BASE_URL}/api/auth/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(userData),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.detail || errorMessage);
  }

  return data;
}

export async function loginUser(userData) {
  const data = await handleAuthRequest(
    "login",
    userData,
    "Login failed"
  );

  if (!data.access_token) {
    throw new Error("Login response does not contain an access token.");
  }

  localStorage.setItem("access_token", data.access_token);
  localStorage.setItem("opstrack_token", data.access_token);

  localStorage.setItem("opstrack_user", JSON.stringify(data.user));
  localStorage.setItem("user", JSON.stringify(data.user));

  return data;
}

export function requestPasswordReset(email) {
  return handleAuthRequest(
    "forgot-password",
    { email },
    "Could not send password reset instructions"
  );
}

export function updatePasswordWithResetToken(token, password) {
  return handleAuthRequest(
    "reset-password",
    { token, password },
    "Could not update your password"
  );
}

export function logoutUser() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("opstrack_token");
  localStorage.removeItem("opstrack_user");
  localStorage.removeItem("user");
}
