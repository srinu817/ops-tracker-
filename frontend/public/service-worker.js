self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { body: event.data.text() };
  }

  const title = payload.title || "OpsTrack notification";
  const options = {
    body: payload.body || "",
    icon: "/favicon.svg",
    tag: payload.tag || undefined,
    data: { url: payload.url || "/dashboard" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const destination = new URL(
    event.notification.data?.url || "/dashboard",
    self.location.origin
  );
  if (destination.origin !== self.location.origin) {
    destination.href = new URL("/dashboard", self.location.origin).href;
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(
      (windowClients) => {
        const existingClient = windowClients.find(
          (client) => new URL(client.url).origin === self.location.origin
        );
        if (existingClient) {
          return existingClient.navigate(destination.href).then(() =>
            existingClient.focus()
          );
        }
        return self.clients.openWindow(destination.href);
      }
    )
  );
});
