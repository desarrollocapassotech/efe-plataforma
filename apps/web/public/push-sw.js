/*
 * Recordatorios push (ARCHITECTURE §8). Lo importa el service worker que genera Workbox
 * (vite.config.ts → workbox.importScripts). La API manda por FCM mensajes solo de datos
 * { titulo, cuerpo, url, etiqueta } y acá se arma la notificación.
 */
/* global self */
self.addEventListener('push', (evento) => {
  let datos;
  try {
    datos = (evento.data && evento.data.json().data) || {};
  } catch {
    return;
  }
  if (!datos.titulo) return;
  // Solo rutas de la app: la notificación nunca abre otro sitio.
  const url = typeof datos.url === 'string' && datos.url.startsWith('/') ? datos.url : '/';
  evento.waitUntil(
    self.registration.showNotification(datos.titulo, {
      body: datos.cuerpo || '',
      tag: datos.etiqueta || undefined,
      icon: '/icons/icon-192.png',
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const destino = new URL(evento.notification.data?.url || '/', self.location.origin).href;
  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
      const abierta = ventanas.find((v) => v.url.startsWith(self.location.origin));
      if (abierta) {
        return abierta
          .focus()
          .then((v) => v.navigate(destino))
          .catch(() => self.clients.openWindow(destino));
      }
      return self.clients.openWindow(destino);
    }),
  );
});
