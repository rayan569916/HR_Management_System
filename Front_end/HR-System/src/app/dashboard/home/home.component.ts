import { Component, OnInit, inject, signal, PLATFORM_ID, computed } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, MyRequest, SystemBanner, DashboardStatsDto } from '../../services/service-request.service';
import { AuthService } from '../../services/auth.service';
import { PushNotificationService } from '../../services/push-notification.service';
import { DailyReportService } from '../../services/daily-report.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule, GlassCardComponent],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  authService = inject(AuthService);
  platformId = inject(PLATFORM_ID);
  pushNotificationService = inject(PushNotificationService);
  dailyReportService = inject(DailyReportService);
  router = inject(Router);

  recentRequests = signal<MyRequest[]>([]);
  isLoading = signal<boolean>(true);
  notifications = signal<any[]>([]);
  currentDate = new Date();

  // Metrics
  dashboardStats = signal<DashboardStatsDto | null>(null);
  user = signal<any>(null);
  userName = computed(() => this.user()?.fullName);
  activeBanners = signal<SystemBanner[]>([]);

  hasSubmittedToday = signal<boolean>(true);
  checkingReportStatus = signal<boolean>(true);
  showApprovalModal = signal<boolean>(true);

  pendingApprovalCount = computed(
    () => this.dashboardStats()?.totalUserCompletedWaitingRequesterApprovalRequestByMe ?? 0
  );

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      const stored = localStorage.getItem('user');
      if (stored) this.user.set(JSON.parse(stored));
      this.fetchDashboardData();
      this.loadNotifications();
      this.checkDailyReport();
      // this.getPendingApproval();
    }
  }

  checkDailyReport() {
    this.dailyReportService.checkToday().subscribe({
      next: (res) => {
        this.hasSubmittedToday.set(res.submitted);
        this.checkingReportStatus.set(false);
      },
      error: () => this.checkingReportStatus.set(false)
    });
  }

  fetchDashboardData() {
    this.isLoading.set(true);

    // Fetch banners — pass userId so backend filters INDIVIDUAL-audience banners correctly
    const userEmail: string | "" = this.user()?.email;
    this.requestService.getActiveBanners(userEmail).subscribe({
      next: (banners) => this.activeBanners.set(banners || []),
      error: (err) => console.error('Failed to load banners', err)
    });

    if (this.user() && this.user().role) {
      this.requestService.getTotalTasks(this.user().role).subscribe({
        next: (stats) => {
          this.dashboardStats.set(stats);
          this.isLoading.set(false);
        },
        error: (err) => {
          console.error('Failed to load dashboard stats', err);
          this.isLoading.set(false);
        }
      });
    } else {
      this.isLoading.set(false);
    }
  }

  // getPendingApproval() {
  //   const params = {
  //     statusFilter: "USER_COMPLETED_WAITING_REQUESTER_APPROVAL"
  //   }
  //   this.requestService.getMyRequests(params).subscribe({
  //     next: (data) => {
  //       console.log(data);
  //       // Take top 3 for recent
  //       // this.recentRequests.set(data.slice(0, 3));
  //     },
  //     error: (err) => console.error('Failed to load recent requests', err)
  //   });
  // }

  loadNotifications() {
    this.isLoading.set(true);
    this.pushNotificationService.getNotifications().subscribe({
      next: (data) => {
        const sorted = [...data].sort((a, b) => b.id - a.id);
        this.notifications.set(sorted);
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
    if (notification.type === 'APPROVED') {
      this.router.navigate(['/dashboard/tasks/my-tasks'], { queryParams: { id: notification.id } });
    } else if (notification.type === 'USER_COMPLETED_WAITING_REQUESTER_APPROVAL') {
      this.router.navigate(['/dashboard/requests/my-requests'], { queryParams: { id: notification.id } });
    } else {
      this.router.navigate(['/dashboard/approval-screen'], { queryParams: { id: notification.id } })
    }
  }

  dismissApprovalModal() {
    this.showApprovalModal.set(false);
  }
}
