import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  PLATFORM_ID,
  computed,
  effect
} from '@angular/core';

import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterModule } from '@angular/router';

import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';

import {
  ServiceRequestService,
  MyRequest,
  SystemBanner,
  DashboardStatsDto
} from '../../services/service-request.service';

import { AuthService } from '../../services/auth.service';
import { PushNotificationService } from '../../services/push-notification.service';
import { DailyReportService } from '../../services/daily-report.service';


@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    GlassCardComponent
  ],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit, OnDestroy {

  // =========================================================
  // SERVICES
  // =========================================================

  requestService = inject(ServiceRequestService);
  authService = inject(AuthService);
  platformId = inject(PLATFORM_ID);
  pushNotificationService = inject(PushNotificationService);
  dailyReportService = inject(DailyReportService);
  router = inject(Router);


  // =========================================================
  // GENERAL STATE
  // =========================================================

  recentRequests = signal<MyRequest[]>([]);

  isLoading = signal<boolean>(true);

  notifications = signal<any[]>([]);

  currentDate = new Date();


  // =========================================================
  // USER
  // =========================================================

  user = signal<any>(null);

  userName = computed(
    () => this.user()?.fullName
  );


  // =========================================================
  // DASHBOARD
  // =========================================================

  dashboardStats = signal<DashboardStatsDto | null>(null);


  // =========================================================
  // SYSTEM BANNERS
  // =========================================================

  activeBanners = signal<SystemBanner[]>([]);

  currentBannerIndex = signal<number>(0);

  private bannerRotationInterval:
    ReturnType<typeof setInterval> | null = null;


  // =========================================================
  // DAILY REPORT
  // =========================================================

  hasSubmittedToday = signal<boolean>(true);

  checkingReportStatus = signal<boolean>(true);


  // =========================================================
  // APPROVAL MODAL
  // =========================================================

  showApprovalModal = signal<boolean>(true);


  // =========================================================
  // COMPUTED VALUES
  // =========================================================

  pendingApprovalCount = computed(
    () =>
      this.dashboardStats()
        ?.totalUserCompletedWaitingRequesterApprovalRequestByMe ?? 0
  );


  // =========================================================
  // CONSTRUCTOR
  // =========================================================

  constructor() {

    /*
     * Watch the activeBanners signal.
     *
     * This is important because banners are loaded
     * asynchronously from the backend.
     *
     * When:
     *
     * activeBanners = []
     *
     * becomes:
     *
     * activeBanners = [banner1, banner2, banner3]
     *
     * this effect automatically starts the carousel.
     */

    effect(() => {

      const banners = this.activeBanners();

      // -----------------------------------------------------
      // No banners
      // -----------------------------------------------------

      if (banners.length === 0) {

        this.currentBannerIndex.set(0);

        this.stopBannerRotation();

        return;
      }


      // -----------------------------------------------------
      // Make sure current index is valid
      // -----------------------------------------------------

      const currentIndex = this.currentBannerIndex();

      if (currentIndex >= banners.length) {

        this.currentBannerIndex.set(0);

      }


      // -----------------------------------------------------
      // Start/restart carousel
      // -----------------------------------------------------

      this.startBannerRotation();

    });
  }


  // =========================================================
  // INIT
  // =========================================================

  ngOnInit(): void {

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }


    // -------------------------------------------------------
    // Load logged-in user
    // -------------------------------------------------------

    const storedUser = localStorage.getItem('user');

    if (storedUser) {

      try {

        this.user.set(
          JSON.parse(storedUser)
        );

      } catch (error) {

        console.error(
          'Failed to parse stored user',
          error
        );

      }

    }


    // -------------------------------------------------------
    // Load dashboard
    // -------------------------------------------------------

    this.fetchDashboardData();


    // -------------------------------------------------------
    // Notifications
    // -------------------------------------------------------

    this.loadNotifications();


    // -------------------------------------------------------
    // Daily report
    // -------------------------------------------------------

    this.checkDailyReport();

  }


  // =========================================================
  // DESTROY
  // =========================================================

  ngOnDestroy(): void {

    this.stopBannerRotation();

  }


  // =========================================================
  // BANNER ROTATION
  // =========================================================

  private startBannerRotation(): void {

    // Always clear an existing interval first.
    //
    // This prevents multiple intervals from running
    // when activeBanners changes.

    this.stopBannerRotation();


    const banners = this.activeBanners();


    // -------------------------------------------------------
    // One or zero banners
    // -------------------------------------------------------

    if (banners.length <= 1) {

      this.currentBannerIndex.set(0);

      return;

    }


    // -------------------------------------------------------
    // Multiple banners
    // -------------------------------------------------------

    this.bannerRotationInterval = setInterval(() => {

      const total = this.activeBanners().length;


      // -----------------------------------------------------
      // Banners disappeared / only one remains
      // -----------------------------------------------------

      if (total <= 1) {

        this.currentBannerIndex.set(0);

        this.stopBannerRotation();

        return;

      }


      // -----------------------------------------------------
      // Move to next banner
      // -----------------------------------------------------

      this.currentBannerIndex.update(
        index => (index + 1) % total
      );

    }, 2000);

  }


  // =========================================================
  // STOP BANNER ROTATION
  // =========================================================

  private stopBannerRotation(): void {

    if (this.bannerRotationInterval !== null) {

      clearInterval(
        this.bannerRotationInterval
      );

      this.bannerRotationInterval = null;

    }

  }


  // =========================================================
  // MANUAL BANNER SELECTION
  // =========================================================

  selectBanner(index: number): void {

    const total = this.activeBanners().length;

    if (
      index < 0 ||
      index >= total
    ) {
      return;
    }


    this.currentBannerIndex.set(index);


    /*
     * Restart the 2-second timer.
     *
     * Example:
     *
     * User manually clicks banner 3.
     *
     * Banner 3 will remain visible for another
     * full 2 seconds before moving to banner 1.
     */

    if (total > 1) {

      this.startBannerRotation();

    }

  }


  // =========================================================
  // DAILY REPORT
  // =========================================================

  checkDailyReport(): void {

    this.dailyReportService
      .checkToday()
      .subscribe({

        next: (res) => {

          this.hasSubmittedToday.set(
            res.submitted
          );

          this.checkingReportStatus.set(
            false
          );

        },

        error: (err) => {

          console.error(
            'Failed to check daily report',
            err
          );

          this.checkingReportStatus.set(
            false
          );

        }

      });

  }


  // =========================================================
  // DASHBOARD DATA
  // =========================================================

  fetchDashboardData(): void {

    this.isLoading.set(true);


    // =======================================================
    // LOAD ACTIVE BANNERS
    // =======================================================

    const userEmail: string | '' =
      this.user()?.email ?? '';


    this.requestService
      .getActiveBanners(userEmail)
      .subscribe({

        next: (banners) => {

          /*
           * Backend response arrives here.
           *
           * Setting the signal automatically triggers
           * the effect() in the constructor.
           *
           * If there are:
           *
           * 3 banners
           *
           * the carousel automatically starts.
           */

          this.activeBanners.set(
            banners ?? []
          );

        },

        error: (err) => {

          console.error(
            'Failed to load banners',
            err
          );

          this.activeBanners.set([]);

        }

      });


    // =======================================================
    // LOAD DASHBOARD STATS
    // =======================================================

    if (
      this.user() &&
      this.user().role
    ) {

      this.requestService
        .getTotalTasks(this.user().role)
        .subscribe({

          next: (stats) => {

            this.dashboardStats.set(
              stats
            );

            this.isLoading.set(false);

          },

          error: (err) => {

            console.error(
              'Failed to load dashboard stats',
              err
            );

            this.isLoading.set(false);

          }

        });

    } else {

      this.isLoading.set(false);

    }

  }


  // =========================================================
  // NOTIFICATIONS
  // =========================================================

  loadNotifications(): void {

    this.isLoading.set(true);


    this.pushNotificationService
      .getNotifications()
      .subscribe({

        next: (data) => {

          const sorted = [...data]
            .sort(
              (a, b) => b.id - a.id
            );


          this.notifications.set(
            sorted
          );


          this.isLoading.set(false);

        },

        error: (err) => {

          console.error(
            'Failed to load notifications',
            err
          );

          this.isLoading.set(false);

        }

      });

  }


  // =========================================================
  // NOTIFICATION CLICK
  // =========================================================

  onNotificationClick(
    notification: any
  ): void {

    /*
     * Mark notification as read.
     */

    this.pushNotificationService
      .markAsRead(notification.id)
      .subscribe({

        next: () => {

          this.notifications.update(
            prev =>
              prev.filter(
                n => n.id !== notification.id
              )
          );

        },

        error: () => {

          /*
           * Remove locally even if backend
           * request fails.
           */

          this.notifications.update(
            prev =>
              prev.filter(
                n => n.id !== notification.id
              )
          );

        }

      });


    // =======================================================
    // NAVIGATION
    // =======================================================

    if (
      notification.type === 'APPROVED'
    ) {

      this.router.navigate(
        ['/dashboard/tasks/my-tasks'],
        {
          queryParams: {
            id: notification.id
          }
        }
      );

    }

    else if (
      notification.type ===
      'USER_COMPLETED_WAITING_REQUESTER_APPROVAL'
    ) {

      this.router.navigate(
        ['/dashboard/requests/my-requests'],
        {
          queryParams: {
            id: notification.id
          }
        }
      );

    }

    else {

      this.router.navigate(
        ['/dashboard/approval-screen'],
        {
          queryParams: {
            id: notification.id
          }
        }
      );

    }

  }


  // =========================================================
  // APPROVAL MODAL
  // =========================================================

  dismissApprovalModal(): void {

    this.showApprovalModal.set(false);

  }

}