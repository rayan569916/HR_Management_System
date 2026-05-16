import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, ServiceRequest } from '../../../services/service-request.service';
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
  
  requests = signal<ServiceRequest[]>([]);
  isLoading = signal<boolean>(true);
  pendingCount = signal<number>(0);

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
    this.requestService.getPendingApprovals('DEPARTMENT_MANAGER').subscribe({
      next: (data) => {
        this.requests.set(data);
        this.pendingCount.set(data.length);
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
        this.closeModal();
        // Remove the item from the local list
        this.requests.set(this.requests().filter(r => r.id !== this.selectedRequestId));
        this.pendingCount.set(this.requests().length);
      },
      error: () => {
        this.isSubmitting = false;
        alert('Failed to process action');
      }
    });
  }
}

