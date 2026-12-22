/* eslint-disable no-undef */
/**
 * ID Alerts Push Notification Service Worker.
 * Handles Web Push payloads sent by Firebase Cloud Messaging or standard Push API.
 * No API keys are hardcoded in this file.
 */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const notificationData = payload.notification || payload.data || payload;
  const title = notificationData.title || 'ID Alerts';
  const body =
    notificationData.body ||
    notificationData.message ||
    'One of your saved IDs is coming up for renewal.';
  const targetUrl =
    (payload.data && payload.data.url) ||
    notificationData.url ||
    '/notifications';

  const options = {
    body,
    tag: (payload.data && payload.data.reminderId) || 'id-alerts-reminder',
    renotify: true,
    data: { url: targetUrl },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/notifications';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            client.navigate(targetUrl);
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
