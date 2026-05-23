import { Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, User } from '../../../services/service-request.service';
import { Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-create-request',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, GlassCardComponent],
  templateUrl: './create.component.html',
})
export class CreateRequestComponent{
  fb = inject(FormBuilder);
  requestService = inject(ServiceRequestService);
  router = inject(Router);
  // users: User[] = [];
  // departments: any[] = [];

  isSubmitting = false;

  requestForm = this.fb.group({
    title: ['', Validators.required],
    priority: ['MEDIUM', Validators.required],
    department: ['', Validators.required],
    assignee: [''],
    dueDate: [''],
    description: ['', Validators.required]
  });

  AllUsers = toSignal(this.requestService.getAllUsers(), {
    initialValue: [] as any[]
  });

  AllDepartments = toSignal(this.requestService.getAllDepartments(), {
    initialValue: [] as any[]
  });

  // Track the selected department reactively so computed() re-runs on change
  selectedDepartment = toSignal(
    this.requestForm.controls['department'].valueChanges,
    { initialValue: '' }
  );

  UserBasedOnDep = computed(() => {
    const depId = Number(this.selectedDepartment());
    if (!depId) return [];
    return this.AllUsers().filter((user: any) => user.departmentId === depId);
  });
    

  onSubmit() {
    if (this.requestForm.valid) {
      this.isSubmitting = true;
      this.requestService.createRequest(this.requestForm.value).subscribe({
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
