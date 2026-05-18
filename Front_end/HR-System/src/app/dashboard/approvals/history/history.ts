import { Component, OnInit, inject, signal, PLATFORM_ID, Input } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, ServiceRequest } from '../../../services/service-request.service';

@Component({
  selector: 'app-approval-history',
  standalone: true,
  imports: [CommonModule, GlassCardComponent],
  template: `
    <div class="max-w-7xl mx-auto h-full flex flex-col relative">
      <!-- Header -->
      <div class="mb-6 sm:mb-8">
        <h2 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">Approval History</h2>
        <p class="text-white/60 text-xs sm:text-sm mt-1">Review previously processed requests within your scope.</p>
      </div>

      <!-- Loading State -->
      <div *ngIf="isLoading()" class="py-12 text-center w-full">
        <div class="inline-block animate-spin w-8 h-8 border-4 border-purple-400/30 border-t-purple-400 rounded-full"></div>
        <p class="mt-2 text-white/50 text-xs font-medium">Loading history...</p>
      </div>

      <!-- Empty State -->
      <div *ngIf="!isLoading() && requests().length === 0" class="py-16 text-center text-white/50 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-md">
        <svg class="mx-auto h-12 w-12 opacity-50 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
        <p>No processed requests found in history.</p>
      </div>

      <!-- Mobile Cards (Hidden on Desktop) -->
      <div *ngIf="!isLoading() && requests().length > 0" class="flex flex-col gap-4 md:hidden">
        <app-glass-card *ngFor="let req of requests()" customClass="p-4 flex flex-col gap-3">
          <div class="flex justify-between items-start">
            <div>
              <div class="text-white/50 text-xs font-mono mb-0.5">REQ-{{ req.id }}</div>
              <h3 class="font-semibold text-white leading-tight">{{ req.title }}</h3>
            </div>
            <span class="flex items-center gap-1.5 text-xs text-white/80 bg-white/5 px-2 py-1 rounded-lg">
              {{ req.status.replace('_', ' ') }}
            </span>
          </div>
          
          <div class="grid grid-cols-2 gap-2 text-xs text-white/60">
            <div>Requester: <span class="text-white block truncate">Employee Name</span></div>
            <div>Dept: <span class="text-white block truncate">{{ req.department }}</span></div>
            <div>Assignee: <span class="text-white block truncate">{{ req.assignee || 'Unassigned' }}</span></div>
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
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Department</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Assignee</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/5 text-sm text-white/80">
              <tr *ngFor="let req of requests()" class="hover:bg-white/5 transition-colors">
                <td class="py-4 px-6 font-mono text-white/60">REQ-{{ req.id }}</td>
                <td class="py-4 px-6">{{ req.title }}</td>
                <td class="py-4 px-6 font-semibold">{{ req.department }}</td>
                <td class="py-4 px-6 text-white/60">{{ req.assignee || 'Unassigned' }}</td>
                <td class="py-4 px-6">
                  <span class="px-2 py-1 rounded-md text-xs font-medium" 
                        [ngClass]="{
                          'bg-green-500/10 text-green-400 border border-green-500/20': req.status === 'APPROVED' || req.status === 'COMPLETED' || req.status === 'CLOSED',
                          'bg-red-500/10 text-red-400 border border-red-500/20': req.status.includes('REJECTED'),
                          'bg-blue-500/10 text-blue-400 border border-blue-500/20': req.status === 'IN_PROGRESS'
                        }">
                    {{ req.status.replace(/_/g, ' ') }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </app-glass-card>
    </div>
  `,
})
export class HistoryComponent implements OnInit {
  @Input() role!: string;
  
  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);
  
  requests = signal<ServiceRequest[]>([]);
  isLoading = signal<boolean>(true);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId) && this.role) {
      this.fetchHistory();
    }
  }

  fetchHistory() {
    this.isLoading.set(true);
    this.requestService.getApprovalHistory(this.role).subscribe({
      next: (data) => {
        this.requests.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load history', err);
        this.isLoading.set(false);
      }
    });
  }
}
