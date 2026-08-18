import { Component, OnInit, OnChanges, SimpleChanges, inject, signal, PLATFORM_ID, Input } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, HistoryRequest } from '../../../services/service-request.service';
import { AuthService } from '../../../services/auth.service';
import { environment } from '../../../environment/environment';
import { RemarksModalComponent } from '../../../shared/components/remarks-modal/remarks-modal.component';
import { ChatPanelComponent } from '../../../shared/components/chat-panel/chat-panel.component';
import { AfterViewInit, ElementRef, ViewChild } from '@angular/core';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';

@Component({
  selector: 'app-approval-history',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassCardComponent, RemarksModalComponent, ChatPanelComponent,StatusBadgeComponent ],
  templateUrl: './history.html',
})
export class HistoryComponent implements OnInit, OnChanges, AfterViewInit {
  @Input() role!: string;
  @Input() request!: number;
  
  requestService = inject(ServiceRequestService);
  authService = inject(AuthService);
  route = inject(ActivatedRoute);
  platformId = inject(PLATFORM_ID);
  apiUrl = environment.apiUrl;
  
  requests = signal<HistoryRequest[]>([]);
  isLoading = signal<boolean>(true);

  // Filters
  statusFilter = signal<string>('');
  departmentFilter = signal<string>('');
  userFilter = signal<string>(''); // For filtering by any specific user (either requester or assignee)
  myRoleFilter = signal<string>(''); // 'requester' or 'assignee' for "My" filters
  requestId = signal<number>(0);

  departments = signal<any[]>([]);
  users = signal<any[]>([]);
  
  selectedRequest = signal<HistoryRequest | null>(null);
  showDetailsModal = signal<boolean>(false);

  @ViewChild('scrollTrigger')
  scrollTrigger!: ElementRef;

  // Modal State
  isModalOpen = signal<boolean>(false);
  modalAction: 'APPROVE' | 'REJECT' | 'DELETE' | 'REOPEN' | 'CLOSE' = 'REJECT';
  modalTitle = signal<string>('');
  modalDescription = signal<string>('');
  modalConfirmText = signal<string>('Confirm');
  selectedRequestId: number | null = null;
  pendingAction: 'REJECT' | 'REOPEN' | 'CLOSE' | 'DELETE' | null = null;
  isSubmitting = signal<boolean>(false);

  currentPage = signal<number>(0);
  totalPages = signal<number>(0);
  totalElements = signal<number>(0);
  pageSize = signal<number>(10);

  requesterComment = '';
  requesterActionLoading = signal<boolean>(false);

  // We no longer need filteredRequests since filtering is done on the backend.

  ngOnChanges(changes: SimpleChanges) {
    if (changes['request'] && changes['request'].currentValue) {
      this.requestId.set(Number(changes['request'].currentValue));
      this.currentPage.set(0);
      this.requests.set([]);
      this.fetchHistory();
    }
  }

  ngOnInit() {
    if (isPlatformBrowser(this.platformId) && this.role) {
      this.loadFilters();
      // Sync @Input request if already provided at init time
      if (this.request) {
        this.requestId.set(Number(this.request));
        this.fetchHistory();
      }


      // Read initial query params
      this.route.queryParams.subscribe(params => {
        if (params['status']) this.statusFilter.set(params['status']);
        if (params['department']) this.departmentFilter.set(params['department']);
        if (params['userFilter']) this.myRoleFilter.set(params['userFilter']);
      });
      this.fetchHistory();
    }
  }

  loadFilters() {
    this.requestService.getAllDepartments().subscribe({
      next: (deps) => this.departments.set(deps)
    });
    this.requestService.getAllUsers().subscribe({
      next: (users) => this.users.set(users)
    });
  }

  onFilterChange() {
    this.currentPage.set(0);
    this.fetchHistory();
  }

  fetchHistory() {
    this.isLoading.set(true);
    
    const params: any = {
      page: this.currentPage(),
      size: this.pageSize()
    };
    
    if (this.statusFilter()) params.statusFilter = this.statusFilter();
    if (this.departmentFilter()) params.departmentFilter = this.departmentFilter();
    if (this.userFilter()) params.userFilter = this.userFilter();
    if (this.myRoleFilter()) params.myRoleFilter = this.myRoleFilter();
    if (this.requestId()) params.requestId = this.requestId();

    this.requestService.getApprovalHistory(this.role, params).subscribe({
      next: (data: any) => {
        if (this.currentPage() === 0) {
          this.requests.set(data.content);
        } else {
          this.requests.update(existing => [...existing, ...data.content]);
        }
        this.totalPages.set(data.totalPages);
        this.totalElements.set(data.totalElements);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load history', err);
        this.isLoading.set(false);
      }
    });
  }

  loadNextPage() {
    if (this.currentPage() < this.totalPages() - 1) {
      this.currentPage.set(this.currentPage() + 1);
      this.fetchHistory();
    }
  }

  clearFilters() {
    this.statusFilter.set('');
    this.departmentFilter.set('');
    this.userFilter.set('');
    this.myRoleFilter.set('');
    this.requestId.set(0);
    this.onFilterChange();
  }

  openDetails(req: HistoryRequest) {
    this.selectedRequest.set(req);
    this.showDetailsModal.set(true);
  }

  closeDetails() {
    this.showDetailsModal.set(false);
    this.selectedRequest.set(null);
  }

  openRejectModal(req: HistoryRequest) {
    this.selectedRequestId = req.id;
    this.pendingAction = 'REJECT';
    this.modalAction = 'REJECT';
    this.modalTitle.set('Reject Request');
    this.modalDescription.set('Please provide a reason for rejecting REQ-' + req.id + '.');
    this.modalConfirmText.set('Reject Request');
    this.isModalOpen.set(true);
  }

  openDeleteModal(req: HistoryRequest) {
    this.selectedRequestId = req.id;
    this.pendingAction = 'DELETE';
    this.modalAction = 'DELETE';
    this.modalTitle.set('Delete Request');
    this.modalDescription.set('Please provide a reason for deleting REQ-' + req.id + '.');
    this.modalConfirmText.set('Delete Request');
    this.isModalOpen.set(true);
  }

  openReopenModal(req: HistoryRequest) {
    this.selectedRequestId = req.id;
    this.pendingAction = 'REOPEN';
    this.modalAction = 'REOPEN';
    this.modalTitle.set('Reopen Request');
    this.modalDescription.set('Please explain what needs to be fixed before reopening REQ-' + req.id + '.');
    this.modalConfirmText.set('Reopen Request');
    this.isModalOpen.set(true);
  }

  openCloseModal(req: HistoryRequest) {
    this.selectedRequestId = req.id;
    this.pendingAction = 'CLOSE';
    this.modalAction = 'CLOSE';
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

    let action$;
    if (this.pendingAction === 'REJECT') {
      action$ = this.requestService.rejectRequest(this.selectedRequestId, remarks);
    } else if (this.pendingAction === 'REOPEN') {
      action$ = this.requestService.reopenRequest(this.selectedRequestId, remarks);
    } else if (this.pendingAction === 'DELETE') {
      action$ = this.requestService.deleteRequest(this.selectedRequestId, remarks);
    } else {
      action$ = this.requestService.confirmCompletion(this.selectedRequestId, remarks);
    }

    action$.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.closeModal();
        this.closeDetails();
        this.fetchHistory();
      },
      error: () => {
        this.isSubmitting.set(false);
        alert('Failed to process action');
      }
    });
  }

  isSuperAdmin() {
    return this.authService.getUserRole() === 'SUPER_ADMIN';
  }

  /**
   * SUPER_ADMIN and ADMINISTRATOR can always comment.
   * DEPARTMENT_MANAGER can comment on any request visible to them in this view
   * (backend already filters to their department's requests).
   */
  canCommentOnRequest(req: HistoryRequest | null): boolean {
    if (!req) return false;
    const role = this.authService.getUserRole();
    if (role === 'SUPER_ADMIN' || role === 'ADMINISTRATOR') return true;
    if (role === 'DEPARTMENT_MANAGER') {
      // History view is already filtered to the manager's department scope,
      // so every visible request qualifies.
      return true;
    }
    return false;
  }

  private observer!: IntersectionObserver;

  ngAfterViewInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.observer = new IntersectionObserver(
        (entries) => {
          if (
            entries[0].isIntersecting &&
            !this.isLoading() &&
            this.currentPage() < this.totalPages() - 1
          ) {
            this.loadNextPage();
          }
        },
        {
          threshold: 0.2
        }
      );

      this.observer.observe(this.scrollTrigger.nativeElement);
    }
  }
}
