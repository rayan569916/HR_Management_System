import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ServiceRequestService, MyRequest } from '../../../services/service-request.service';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { environment } from '../../../environment/environment';

@Component({
  selector: 'app-list-requests',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, GlassCardComponent, StatusBadgeComponent],
  templateUrl: './list.component.html'
})
export class ListRequestsComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);
  authService = inject(AuthService);
  apiUrl = environment.apiUrl;
  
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

  selectedRequest = signal<MyRequest | null>(null);
  showDetailsModal = signal<boolean>(false);
  requesterComment = '';
  requesterActionLoading = signal<boolean>(false);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.loadFilters();
      this.fetchRequests();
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

  closeRequest() {
    const req = this.selectedRequest();
    if (!req || !this.isWaitingRequesterApproval(req)) return;

    this.requesterActionLoading.set(true);
    this.requestService.confirmCompletion(req.id, this.requesterComment).subscribe({
      next: () => {this.afterRequesterDecision(req.id, 'CLOSED')
        this.showDetailsModal.set(false);
      },
      error: () => {
        this.requesterActionLoading.set(false);
        alert('Failed to close request');
      }
    });
  }

  reopenRequest() {
    const req = this.selectedRequest();
    if (!req || !this.isWaitingRequesterApproval(req)) return;

    const reason = this.requesterComment.trim();
    if (!reason) {
      alert('Please add a comment before reopening this request.');
      return;
    }

    this.requesterActionLoading.set(true);
    this.requestService.reopenRequest(req.id, reason).subscribe({
      next: () => { this.afterRequesterDecision(req.id, 'IN_PROGRESS') 
        this.showDetailsModal.set(false);
      },
      error: () => {
        this.requesterActionLoading.set(false);
        alert('Failed to reopen request');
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
