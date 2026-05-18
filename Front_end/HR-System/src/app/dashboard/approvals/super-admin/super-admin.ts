import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, ServiceRequest } from '../../../services/service-request.service';
import { RemarksModalComponent } from '../../../shared/components/remarks-modal/remarks-modal.component';

@Component({
  selector: 'app-super-admin-approvals',
  standalone: true,
  imports: [CommonModule, GlassCardComponent, RemarksModalComponent],
  template: `
    <div class="max-w-7xl mx-auto h-full flex flex-col relative">
      <!-- Header -->
      <div class="mb-6 sm:mb-8">
        <h2 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">Super Admin Approvals</h2>
        <p class="text-white/60 text-xs sm:text-sm mt-1">Final review and approval for critical requests.</p>
      </div>

      <!-- Loading State -->
      <div *ngIf="isLoading()" class="py-12 text-center w-full">
        <div class="inline-block animate-spin w-8 h-8 border-4 border-purple-400/30 border-t-purple-400 rounded-full"></div>
        <p class="mt-2 text-white/50 text-xs font-medium">Loading super admin queue...</p>
      </div>

      <!-- Empty State -->
      <div *ngIf="!isLoading() && requests().length === 0" class="py-16 text-center text-white/50 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-md">
        <svg class="mx-auto h-12 w-12 opacity-50 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
        <p>All clear! No pending super admin approvals.</p>
      </div>

      <!-- Mobile Cards (Hidden on Desktop) -->
      <div *ngIf="!isLoading() && requests().length > 0" class="flex flex-col gap-4 md:hidden">
        <app-glass-card *ngFor="let req of requests()" customClass="p-4 flex flex-col gap-3 group">
          <div class="flex justify-between items-start">
            <div>
              <div class="text-white/50 text-xs font-mono mb-0.5">REQ-{{ req.id }}</div>
              <h3 class="font-semibold text-white leading-tight">{{ req.title }}</h3>
            </div>
            <span class="flex items-center gap-1.5 text-xs text-white/80 bg-white/5 px-2 py-1 rounded-lg">
              <span class="w-2 h-2 rounded-full flex-shrink-0" 
                    [ngClass]="{
                      'bg-red-400': req.priority === 'URGENT',
                      'bg-orange-400': req.priority === 'HIGH',
                      'bg-yellow-400': req.priority === 'MEDIUM',
                      'bg-blue-400': req.priority === 'LOW'
                    }"></span>
              {{ req.priority }}
            </span>
          </div>
          
          <div class="grid grid-cols-2 gap-2 text-xs text-white/60">
            <div>Requester: <span class="text-white block truncate">Employee Name</span></div>
            <div>Dept: <span class="text-white block truncate">{{ req.department }}</span></div>
          </div>
          
          <div class="mt-2 pt-3 border-t border-white/10 flex gap-2">
            <button (click)="openModal(req.id, 'REJECT')" class="flex-1 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold uppercase tracking-wider rounded-lg transition-all border border-red-500/20">
              Reject
            </button>
            <button (click)="openModal(req.id, 'APPROVE')" class="flex-1 py-2 bg-green-500/10 hover:bg-green-500/20 text-green-400 text-xs font-bold uppercase tracking-wider rounded-lg transition-all border border-green-500/20">
              Approve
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
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Requester</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Title</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Priority</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Source Dept</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider">Target Dept</th>
                <th class="py-4 px-6 text-white/50 text-xs font-bold uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/5 text-sm text-white/80">
              <tr *ngFor="let req of requests()" class="hover:bg-white/5 transition-colors group">
                <td class="py-4 px-6 font-mono text-white/60">REQ-{{ req.id }}</td>
                <td class="py-4 px-6 font-medium text-white">Employee Name</td>
                <td class="py-4 px-6">{{ req.title }}</td>
                <td class="py-4 px-6">
                  <span class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full" 
                          [ngClass]="{
                            'bg-red-400': req.priority === 'URGENT',
                            'bg-orange-400': req.priority === 'HIGH',
                            'bg-yellow-400': req.priority === 'MEDIUM',
                            'bg-blue-400': req.priority === 'LOW'
                          }"></span>
                    {{ req.priority }}
                  </span>
                </td>
                <td class="py-4 px-6 text-white/60">HR</td>
                <td class="py-4 px-6 font-semibold">{{ req.department }}</td>
                <td class="py-4 px-6 text-right">
                  <div class="flex items-center justify-end gap-2">
                    <button (click)="openModal(req.id, 'APPROVE')" class="p-2 rounded-lg bg-green-500/10 text-green-400 hover:bg-green-500/20 hover:text-green-300 transition-colors tooltip-btn" title="Approve">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
                    </button>
                    <button (click)="openModal(req.id, 'REJECT')" class="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 hover:text-red-300 transition-colors tooltip-btn" title="Reject">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </app-glass-card>

      <!-- Remarks Modal -->
      <app-remarks-modal 
        [isOpen]="isModalOpen"
        [title]="modalTitle"
        [description]="modalDescription"
        [confirmText]="modalAction === 'APPROVE' ? 'Finalize Approval' : 'Reject Request'"
        [actionType]="modalAction"
        [isSubmitting]="isSubmitting"
        (confirmAction)="handleModalConfirm($event)"
        (cancelAction)="closeModal()">
      </app-remarks-modal>
    </div>
  `,
})
export class SuperAdminApprovalsComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);
  
  requests = signal<ServiceRequest[]>([]);
  isLoading = signal<boolean>(true);

  // Modal State
  isModalOpen = false;
  modalAction: 'APPROVE' | 'REJECT' = 'APPROVE';
  modalTitle = '';
  modalDescription = '';
  selectedRequestId: number | null = null;
  isSubmitting = false;

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchRequests();
    }
  }

  fetchRequests() {
    this.isLoading.set(true);
    this.requestService.getPendingApprovals('SUPER_ADMIN').subscribe({
      next: (data) => {
        this.requests.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load approvals', err);
        this.isLoading.set(false);
      }
    });
  }

  openModal(requestId: number, action: 'APPROVE' | 'REJECT') {
    this.selectedRequestId = requestId;
    this.modalAction = action;
    if (action === 'APPROVE') {
      this.modalTitle = 'Super Admin Approval';
      this.modalDescription = 'Are you sure you want to authorize request REQ-' + requestId + '? It will be marked as APPROVED globally.';
    } else {
      this.modalTitle = 'Reject Request';
      this.modalDescription = 'Please provide a reason for rejecting request REQ-' + requestId + '.';
    }
    this.isModalOpen = true;
  }

  closeModal() {
    this.isModalOpen = false;
    this.selectedRequestId = null;
  }

  handleModalConfirm(remarks: string) {
    if (!this.selectedRequestId) return;
    
    this.isSubmitting = true;
    
    const requestObservable = this.modalAction === 'APPROVE' 
      ? this.requestService.approveRequest(this.selectedRequestId, remarks)
      : this.requestService.rejectRequest(this.selectedRequestId, remarks);

    requestObservable.subscribe({
      next: () => {
        this.isSubmitting = false;
        this.closeModal();
        this.requests.set(this.requests().filter(r => r.id !== this.selectedRequestId));
      },
      error: () => {
        this.isSubmitting = false;
        alert('Failed to process action');
      }
    });
  }
}
