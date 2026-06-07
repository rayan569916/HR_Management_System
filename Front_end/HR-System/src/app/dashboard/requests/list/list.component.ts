import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ServiceRequestService, MyRequest, HistoryRequest } from '../../../services/service-request.service';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { environment } from '../../../environment/environment';
import { RemarksModalComponent } from '../../../shared/components/remarks-modal/remarks-modal.component';
import { ChatPanelComponent } from '../../../shared/components/chat-panel/chat-panel.component';

@Component({
  selector: 'app-list-requests',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, GlassCardComponent, StatusBadgeComponent, RemarksModalComponent, ChatPanelComponent],
  templateUrl: './list.component.html'
})
export class ListRequestsComponent implements OnInit {


  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);
  authService = inject(AuthService);
  apiUrl = environment.apiUrl;
  route = inject(ActivatedRoute);

  requests = signal<MyRequest[]>([]);
  isLoading = signal<boolean>(true);

  // Server-side filters
  statusFilter = signal<string>('');
  departmentFilter = signal<string>('');
  userFilter = signal<string>('');

  // Filter dropdowns data
  departments = signal<any[]>([]);
  users = signal<any[]>([]);

  // Pagination
  currentPage = signal<number>(0);
  totalPages = signal<number>(0);
  totalElements = signal<number>(0);
  pageSize = 10;
  requestId = signal<number>(0);

  selectedRequest = signal<MyRequest | null>(null);
  showDetailsModal = signal<boolean>(false);
  requesterComment = '';
  requesterActionLoading = signal<boolean>(false);

  // Remarks Modal State
  isModalOpen = signal<boolean>(false);
  modalAction: 'APPROVE' | 'REJECT' = 'REJECT';
  modalTitle = signal<string>('');
  modalDescription = signal<string>('');
  modalConfirmText = signal<string>('Confirm');
  selectedRequestId: number | null = null;
  pendingAction: 'REOPEN' | 'CLOSE' | null = null;
  isSubmitting = signal<boolean>(false);


  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.loadFilters();
      this.route.queryParams.subscribe(params => {
        if (params['id']) {
          this.requestId.set(Number(params['id']));
        }
        else if (params['status']) {
          this.statusFilter.set(params['status']);
        }
        else {
          this.requestId.set(0);
        }
        this.fetchRequests();
      });
    }
  }

  loadFilters() {
    this.requestService.getAllDepartments().subscribe({ next: (deps) => this.departments.set(deps) });
    this.requestService.getAllUsers().subscribe({ next: (users) => this.users.set(users) });
  }

  onFilterChange() {
    this.currentPage.set(0);
    this.fetchRequests();
  }

  fetchRequests() {
    this.isLoading.set(true);
    const params: any = {
      page: this.currentPage(),
      size: this.pageSize
    };
    if (this.statusFilter()) params.statusFilter = this.statusFilter();
    if (this.departmentFilter()) params.departmentFilter = this.departmentFilter();
    if (this.userFilter()) params.userFilter = this.userFilter();
    if (this.requestId()) params.requestId = this.requestId();


    this.requestService.getMyRequests(params).subscribe({
      next: (data: any) => {
        this.requests.set(data.content);
        this.totalPages.set(data.totalPages);
        this.totalElements.set(data.totalElements);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load requests', err);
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
    this.statusFilter.set('');
    this.departmentFilter.set('');
    this.userFilter.set('');
    this.requestId.set(0);
    this.onFilterChange();
  }

  openDetails(req: MyRequest) {
    this.selectedRequest.set(req);
    this.showDetailsModal.set(true);
  }

  closeDetails() {
    this.showDetailsModal.set(false);
    this.selectedRequest.set(null);
    this.requesterComment = '';
    this.requesterActionLoading.set(false);
  }

  isWaitingRequesterApproval(req: MyRequest | null) {
    return req?.status === 'USER_COMPLETED_WAITING_REQUESTER_APPROVAL';
  }

  displayStatus(status?: string | null) {
    return status ? status.replace(/_/g, ' ') : '';
  }

  // Open modal for Reopen
  openReopenModal(req: MyRequest) {
    this.selectedRequestId = req.id;
    this.pendingAction = 'REOPEN';
    this.modalTitle.set('Reopen Request');
    this.modalDescription.set('Please explain what needs to be fixed before reopening REQ-' + req.id + '.');
    this.modalConfirmText.set('Reopen Request');
    this.isModalOpen.set(true);
  }

  // Open modal for Close
  openCloseModal(req: MyRequest) {
    this.selectedRequestId = req.id;
    this.pendingAction = 'CLOSE';
    this.modalTitle.set('Close Request');
    this.modalDescription.set('Add any closing feedback for REQ-' + req.id + ' (optional).');
    this.modalConfirmText.set('Close Request');
    this.isModalOpen.set(true);
  }

  closeModal() {
    this.isModalOpen.set(false);
    this.selectedRequestId = null;
    this.pendingAction = null;
  }

  handleModalConfirm(remarks: string) {
    if (!this.selectedRequestId || !this.pendingAction) return;
    this.isSubmitting.set(true);

    const action$ = this.pendingAction === 'REOPEN'
      ? this.requestService.reopenRequest(this.selectedRequestId, remarks)
      : this.requestService.confirmCompletion(this.selectedRequestId, remarks);

    action$.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.closeModal();
        this.closeDetails();
        this.fetchRequests();
      },
      error: () => {
        this.isSubmitting.set(false);
        alert('Failed to process action');
      }
    });
  }

  private afterRequesterDecision(id: number, status: string) {
    this.requests.update((items) => items.map((item) => item.id === id ? { ...item, status } : item));
    this.selectedRequest.update((item) => item ? { ...item, status } : item);
    this.requesterComment = '';
    this.requesterActionLoading.set(false);
    this.fetchRequests();
  }
}
