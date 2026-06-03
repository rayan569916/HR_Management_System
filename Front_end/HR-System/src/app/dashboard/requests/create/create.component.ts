import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, User } from '../../../services/service-request.service';
import { Router } from '@angular/router';
import { environment } from '../../../environment/environment';

@Component({
  selector: 'app-create-request',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, GlassCardComponent],
  templateUrl: './create.component.html',
})
export class CreateRequestComponent implements OnInit {
  fb = inject(FormBuilder);
  requestService = inject(ServiceRequestService);
  router = inject(Router);
  apiUrl = environment.apiUrl;

  isSubmitting = false;
  isLoadingUsers = signal(false);
  userLoadError = signal('');
  AllUsers = signal<User[]>([]);
  isAssigneeLookupOpen = signal(false);
  assigneeSearch = signal('');

  /** Single source of truth for selected IDs — kept in sync with the form control */
  assigneeIds = signal<number[]>([]);

  requestForm = this.fb.group({
    title: ['', Validators.required],
    priority: ['MEDIUM', Validators.required],
    assignees: this.fb.control<number[]>([], Validators.required),
    dueDate: [''],
    description: ['', Validators.required]
  });

  ngOnInit() {
    this.loadUsers();
  }

rolePriority: Record<string, number> = {
  SUPER_ADMIN: 1,
  ADMINISTRATOR: 2,
  ADMINISTRATION_ASSISTANT: 3,
  DEPARTMENT_MANAGER: 4,
  EMPLOYEE: 5
};

loadUsers() {
  this.isLoadingUsers.set(true);
  this.userLoadError.set('');

  this.requestService.getAllUsers().subscribe({
    next: users => {

      const sortedUsers = [...(users || [])].sort((a, b) => {
        const priorityA = this.rolePriority[a.role] ?? 999;
        const priorityB = this.rolePriority[b.role] ?? 999;

        return priorityA - priorityB;
      });

      this.AllUsers.set(sortedUsers);
      this.isLoadingUsers.set(false);
    },
    error: err => {
      console.error('Failed to load assignees', err);
      this.AllUsers.set([]);
      this.userLoadError.set('Could not load assignees. Please refresh or try again.');
      this.isLoadingUsers.set(false);
    }
  });
}

  isAssigneeSelected(userId: number | null | undefined): boolean {
    if (userId == null) return false;
    return this.assigneeIds().includes(userId);
  }

  /** Reactive: re-runs whenever assigneeIds or AllUsers changes */
  selectedAssignees = computed(() => {
    const selectedSet = new Set(this.assigneeIds());
    return this.AllUsers().filter(user => selectedSet.has(user.id));
  });

  filteredAssignees = computed(() => {
    const search = this.assigneeSearch().trim().toLowerCase();
    return this.AllUsers()
      .filter(user => !this.isAssigneeSelected(user.id))
      .filter(user => {
        if (!search) return true;
        return [
          user.name,
          user.email,
          user.positionDescription,
          user.role
        ].some(value => String(value || '').toLowerCase().includes(search));
      });
  });

  userInitials(user: User): string {
    const source = user.name || user.email || '?';
    return source
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0]?.toUpperCase())
      .join('') || '?';
  }

  toggleAssignee(userId: number | null | undefined, checked: boolean) {
    if (userId == null) return;
    const control = this.requestForm.controls.assignees;
    const current = control.value || [];
    const next = checked
      ? Array.from(new Set([...current, userId]))
      : current.filter(id => id !== userId);

    control.setValue(next);
    control.markAsTouched();
    control.updateValueAndValidity();

    // Keep the signal in sync so computed panels update immediately
    this.assigneeIds.set(next);
  }

  selectAllFiltered() {
    const current = this.requestForm.controls.assignees.value || [];
    const filteredIds = this.filteredAssignees().map(u => u.id);
    const next = Array.from(new Set([...current, ...filteredIds]));
    
    this.requestForm.controls.assignees.setValue(next);
    this.requestForm.controls.assignees.markAsTouched();
    this.requestForm.controls.assignees.updateValueAndValidity();
    this.assigneeIds.set(next);
  }

  removeAssignee(userId: number) {
    this.toggleAssignee(userId, false);
  }

  clearAssignees() {
    const control = this.requestForm.controls.assignees;
    control.setValue([]);
    control.markAsTouched();
    control.updateValueAndValidity();
    this.assigneeIds.set([]);
  }

  openAssigneeLookup() {
    this.isAssigneeLookupOpen.set(true);
  }

  toggleAssigneeLookup() {
    this.isAssigneeLookupOpen.update(value => !value);
  }

  selectedAssigneeCount = computed(() => this.assigneeIds().length);

  onSubmit() {
    if (this.requestForm.valid) {
      this.isSubmitting = true;
      const payload = {
        ...this.requestForm.value,
        assignees: this.requestForm.controls.assignees.value || []
      };

      this.requestService.createRequest(payload).subscribe({
        next: () => {
          this.isSubmitting = false;
          // Optionally show toast notification here
          this.router.navigate(['/dashboard/requests/my-requests']);
        },
        error: () => {
          this.isSubmitting = false;
          alert('Failed to submit request');
        }
      });
    } else {
      this.requestForm.markAllAsTouched();
    }
  }
}
