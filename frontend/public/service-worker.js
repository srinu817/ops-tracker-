self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json() || {};
    } catch {
      payload = { body: event.data.text() };
    }
  }
  if (typeof payload !== "object" || payload === null) {
    payload = { body: String(payload) };
  }

  const recordId = /^\d+$/.test(String(payload.recordId || ""))
    ? String(payload.recordId)
    : "";
  const destination = recordId
    ? `/dashboard?recordId=${encodeURIComponent(recordId)}`
    : "/dashboard";
  const requestedUrl =
    typeof payload.url === "string" && payload.url.startsWith("/")
      ? payload.url
      : destination;

  event.waitUntil(
    self.registration.showNotification(
      typeof payload.title === "string" && payload.title.trim()
        ? payload.title
        : "OpsTrack notification",
      {
        body: typeof payload.body === "string" ? payload.body : "",
        icon: "/favicon.svg",
        tag: typeof payload.tag === "string" ? payload.tag : undefined,
        data: { url: requestedUrl, recordId },
      },
    ),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const data = event.notification.data || {};
      const recordId = /^\d+$/.test(String(data.recordId || ""))
        ? String(data.recordId)
        : "";
      const fallbackUrl = recordId
        ? `/dashboard?recordId=${encodeURIComponent(recordId)}`
        : "/dashboard";
      const candidate =
        typeof data.url === "string" && data.url.startsWith("/")
          ? data.url
          : fallbackUrl;
      const destination = new URL(candidate, self.location.origin);
      if (destination.origin !== self.location.origin) {
        destination.href = new URL(fallbackUrl, self.location.origin).href;
      }

      const clients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const existingClient = clients.find(
        (client) => new URL(client.url).origin === self.location.origin,
      );
      if (existingClient) {
        if (existingClient.navigate) {
          await existingClient.navigate(destination.href);
        }
        await existingClient.focus();
        return;
      }
      await self.clients.openWindow(destination.href);
    })(),
  );
});
