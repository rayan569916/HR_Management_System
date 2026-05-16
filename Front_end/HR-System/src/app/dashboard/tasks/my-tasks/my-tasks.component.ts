import { Component, OnInit, inject, signal, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { ServiceRequestService, ServiceRequest } from '../../../services/service-request.service';
import { ProgressModalComponent } from '../../../shared/components/progress-modal/progress-modal.component';

@Component({
  selector: 'app-my-tasks',
  standalone: true,
  imports: [CommonModule, GlassCardComponent, StatusBadgeComponent, ProgressModalComponent],
  template: `
    <div class="max-w-7xl mx-auto h-full flex flex-col relative">
      <!-- Header -->
      <div class="mb-8">
        <h2 class="text-3xl font-bold text-white tracking-tight">My Tasks</h2>
        <p class="text-white/60 text-sm mt-1">Execute and log progress on tasks assigned to you.</p>
      </div>

      <!-- Task Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-8">
        <!-- Loading State -->
        <div *ngIf="isLoading()" class="col-span-full py-12 text-center">
          <div class="inline-block animate-spin w-8 h-8 border-4 border-purple-400/30 border-t-purple-400 rounded-full"></div>
          <p class="mt-2 text-white/50 text-xs font-medium">Loading tasks...</p>
        </div>

        <!-- Empty State -->
        <div *ngIf="!isLoading() && tasks().length === 0" class="col-span-full py-16 text-center text-white/50 bg-white/5 rounded-3xl border border-white/10 backdrop-blur-md">
          <svg class="mx-auto h-12 w-12 opacity-50 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"></path></svg>
          <p>No active tasks assigned to you.</p>
        </div>

        <!-- Task Cards -->
        <app-glass-card *ngFor="let task of tasks()" customClass="p-6 flex flex-col justify-between group hover:bg-white/15 transition-all cursor-pointer border-white/10 hover:border-white/30">
          
          <div>
            <div class="flex justify-between items-start mb-4">
              <div>
                <div class="text-white/50 text-xs font-mono mb-1">REQ-{{ task.id }}</div>
                <h3 class="text-lg font-bold text-white">{{ task.title }}</h3>
              </div>
              <app-status-badge [statusValue]="task.status"></app-status-badge>
            </div>
            
            <div class="text-white/70 text-sm mb-6 line-clamp-2">
              This is a placeholder description for the task. The actual description would provide details on what needs to be executed.
            </div>

            <div class="flex flex-wrap gap-4 text-xs">
              <div class="flex items-center gap-1.5 text-white/60">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                Due: {{ task.dueDate | date:'MMM d' }}
              </div>
              <div class="flex items-center gap-1.5 text-white/60">
                <span class="w-2 h-2 rounded-full" [ngClass]="{'bg-red-400': task.priority === 'URGENT', 'bg-orange-400': task.priority === 'HIGH', 'bg-yellow-400': task.priority === 'MEDIUM', 'bg-blue-400': task.priority === 'LOW'}"></span>
                {{ task.priority }} Priority
              </div>
            </div>
          </div>

          <!-- Actions -->
          <div class="mt-6 pt-4 border-t border-white/10 flex justify-end gap-3">
            <button *ngIf="task.status === 'APPROVED'" 
                    (click)="startTask(task.id)"
                    [disabled]="actionLoading[task.id]"
                    class="bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/30 font-semibold px-4 py-2 rounded-xl text-sm transition-all flex items-center gap-2">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              {{ actionLoading[task.id] ? 'Starting...' : 'Start Work' }}
            </button>

            <ng-container *ngIf="task.status === 'IN_PROGRESS'">
              <button (click)="openProgressModal(task.id)"
                      class="bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold px-4 py-2 rounded-xl text-sm transition-all flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                Log Progress
              </button>
              <button (click)="completeTask(task.id)"
                      [disabled]="actionLoading[task.id]"
                      class="bg-green-500/20 hover:bg-green-500/30 text-green-300 border border-green-500/30 font-semibold px-4 py-2 rounded-xl text-sm transition-all flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
                {{ actionLoading[task.id] ? 'Processing...' : 'Mark Complete' }}
              </button>
            </ng-container>
          </div>
          
        </app-glass-card>
      </div>

      <!-- Progress Modal -->
      <app-progress-modal 
        [isOpen]="isModalOpen"
        [title]="'Update Task REQ-' + selectedTaskId"
        [isSubmitting]="isSubmitting"
        (confirmAction)="handleProgressConfirm($event)"
        (cancelAction)="closeModal()">
      </app-progress-modal>
    </div>
  `,
})
export class MyTasksComponent implements OnInit {
  requestService = inject(ServiceRequestService);
  platformId = inject(PLATFORM_ID);
  
  tasks = signal<ServiceRequest[]>([]);
  isLoading = signal<boolean>(true);
  actionLoading: { [id: number]: boolean } = {};

  // Modal State
  isModalOpen = false;
  selectedTaskId: number | null = null;
  isSubmitting = false;

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.fetchTasks();
    }
  }

  fetchTasks() {
    this.isLoading.set(true);
    this.requestService.getMyTasks().subscribe({
      next: (data) => {
        // Only show actionable tasks
        this.tasks.set(data.filter(t => t.status === 'APPROVED' || t.status === 'IN_PROGRESS'));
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
        this.tasks.set(this.tasks().filter(t => t.id !== id));
      },
      error: () => {
        this.actionLoading[id] = false;
        alert('Failed to complete task');
      }
    });
  }

  openProgressModal(taskId: number) {
    this.selectedTaskId = taskId;
    this.isModalOpen = true;
  }

  closeModal() {
    this.isModalOpen = false;
    this.selectedTaskId = null;
  }

  handleProgressConfirm(note: string) {
    if (!this.selectedTaskId) return;
    
    this.isSubmitting = true;
    this.requestService.updateTaskProgress(this.selectedTaskId, note).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.closeModal();
        // Here we could show a toast notification that progress was logged.
        // We don't change the status, so the list remains the same.
      },
      error: () => {
        this.isSubmitting = false;
        alert('Failed to log progress');
      }
    });
  }
}
