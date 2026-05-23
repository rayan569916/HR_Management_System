import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { PushNotificationService } from '../../services/push-notification.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, GlassCardComponent],
  templateUrl: './notifications.component.html'
})
export class NotificationsComponent implements OnInit {
  pushNotificationService = inject(PushNotificationService);
  router = inject(Router);
  platformId = inject(PLATFORM_ID);

  notifications = signal<any[]>([]);
  isLoading = signal(true);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.loadNotifications();
    }
  }

  loadNotifications() {
    this.isLoading.set(true);
    this.pushNotificationService.getNotifications().subscribe({
      next: (data) => {
        this.notifications.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load notifications', err);
        this.isLoading.set(false);
      }
    });
  }

  onNotificationClick(notification: any) {
    // Mark as read locally and hit backend (optional endpoint stub)
    this.pushNotificationService.markAsRead(notification.id).subscribe({
      next: () => {
        this.notifications.update((prev) =>
          prev.filter((n) => n.id !== notification.id)
        );
      },
      error: () => {
        this.notifications.update((prev) =>
          prev.filter((n) => n.id !== notification.id)
        );
      }
    });

    // Navigate to correct route based on notification content
    if (notification.message.includes('Requester Approval Needed')) {
      this.router.navigate(['/dashboard/requests/my-requests']);
    } else if (notification.message.includes('APPROVED') || notification.message.includes('Reopened') || notification.message.includes('Closed')) {
      this.router.navigate(['/dashboard/tasks/my-tasks']);
    } else {
      this.router.navigate(['/dashboard/approval-screen']);
    }
  }
}
