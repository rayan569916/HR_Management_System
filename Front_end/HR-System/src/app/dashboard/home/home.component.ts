import { Component, OnInit, inject, signal, PLATFORM_ID, computed } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule } from '@angular/router';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { ServiceRequestService, MyRequest, SystemBanner } from '../../services/service-request.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule, GlassCardComponent, StatusBadgeComponent],
  templateUrl: './home.component.html',
})
export class HomeComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  authService = inject(AuthService);
  platformId = inject(PLATFORM_ID);

  recentRequests = signal<MyRequest[]>([]);
  isLoading = signal<boolean>(true);
  currentDate = new Date();

  // Metrics
  totalRequests = signal<number>(0);
  pendingRequests = signal<number>(0);
  approvedRequests = signal<number>(0);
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
    
    // Fetch banners
    this.requestService.getActiveBanners().subscribe({
      next: (banners) => this.activeBanners.set(banners || []),
      error: (err) => console.error('Failed to load banners', err)
    });

    this.requestService.getMyRequests().subscribe({
      next: (data) => {
        // Take top 3 for recent
        this.recentRequests.set(data.slice(0, 3));

        // Calculate metrics
        this.totalRequests.set(data.length);
        this.pendingRequests.set(data.filter(r => r.status === 'PENDING_DEPARTMENT_APPROVAL' || r.status === 'PENDING_ADMIN_APPROVAL').length);
        this.approvedRequests.set(data.filter(r => r.status === 'APPROVED').length);

        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load dashboard data', err);
        this.isLoading.set(false);
      }
    });
  }
}
