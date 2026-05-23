import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { SwPush } from '@angular/service-worker';
import { environment } from '../environment/environment';
import { firstValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class PushNotificationService {
  http = inject(HttpClient);
  swPush = inject(SwPush);
  platformId = inject(PLATFORM_ID);

  private BaseUrl = environment.apiUrl + '/requests/api/v1/notifications';

  async subscribeToPush() {
    if (!isPlatformBrowser(this.platformId)) return;
    if (!this.swPush.isEnabled) {
      console.warn('PushNotificationService: Service Worker / SwPush is not enabled.');
      return;
    }

    try {
      // 1. Fetch dynamic VAPID public key from backend
      const vapidPublicKey = await firstValueFrom(
        this.http.get(this.BaseUrl + '/vapid-public-key', { responseType: 'text' })
      );

      if (!vapidPublicKey) {
        console.error('PushNotificationService: VAPID public key is empty.');
        return;
      }

      let subscription;
      try {
        subscription = await this.swPush.requestSubscription({
          serverPublicKey: vapidPublicKey
        });
      } catch (subError) {
        console.warn('PushNotificationService: Initial subscription request failed. Attempting cleanup...', subError);
        try {
          const reg = await navigator.serviceWorker.ready;
          const existingSub = await reg.pushManager.getSubscription();
          if (existingSub) {
            await existingSub.unsubscribe();
            console.log('PushNotificationService: Unsubscribed from old VAPID subscription key.');
          }
          // Retry subscription
          subscription = await this.swPush.requestSubscription({
            serverPublicKey: vapidPublicKey
          });
        } catch (retryError) {
          console.error('PushNotificationService: Retry subscription failed:', retryError);
          return; // Exit early safely without throwing unhandled promise rejection
        }
      }

      if (subscription) {
        // 3. Register subscription on the backend (re-binds to logged-in user session)
        await firstValueFrom(
          this.http.post(this.BaseUrl + '/register-subscription', subscription)
        );
        console.log('✅ PushNotificationService: Successfully registered device subscription.');
      }
    } catch (err) {
      console.error('❌ PushNotificationService: Failed to subscribe to push notifications:', err);
    }
  }

  async unsubscribeFromPush() {
    if (!isPlatformBrowser(this.platformId)) return;
    if (!this.swPush.isEnabled) return;

    try {
      // Get the current active subscription from browser service worker
      const subscription = await firstValueFrom(this.swPush.subscription);
      if (subscription) {
        // Send unsubscribe request to backend to decouple user session
        await firstValueFrom(
          this.http.post(this.BaseUrl + '/unregister-subscription', subscription)
        );
        // Also call swPush unsubscribe to clear the browser service worker's cache
        await subscription.unsubscribe();
        console.log('➖ PushNotificationService: Unsubscribed from push.');
      }
    } catch (err) {
      console.error('⚠️ PushNotificationService: Error unregistering subscription:', err);
    }
  }

  getNotifications() {
    return this.http.get<any[]>(this.BaseUrl);
  }

  markAsRead(id: number) {
    return this.http.put(`${this.BaseUrl}/${id}/read`, {});
  }
}

