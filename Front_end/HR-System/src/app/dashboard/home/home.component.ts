import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule } from '@angular/router';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { ServiceRequestService, ServiceRequest } from '../../services/service-request.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterModule, GlassCardComponent, StatusBadgeComponent],
  template: `
    <div class="max-w-7xl mx-auto flex flex-col gap-6 sm:gap-8 pb-10">
      
      <!-- Welcome Banner -->
      <div class="relative overflow-hidden rounded-3xl bg-gradient-to-r from-purple-600/30 to-pink-500/30 border border-white/10 p-6 sm:p-10 backdrop-blur-xl flex-shrink-0">
        <!-- Abstract Shapes -->
        <div class="absolute -top-24 -right-24 w-48 h-48 bg-purple-500/40 rounded-full blur-3xl"></div>
        <div class="absolute -bottom-24 -left-24 w-64 h-64 bg-pink-500/30 rounded-full blur-3xl"></div>
        
        <div class="relative z-10">
          <h1 class="text-2xl sm:text-4xl font-bold text-white mb-2 tracking-tight leading-snug">Welcome back{{ userName ? ', ' + userName : '' }}! 👋</h1>
          <p class="text-white/80 text-sm sm:text-base max-w-xl">
            Here's what's happening with your service requests and approvals today, {{ currentDate | date:'fullDate' }}.
          </p>
          
          <div class="mt-6 flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4">
            <button routerLink="/dashboard/requests/create" class="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-400 hover:to-pink-400 text-white font-semibold py-3 sm:py-2.5 px-6 rounded-xl shadow-[0_0_20px_rgba(168,85,247,0.4)] transition-all flex items-center justify-center gap-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
              Create New Request
            </button>
            <button routerLink="/dashboard/requests/my-requests" class="bg-white/10 hover:bg-white/20 text-white font-semibold py-3 sm:py-2.5 px-6 rounded-xl backdrop-blur-md border border-white/20 transition-all flex items-center justify-center gap-2">
              View My Requests
            </button>
          </div>
        </div>
      </div>

      <!-- Overview Stats -->
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 flex-shrink-0">
        <app-glass-card customClass="p-5 flex flex-col justify-between hover:-translate-y-1 transition-transform">
          <div class="flex justify-between items-start mb-4">
            <div class="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path></svg>
            </div>
          </div>
          <div>
            <div class="text-3xl font-bold text-white mb-1">{{ totalRequests() }}</div>
            <div class="text-white/50 text-xs font-bold uppercase tracking-wider">Total Requests</div>
          </div>
        </app-glass-card>

        <app-glass-card customClass="p-5 flex flex-col justify-between hover:-translate-y-1 transition-transform">
          <div class="flex justify-between items-start mb-4">
            <div class="w-10 h-10 rounded-xl bg-yellow-500/20 flex items-center justify-center text-yellow-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            </div>
          </div>
          <div>
            <div class="text-3xl font-bold text-white mb-1">{{ pendingRequests() }}</div>
            <div class="text-white/50 text-xs font-bold uppercase tracking-wider">Pending Action</div>
          </div>
        </app-glass-card>

        <app-glass-card customClass="p-5 flex flex-col justify-between hover:-translate-y-1 transition-transform">
          <div class="flex justify-between items-start mb-4">
            <div class="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center text-green-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            </div>
          </div>
          <div>
            <div class="text-3xl font-bold text-white mb-1">{{ approvedRequests() }}</div>
            <div class="text-white/50 text-xs font-bold uppercase tracking-wider">Approved</div>
          </div>
        </app-glass-card>
        
        <app-glass-card customClass="p-5 flex flex-col justify-between hover:-translate-y-1 transition-transform">
          <div class="flex justify-between items-start mb-4">
            <div class="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center text-purple-400">
               <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"></path></svg>
            </div>
          </div>
          <div>
            <div class="text-3xl font-bold text-white mb-1">0</div>
            <div class="text-white/50 text-xs font-bold uppercase tracking-wider">Active Tasks</div>
          </div>
        </app-glass-card>
      </div>

      <!-- Recent Activity -->
      <div>
        <h2 class="text-xl font-bold text-white tracking-tight mb-4">Recent Activity</h2>
        
        <div *ngIf="isLoading()" class="py-8 text-center w-full">
          <div class="inline-block animate-spin w-6 h-6 border-4 border-purple-400/30 border-t-purple-400 rounded-full"></div>
        </div>

        <div *ngIf="!isLoading() && recentRequests().length === 0" class="py-12 text-center text-white/50 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-md">
          <p>No recent activity found.</p>
        </div>

        <div *ngIf="!isLoading() && recentRequests().length > 0" class="flex flex-col gap-3">
          <app-glass-card *ngFor="let req of recentRequests()" customClass="p-4 sm:p-5 flex flex-col sm:flex-row justify-between sm:items-center gap-4 hover:bg-white/10 transition-colors">
            <div class="flex items-center gap-4">
              <div class="hidden sm:flex w-12 h-12 rounded-full bg-white/5 items-center justify-center text-white/50 border border-white/10 font-mono text-xs">
                {{ req.id }}
              </div>
              <div>
                <div class="flex items-center gap-2 mb-1">
                  <span class="text-white/50 text-xs font-mono sm:hidden">REQ-{{ req.id }}</span>
                  <h3 class="font-semibold text-white leading-tight truncate max-w-[200px] sm:max-w-xs" [title]="req.title">{{ req.title }}</h3>
                </div>
                <div class="text-xs text-white/60">
                  Created {{ req.createdAt | date:'mediumDate' }} • Target: <span class="text-white">{{ req.department }}</span>
                </div>
              </div>
            </div>
            
            <div class="flex items-center justify-between sm:justify-end gap-4 mt-2 sm:mt-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/10">
               <span class="flex items-center gap-1.5 text-xs font-medium text-white/80 bg-white/5 px-2.5 py-1 rounded-full whitespace-nowrap">
                <span class="w-1.5 h-1.5 rounded-full flex-shrink-0" 
                      [ngClass]="{
                        'bg-red-400': req.priority === 'URGENT',
                        'bg-orange-400': req.priority === 'HIGH',
                        'bg-yellow-400': req.priority === 'MEDIUM',
                        'bg-blue-400': req.priority === 'LOW'
                      }"></span>
                {{ req.priority }}
              </span>
              <app-status-badge [statusValue]="req.status"></app-status-badge>
              
              <button routerLink="/dashboard/requests/my-requests" class="hidden sm:flex w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 items-center justify-center text-white transition-colors border border-white/10">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
              </button>
            </div>
          </app-glass-card>
        </div>
      </div>

    </div>
  `,
})
export class HomeComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  authService = inject(AuthService);
  platformId = inject(PLATFORM_ID);

  recentRequests = signal<ServiceRequest[]>([]);
  isLoading = signal<boolean>(true);
  currentDate = new Date();

  // Metrics
  totalRequests = signal<number>(0);
  pendingRequests = signal<number>(0);
  approvedRequests = signal<number>(0);

  get userName(): string {
    const email = this.authService.getUserEmail();
    return email ? email.split('@')[0] : '';
  }

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchDashboardData();
    }
  }

  fetchDashboardData() {
    this.isLoading.set(true);
    this.requestService.getMyRequests().subscribe({
      next: (data) => {
        // Take top 3 for recent
        this.recentRequests.set(data.slice(0, 3));

        // Calculate metrics
        this.totalRequests.set(data.length);
        this.pendingRequests.set(data.filter(r => r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'PENDING_ADMIN_APPROVAL').length);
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
