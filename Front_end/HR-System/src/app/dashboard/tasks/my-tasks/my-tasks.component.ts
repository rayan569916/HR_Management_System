import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ServiceRequestService, HistoryRequest } from '../../../services/service-request.service';
import { ProgressModalComponent } from '../../../shared/components/progress-modal/progress-modal.component';

@Component({
  selector: 'app-my-tasks',
  standalone: true,
  imports: [CommonModule, GlassCardComponent, StatusBadgeComponent, ProgressModalComponent],
  templateUrl: './my-tasks.component.html',
})
export class MyTasksComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);

  tasks = signal<HistoryRequest[]>([]);
  isLoading = signal<boolean>(true);
  actionLoading: { [id: number]: boolean } = {};

  // Modal State
  isModalOpen = signal(false);
  selectedTaskId: number | null = null;
  isSubmitting = signal(false);

  selectedRequest = signal<HistoryRequest | null>(null);
  showDetailsModal = signal<boolean>(false);

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchTasks();
    }
  }

  fetchTasks() {
    this.isLoading.set(true);
    this.requestService.getMyTasks().subscribe({
      next: (data) => {
        const sortedTasks = [...data].sort((a, b) => b.id - a.id);
        this.tasks.set(sortedTasks);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load tasks', err);
        this.isLoading.set(false);
      }
    });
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

  completeTask(id: number) {
    this.actionLoading[id] = true;
    this.requestService.completeTask(id).subscribe({
      next: () => {
        this.actionLoading[id] = false;
        // Remove from list since it's completed
        // this.tasks.set(this.tasks().filter(t => t.id !== id));
        this.fetchTasks();
      },
      error: () => {
        this.actionLoading[id] = false;
        alert('Failed to complete task');
      }
    });
  }

  openProgressModal(taskId: number) {
    this.selectedTaskId = taskId;
    this.isModalOpen.set(true);
  }

  closeModal() {
    this.isModalOpen.set(false);
    this.selectedTaskId = null;
  }

  handleProgressConfirm(note: string) {
    if (!this.selectedTaskId) return;

    this.isSubmitting.set(true);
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
