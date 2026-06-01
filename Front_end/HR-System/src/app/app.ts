import { Component, signal, inject, OnInit, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterOutlet, Router } from '@angular/router';
import { SwPush, SwUpdate } from '@angular/service-worker';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  protected readonly title = signal('HR-System');

  swPush = inject(SwPush);
  swUpdate = inject(SwUpdate);
  router = inject(Router);
  platformId = inject(PLATFORM_ID);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId) && this.swPush.isEnabled) {
      this.swPush.notificationClicks.subscribe(({ action, notification }) => {
        console.log('Push notification clicked:', notification);
        const url = notification.data?.url || '/';
        this.router.navigateByUrl(url);
      });
    }

    if (isPlatformBrowser(this.platformId) && this.swUpdate.isEnabled) {
      this.swUpdate.versionUpdates.subscribe((event) => {
        if (event.type === 'VERSION_READY') {
          const shouldReload = window.confirm('A new version is available. Refresh now?');

          if (shouldReload) {
            this.swUpdate.activateUpdate().then(() => document.location.reload());
          }
        }
      });

      this.checkForAppUpdate();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          this.checkForAppUpdate();
        }
      });
    }
  }

  private checkForAppUpdate() {
    this.swUpdate.checkForUpdate().catch((err) => {
      console.warn('Service worker update check failed', err);
    });
  }
}
