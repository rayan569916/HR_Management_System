import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ServiceRequestService, HistoryRequest } from '../../../services/service-request.service';
import { ProgressModalComponent } from '../../../shared/components/progress-modal/progress-modal.component';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environment/environment';
import { ChatPanelComponent } from '../../../shared/components/chat-panel/chat-panel.component';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-my-tasks',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassCardComponent, StatusBadgeComponent, ProgressModalComponent, ChatPanelComponent],
  templateUrl: './my-tasks.component.html',
})
export class MyTasksComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);
  apiUrl = environment.apiUrl;
  route = inject(ActivatedRoute);

  tasks = signal<HistoryRequest[]>([]);
  isLoading = signal<boolean>(true);
  actionLoading: { [id: number]: boolean } = {};
  statusFilter = signal<string>('');

  // Modal State
  isModalOpen = signal(false);
  selectedTaskId: number | null = null;
  pendingTaskAction: 'PROGRESS' | 'COMPLETE' | null = null;
  modalTitle = signal<string>('');
  isSubmitting = signal(false);


  selectedRequest = signal<HistoryRequest | null>(null);
  showDetailsModal = signal<boolean>(false);

  currentPage = signal<number>(0);
  totalPages = signal<number>(0);
  totalElements = signal<number>(0);
  pageSize = signal<number>(10);
  requestId = signal<number>(0);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.route.queryParams.subscribe(params => {
        this.requestId.set(params['id'] ? Number(params['id']) : 0);
      });
      this.fetchTasks();
    }
  }

  onFilterChange() {
    this.currentPage.set(0);
    this.fetchTasks();
  }

  nextPage() {
    if (this.currentPage() < this.totalPages() - 1) {
      this.currentPage.set(this.currentPage() + 1);
      this.fetchTasks();
    }
  }

  previousPage() {
    if (this.currentPage() > 0) {
      this.currentPage.set(this.currentPage() - 1);
      this.fetchTasks();
    }
  }

  fetchTasks() {
    this.isLoading.set(true);

    const params: any = {
      page: this.currentPage(),
      size: this.pageSize(),
      requestId: this.requestId()
    };
    if (this.statusFilter()) {
      params.statusFilter = this.statusFilter();
    }
    this.requestService.getMyTasks(params).subscribe({
      next: (data: any) => {
        this.tasks.set(data.content);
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

  clearFilters() {
    this.statusFilter.set('');
    this.requestId.set(0);
    this.onFilterChange();
  }

  startTask(id: number) {
    this.actionLoading[id] = true;
    this.requestService.startTask(id).subscribe({
      next: () => {
        this.actionLoading[id] = false;
        // Update local state
        const updatedTasks = this.tasks().map(t => t.id === id ? { ...t, status: 'IN_PROGRESS' } : t);
        this.tasks.set(updatedTasks);
      },
      error: () => {
        this.actionLoading[id] = false;
        alert('Failed to start task');
      }
    });
  }

  openTaskActionModal(taskId: number, action: 'PROGRESS' | 'COMPLETE') {
    this.selectedTaskId = taskId;
    this.pendingTaskAction = action;
    this.modalTitle.set(action === 'PROGRESS' ? `Update Progress for REQ-${taskId}` : `Mark REQ-${taskId} as Complete`);
    this.isModalOpen.set(true);
  }

  closeModal() {
    this.isModalOpen.set(false);
    this.selectedTaskId = null;
    this.pendingTaskAction = null;
  }

  handleTaskActionConfirm(note: string) {
    if (!this.selectedTaskId || !this.pendingTaskAction) return;

    this.isSubmitting.set(true);

    if (this.pendingTaskAction === 'PROGRESS') {
      this.requestService.updateTaskProgress(this.selectedTaskId, note).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.fetchTasks();
          this.closeModal();
        },
        error: () => {
          this.isSubmitting.set(false);
          alert('Failed to log progress');
        }
      });
    } else if (this.pendingTaskAction === 'COMPLETE') {
      // Send progress first, then complete
      this.requestService.updateTaskProgress(this.selectedTaskId, note).subscribe({
        next: () => {
          this.requestService.completeTask(this.selectedTaskId!).subscribe({
            next: () => {
              this.isSubmitting.set(false);
              this.fetchTasks();
              this.closeModal();
            },
            error: () => {
              this.isSubmitting.set(false);
              alert('Failed to complete task');
            }
          });
        },
        error: () => {
          this.isSubmitting.set(false);
          alert('Failed to log final progress');
        }
      });
    }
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
