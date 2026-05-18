importScripts('./ngsw-worker.js');

self.addEventListener('notificationclick', (event) => {
    console.log('Custom SW: Notification clicked!', event);
    
    let targetUrl = '/dashboard';
    if (event.notification.data) {
        if (event.notification.data.url) {
            targetUrl = event.notification.data.url;
        } else if (event.notification.data.data && event.notification.data.data.url) {
            targetUrl = event.notification.data.data.url;
        }
    }
    
    // Resolve relative URLs to the service worker origin
    if (targetUrl.startsWith('/')) {
        targetUrl = self.location.origin + targetUrl;
    }
    
    console.log('Custom SW: Target URL resolved to:', targetUrl);
    
    event.notification.close();
    
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            // Find if there is an existing tab/window of our app open
            for (let i = 0; i < windowClients.length; i++) {
                const client = windowClients[i];
                if (client.url.startsWith(self.location.origin) && 'focus' in client) {
                    client.focus();
                    if ('navigate' in client) {
                        client.navigate(targetUrl);
                    }
                    return;
                }
            }
            // If no active window tab is open, open a new one
            if (self.clients.openWindow) {
                return self.clients.openWindow(targetUrl);
            }
        })
    );
});
