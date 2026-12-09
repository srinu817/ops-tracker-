const SESSION_KEYS = [
  "access_token",
  "opstrack_token",
  "opstrack_user",
  "user",
];

let expiryTimer = null;
let expiryTimerToken = null;

function getTokenExpiry(token) {
  try {
    const encodedPayload = token.split(".")[1];
    if (!encodedPayload) return null;
    const base64Payload = encodedPayload
      .replace(/-/g, "+")
      .replace(/_/g, "/");
    const normalizedPayload = base64Payload.padEnd(
      Math.ceil(base64Payload.length / 4) * 4,
      "=",
    );
    const payload = JSON.parse(window.atob(normalizedPayload));
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  window.clearTimeout(expiryTimer);
  expiryTimer = null;
  expiryTimerToken = null;
  SESSION_KEYS.forEach((key) => localStorage.removeItem(key));
}

function scheduleSessionExpiry(token, expiresAt) {
  if (expiryTimerToken === token && expiryTimer !== null) return;

  window.clearTimeout(expiryTimer);
  expiryTimerToken = token;
  expiryTimer = window.setTimeout(() => {
    if (localStorage.getItem("access_token") !== token) return;

    clearSession();
    if (window.location.pathname !== "/login") {
      window.location.replace("/login");
    }
  }, Math.max(0, expiresAt - Date.now()));
}

export function hasValidSession() {
  const token = localStorage.getItem("access_token");
  if (!token) return false;

  const expiresAt = getTokenExpiry(token);
  if (!expiresAt || expiresAt <= Date.now()) {
    clearSession();
    return false;
  }

  scheduleSessionExpiry(token, expiresAt);
  return true;
}

export function startSessionExpiry(token) {
  const expiresAt = getTokenExpiry(token);
  if (!expiresAt || expiresAt <= Date.now()) {
    clearSession();
    return;
  }

  scheduleSessionExpiry(token, expiresAt);
}

export function expireSession() {
  clearSession();
  if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
}
