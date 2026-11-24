// ============================================================================
// FINTRACKER PWA SERVICE WORKER
// Enables background Web Push Notifications on mobile devices (iOS 16.4+ & Android)
// even when the browser or web app is completely closed.
// ============================================================================

const CACHE_NAME = 'fintracker-pwa-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      caches.keys().then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) {
              return caches.delete(key);
            }
          })
        )
      ),
    ])
  );
});

// Receive real Web Push notification packet dispatched by server via APNs / FCM
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { body: event.data.text() };
    }
  }

  const title = data.title || '⚡ FinTracker Reminder';
  const options = {
    body: data.body || 'Check your spending velocity and keep within your daily target!',
    icon: data.icon || '/icon-192.png',
    badge: data.badge || '/icon-192.png',
    vibrate: [200, 100, 200],
    tag: 'fintracker-bg-push',
    renotify: true,
    requireInteraction: true,
    data: {
      url: data.url || '/',
      timestamp: Date.now(),
    },
    actions: [
      { action: 'open_app', title: 'Open FinTracker' },
      { action: 'add_expense', title: '+ Log Outflow' },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Handle notification tap
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        // Focus existing open tab if available
        for (const client of windowClients) {
          if (client.url && 'focus' in client) {
            return client.focus();
          }
        }
        // Otherwise open a new window
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
