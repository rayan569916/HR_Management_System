import { Component, OnInit, inject, signal, PLATFORM_ID, Input } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, ServiceRequest, HistoryRequest } from '../../../services/service-request.service';

@Component({
  selector: 'app-approval-history',
  standalone: true,
  imports: [CommonModule, GlassCardComponent],
  templateUrl: './history.html',
})
export class HistoryComponent implements OnInit {
  @Input() role!: string;
  
  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);
  
  requests = signal<HistoryRequest[]>([]);
  isLoading = signal<boolean>(true);
  
  selectedRequest = signal<HistoryRequest | null>(null);
  showDetailsModal = signal<boolean>(false);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId) && this.role) {
      this.fetchHistory();
    }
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
