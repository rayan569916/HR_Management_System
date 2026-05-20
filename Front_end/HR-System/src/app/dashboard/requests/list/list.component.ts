import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ServiceRequestService, MyRequest } from '../../../services/service-request.service';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-list-requests',
  standalone: true,
  imports: [CommonModule,RouterModule, GlassCardComponent, StatusBadgeComponent],
  templateUrl: './list.component.html'
})
export class ListRequestsComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);
  
  requests = signal<MyRequest[]>([]);
  isLoading = signal<boolean>(true);
  
  selectedRequest = signal<MyRequest | null>(null);
  showDetailsModal = signal<boolean>(false);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchRequests();
    }
  }

  fetchRequests() {
    this.isLoading.set(true);
    this.requestService.getMyRequests().subscribe({
      next: (data) => {
        this.requests.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load requests', err);
        this.isLoading.set(false);
      }
    });
  }

  openDetails(req: MyRequest) {
    this.selectedRequest.set(req);
    this.showDetailsModal.set(true);
  }

  closeDetails() {
    this.showDetailsModal.set(false);
    this.selectedRequest.set(null);
  }
}
