// Push only. Never intercept or cache signed-in pages, cards or API responses.
const board = new URL("/loyalty/requests", self.location.origin).href;

self.addEventListener("push", event => {
  const data = event.data?.json();
  const spanish = data?.language === "es";
  event.waitUntil(self.registration.showNotification(
    spanish ? "Nueva solicitud de sello" : "New stamp request",
    {
      body: spanish ? "Toca para revisar la visita en ZIPP." : "Tap to review the visit in ZIPP.",
      icon: "/images/staff-192.png",
      tag: "stamp-" + data?.requestId,
    },
  ));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find(client => client.url === board);
    if (existing) return existing.focus();
    return self.clients.openWindow(board);
  })());
});
