import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, HistoryRequest } from '../../../services/service-request.service';
import { RemarksModalComponent } from '../../../shared/components/remarks-modal/remarks-modal.component';
import { environment } from '../../../environment/environment';
import { ChatPanelComponent } from '../../../shared/components/chat-panel/chat-panel.component';

@Component({
  selector: 'app-manager-approvals',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassCardComponent, RemarksModalComponent, ChatPanelComponent],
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
    apiUrl = environment.apiUrl;

  // Filters (no dept for manager — already scoped to their dept)
  userFilter = signal<string>('');
  users = signal<any[]>([]);

  // Pagination
  currentPage = signal<number>(0);
  totalPages = signal<number>(0);
  totalElements = signal<number>(0);
  pageSize = 10;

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
      this.loadFilters();
      this.fetchRequests();
      this.fetchStats();
    }
  }

  loadFilters() {
    this.requestService.getAllUsers().subscribe({ next: (u) => this.users.set(u) });
  }

  onFilterChange() {
    this.currentPage.set(0);
    this.fetchRequests();
  }

  fetchRequests() {
    this.isLoading.set(true);
    const params: any = { page: this.currentPage(), size: this.pageSize };
    if (this.userFilter()) params.userFilter = this.userFilter();

    this.requestService.getPendingApprovals('DEPARTMENT_MANAGER', params).subscribe({
      next: (data: any) => {
        this.requests.set(data.content);
        this.totalPages.set(data.totalPages);
        this.totalElements.set(data.totalElements);
        this.pendingCount.set(data.totalElements);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load approvals', err);
        this.isLoading.set(false);
      }
    });
  }

  nextPage() {
    if (this.currentPage() < this.totalPages() - 1) {
      this.currentPage.set(this.currentPage() + 1);
      this.fetchRequests();
    }
  }

  previousPage() {
    if (this.currentPage() > 0) {
      this.currentPage.set(this.currentPage() - 1);
      this.fetchRequests();
    }
  }

  clearFilters() {
    this.userFilter.set('');
    this.onFilterChange();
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

