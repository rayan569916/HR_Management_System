import { Component, OnInit, inject, signal, PLATFORM_ID, Input, computed } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, HistoryRequest } from '../../../services/service-request.service';
import { AuthService } from '../../../services/auth.service';
import { environment } from '../../../environment/environment';

@Component({
  selector: 'app-approval-history',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassCardComponent],
  templateUrl: './history.html',
})
export class HistoryComponent implements OnInit {
  @Input() role!: string;
  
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

  departments = signal<any[]>([]);
  users = signal<any[]>([]);
  
  selectedRequest = signal<HistoryRequest | null>(null);
  showDetailsModal = signal<boolean>(false);

  currentPage = signal<number>(0);
  totalPages = signal<number>(0);
  totalElements = signal<number>(0);
  pageSize = signal<number>(10);

  // We no longer need filteredRequests since filtering is done on the backend.

  ngOnInit() {
    if (isPlatformBrowser(this.platformId) && this.role) {
      this.loadFilters();
      this.fetchHistory();
      
      // Read initial query params
      this.route.queryParams.subscribe(params => {
        if (params['status']) this.statusFilter.set(params['status']);
        if (params['department']) this.departmentFilter.set(params['department']);
        if (params['userFilter']) this.myRoleFilter.set(params['userFilter']);
      });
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

    this.requestService.getApprovalHistory(this.role, params).subscribe({
      next: (data: any) => {
        this.requests.set(data.content);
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

  nextPage() {
    if (this.currentPage() < this.totalPages() - 1) {
      this.currentPage.set(this.currentPage() + 1);
      this.fetchHistory();
    }
  }

  previousPage() {
    if (this.currentPage() > 0) {
      this.currentPage.set(this.currentPage() - 1);
      this.fetchHistory();
    }
  }

  clearFilters() {
    this.statusFilter.set('');
    this.departmentFilter.set('');
    this.userFilter.set('');
    this.myRoleFilter.set('');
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
}
