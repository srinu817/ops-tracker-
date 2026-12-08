import { apiRequest } from "./api";

export function supportsBrowserPush() {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function decodeVapidKey(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = `${value}${padding}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

function keysMatch(left, right) {
  if (!left || left.byteLength !== right.byteLength) return false;
  const current = new Uint8Array(left);
  return right.every((byte, index) => byte === current[index]);
}

export async function subscribeBrowserPush() {
  if (!supportsBrowserPush()) {
    throw new Error("Browser push requires a supported browser and HTTPS.");
  }

  let permission = window.Notification.permission;
  if (permission === "default") {
    permission = await window.Notification.requestPermission();
  }
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Browser notifications are blocked. Allow them in your browser settings to enable push."
        : "Allow browser notifications to enable desktop push.",
    );
  }

  const { public_key: publicKey } = await apiRequest(
    "/notifications/push/public-key",
  );
  const applicationServerKey = decodeVapidKey(publicKey);
  await navigator.serviceWorker.register("/service-worker.js", { scope: "/" });
  const registration = await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (
    subscription &&
    !keysMatch(
      subscription.options.applicationServerKey,
      applicationServerKey,
    )
  ) {
    await subscription.unsubscribe();
    subscription = null;
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }

  await apiRequest("/notifications/push/subscriptions", {
    method: "POST",
    body: JSON.stringify(subscription.toJSON()),
  });
  return subscription;
}
