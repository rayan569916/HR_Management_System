import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, HistoryRequest } from '../../../services/service-request.service';
import { RemarksModalComponent } from '../../../shared/components/remarks-modal/remarks-modal.component';

@Component({
  selector: 'app-manager-approvals',
  standalone: true,
  imports: [CommonModule, GlassCardComponent, RemarksModalComponent],
  templateUrl: './manager-approvals.component.html',
})
export class ManagerApprovalsComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);
  
  requests = signal<HistoryRequest[]>([]);
  isLoading = signal<boolean>(true);
  pendingCount = signal<number>(0);
  approvedToday = signal<number>(0);
  totalReviewed = signal<number>(0);

  // Modal State
  isModalOpen = false;
  modalAction: 'APPROVE' | 'REJECT' = 'APPROVE';
  modalTitle = '';
  modalDescription = '';
  selectedRequestId: number | null = null;
  isSubmitting = false;

  selectedRequest = signal<HistoryRequest | null>(null);
  showDetailsModal = signal<boolean>(false);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchRequests();
      this.fetchStats();
    }
  }

  fetchRequests() {
    this.isLoading.set(true);
    this.requestService.getPendingApprovals('DEPARTMENT_MANAGER').subscribe({
      next: (data) => {
        const sortedTasks = [...data].sort((a, b) => b.id - a.id);
        this.requests.set(sortedTasks);
        this.pendingCount.set(data.length);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load approvals', err);
        this.isLoading.set(false);
      }
    });
  }

  fetchStats() {
    this.requestService.getApprovalStats('DEPARTMENT_MANAGER').subscribe({
      next: (stats) => {
        this.pendingCount.set(stats.pendingCount);
        this.approvedToday.set(stats.approvedToday);
        this.totalReviewed.set(stats.totalReviewed);
      },
      error: (err) => {
        console.error('Failed to load stats', err);
      }
    });
  }

  openModal(requestId: number, action: 'APPROVE' | 'REJECT') {
    this.selectedRequestId = requestId;
    this.modalAction = action;
    if (action === 'APPROVE') {
      this.modalTitle = 'Approve Request';
      this.modalDescription = 'Are you sure you want to approve request REQ-' + requestId + '? It will be forwarded to the target department or Admin for execution.';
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
        const targetId = this.selectedRequestId;
        this.closeModal();
        // Remove the item from the local list
        this.requests.set(this.requests().filter(r => r.id !== targetId));
        this.pendingCount.set(this.requests().length);
        this.fetchStats();
      },
      error: () => {
        this.isSubmitting = false;
        alert('Failed to process action');
      }
    });
  }

  openDetails(req: HistoryRequest) {
    this.selectedRequest.set(req);
    this.showDetailsModal.set(true);
  }

  closeDetails() {
    this.showDetailsModal.set(false);
    this.selectedRequest.set(null);
  }
}

