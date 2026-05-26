import { Component, OnInit, inject, signal, PLATFORM_ID, computed } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule } from '@angular/router';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, MyRequest, SystemBanner, DashboardStatsDto } from '../../services/service-request.service';
import { AuthService } from '../../services/auth.service';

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

  recentRequests = signal<MyRequest[]>([]);
  isLoading = signal<boolean>(true);
  currentDate = new Date();

  // Metrics
  dashboardStats = signal<DashboardStatsDto | null>(null);
  user = signal<any>(null);
  userName = computed(() => this.user()?.fullName);
  activeBanners = signal<SystemBanner[]>([]);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      const stored = localStorage.getItem('user');
      if (stored) this.user.set(JSON.parse(stored));
      this.fetchDashboardData();
    }
  }

  fetchDashboardData() {
    this.isLoading.set(true);
    
    // Fetch banners — pass userId so backend filters INDIVIDUAL-audience banners correctly
    const userEmail: string | "" = this.user()?.email;
    this.requestService.getActiveBanners(userEmail).subscribe({
      next: (banners) => this.activeBanners.set(banners || []),
      error: (err) => console.error('Failed to load banners', err)
    });

    // this.requestService.getMyRequests().subscribe({
    //   next: (data) => {
    //     // Take top 3 for recent
    //     this.recentRequests.set(data.slice(0, 3));
    //   },
    //   error: (err) => console.error('Failed to load recent requests', err)
    // });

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
}
