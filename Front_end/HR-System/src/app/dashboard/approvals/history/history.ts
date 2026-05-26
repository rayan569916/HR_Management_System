import { Component, OnInit, inject, signal, PLATFORM_ID, Input, computed } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, HistoryRequest } from '../../../services/service-request.service';
import { AuthService } from '../../../services/auth.service';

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

  filteredRequests = computed(() => {
    let filtered = this.requests();
    const currentUser = this.authService.getUser();
    
    if (this.statusFilter()) {
      filtered = filtered.filter(r => r.status === this.statusFilter());
    }
    if (this.departmentFilter()) {
      filtered = filtered.filter(r => r.department === this.departmentFilter());
    }
    if (this.userFilter()) {
      filtered = filtered.filter(r => r.requesterName === this.userFilter() || r.assignee === this.userFilter());
    }
    if (this.myRoleFilter() && currentUser) {
      if (this.myRoleFilter() === 'assignee') {
        filtered = filtered.filter(r => r.assignee === currentUser.fullName);
      } else if (this.myRoleFilter() === 'requester') {
        filtered = filtered.filter(r => r.requesterName === currentUser.fullName);
      }
    }
    
    return filtered;
  });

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

  openDetails(req: HistoryRequest) {
    this.selectedRequest.set(req);
    this.showDetailsModal.set(true);
  }

  closeDetails() {
    this.showDetailsModal.set(false);
    this.selectedRequest.set(null);
  }
}
