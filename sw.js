// Service Worker for iOS Lock Screen & System Web Push Notifications

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Handle OS-level Push Notification event from VAPID / Apple APNs / FCM
self.addEventListener('push', (event) => {
  let data = {
    title: '📢 Personal Expense Tracker',
    body: 'Notification alert received.'
  };

  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
    tag: 'expense-tracker-push-' + Date.now(),
    renotify: true,
    requireInteraction: true,
    silent: false,
    data: {
      url: '/'
    }
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'Personal Expense Alert', options)
  );
});

// Handle user clicking notification on iPhone Lock Screen
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});
