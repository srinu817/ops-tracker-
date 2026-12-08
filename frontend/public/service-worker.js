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
    : "/dashboard?view=notifications";
  const requestedUrl =
    typeof payload.url === "string" && payload.url.startsWith("/")
      ? payload.url
      : destination;

  const title =
    typeof payload.title === "string" && payload.title.trim()
      ? payload.title
      : "OpsTrack notification";
  const body = typeof payload.body === "string" ? payload.body : "";
  const tag =
    typeof payload.tag === "string" ? payload.tag : undefined;

  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const focusedClient = clients.find(
        (client) =>
          new URL(client.url).origin === self.location.origin &&
          client.visibilityState === "visible" &&
          client.focused,
      );

      if (focusedClient) {
        focusedClient.postMessage({
          type: "opstrack-push",
          title,
          body,
          url: requestedUrl,
          recordId,
        });
        return;
      }

      await self.registration.showNotification(title, {
        body,
        icon: "/favicon.svg",
        tag,
        data: { url: requestedUrl, recordId },
      });
    })(),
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
        : "/dashboard?view=notifications";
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
