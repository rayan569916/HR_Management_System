import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ServiceRequestService, ServiceRequest } from '../../../services/service-request.service';

@Component({
  selector: 'app-list-requests',
  standalone: true,
  imports: [CommonModule, GlassCardComponent, StatusBadgeComponent],
  template: `
    <div class="max-w-7xl mx-auto h-full flex flex-col">
      <!-- Header -->
      <div class="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">My Requests</h2>
          <p class="text-white/60 text-xs sm:text-sm mt-1">Manage and track your submitted service requests.</p>
        </div>
        <button routerLink="/dashboard/requests/create" class="bg-white/20 hover:bg-white/30 text-white font-semibold py-2.5 px-5 rounded-xl backdrop-blur-md border border-white/30 shadow-lg transition-all flex items-center justify-center gap-2 w-full sm:w-auto">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
          New Request
        </button>
      </div>

      <!-- Filters Bar -->
      <app-glass-card customClass="p-4 mb-6 flex flex-col sm:flex-row gap-4 items-center">
        <div class="relative w-full sm:flex-grow sm:max-w-xs">
          <svg class="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
          <input type="text" placeholder="Search requests..." class="w-full bg-white/5 border border-white/20 rounded-xl pl-10 pr-4 py-2 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-purple-400/50 transition-all text-sm">
        </div>
        <select class="w-full sm:w-auto bg-white/5 border border-white/20 rounded-xl px-4 py-2 text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-400/50 appearance-none [&>option]:text-gray-900 cursor-pointer">
          <option value="" disabled selected>Status Filter</option>
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
        </select>
      </app-glass-card>

      <!-- Loading State -->
      <div *ngIf="isLoading()" class="py-12 text-center w-full">
        <div class="inline-block animate-spin w-8 h-8 border-4 border-purple-400/30 border-t-purple-400 rounded-full"></div>
        <p class="mt-2 text-white/50 text-xs font-medium">Loading requests...</p>
      </div>

      <!-- Empty State -->
      <div *ngIf="!isLoading() && requests().length === 0" class="py-16 text-center text-white/50 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-md">
        <svg class="mx-auto h-12 w-12 opacity-50 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"></path></svg>
        <p>No requests found.</p>
      </div>

      <!-- Mobile Cards (Hidden on Desktop) -->
      <div *ngIf="!isLoading() && requests().length > 0" class="flex flex-col gap-4 md:hidden">
        <app-glass-card *ngFor="let req of requests()" customClass="p-4 flex flex-col gap-3 group hover:bg-white/10 transition-colors">
          <div class="flex justify-between items-start">
            <div>
              <div class="text-white/50 text-xs font-mono mb-0.5">REQ-{{ req.id }}</div>
              <h3 class="font-semibold text-white leading-tight">{{ req.title }}</h3>
            </div>
            <app-status-badge [statusValue]="req.status"></app-status-badge>
          </div>
          
          <div class="flex justify-between items-center text-xs">
            <span class="flex items-center gap-1.5 text-white/80">
              <span class="w-2 h-2 rounded-full flex-shrink-0" 
                    [ngClass]="{
                      'bg-red-400': req.priority === 'URGENT',
                      'bg-orange-400': req.priority === 'HIGH',
                      'bg-yellow-400': req.priority === 'MEDIUM',
                      'bg-blue-400': req.priority === 'LOW'
                    }"></span>
              {{ req.priority }} Priority
            </span>
            <span class="text-white/50">{{ req.createdAt | date:'MMM d' }}</span>
          </div>
          
          <div class="mt-2 pt-3 border-t border-white/10">
            <button class="w-full py-2 bg-white/5 hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-all border border-white/10">
              View Details
            </button>
          </div>
        </app-glass-card>
      </div>

      <!-- Desktop Table (Hidden on Mobile) -->
      <app-glass-card *ngIf="!isLoading() && requests().length > 0" customClass="p-0 overflow-hidden hidden md:block flex-1">
        <div class="overflow-x-auto w-full">
          <table class="w-full text-left border-collapse min-w-full">
            <thead>
              <tr class="border-b border-white/10 bg-white/5">
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">ID</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Title</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Dept</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Priority</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Status</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Created</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/5 text-sm text-white/80">
              <tr *ngFor="let req of requests()" class="hover:bg-white/5 transition-colors group">
                <td class="py-4 px-6 font-mono text-white/60">REQ-{{ req.id }}</td>
                <td class="py-4 px-6 font-medium text-white">{{ req.title }}</td>
                <td class="py-4 px-6">{{ req.department }}</td>
                <td class="py-4 px-6">
                  <span class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full flex-shrink-0" 
                          [ngClass]="{
                            'bg-red-400': req.priority === 'URGENT',
                            'bg-orange-400': req.priority === 'HIGH',
                            'bg-yellow-400': req.priority === 'MEDIUM',
                            'bg-blue-400': req.priority === 'LOW'
                          }"></span>
                    {{ req.priority }}
                  </span>
                </td>
                <td class="py-4 px-6">
                  <app-status-badge [statusValue]="req.status"></app-status-badge>
                </td>
                <td class="py-4 px-6 text-white/60 whitespace-nowrap">{{ req.createdAt | date:'MMM d, yyyy' }}</td>
                <td class="py-4 px-6 text-right">
                  <button class="text-purple-300 hover:text-white opacity-0 group-hover:opacity-100 transition-all text-xs font-bold uppercase tracking-wider whitespace-nowrap">Details</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </app-glass-card>
    </div>
  `,
})
export class ListRequestsComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);
  
  requests = signal<ServiceRequest[]>([]);
  isLoading = signal<boolean>(true);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchRequests();
    }
  }

  fetchRequests() {
    this.isLoading.set(true);
    this.requestService.getMyRequests().subscribe({
      next: (data) => {
        this.requests.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load requests', err);
        this.isLoading.set(false);
      }
    });
  }
}
