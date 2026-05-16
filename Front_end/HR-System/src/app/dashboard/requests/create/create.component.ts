import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';
import { ServiceRequestService, User } from '../../../services/service-request.service';
import { Router } from '@angular/router';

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
  users: User[] = [];
  departments:any[]=[];

  isSubmitting = false;

  requestForm = this.fb.group({
    title: ['', Validators.required],
    priority: ['MEDIUM', Validators.required],
    department: ['', Validators.required],
    assignee: [''],
    dueDate: [''],
    description: ['', Validators.required]
  });

  ngOnInit(): void {
    this.getAllUsers();
    this.getAllDepartments();
  }

  getAllUsers(){
    this.requestService.getAllUsers().subscribe({
      next: (res:User[])=>{
        this.users=res;
      },
      error: ()=>{
        this.users=[];
      }
    })
  }

  getAllDepartments(){
    this.requestService.getAllDepartments().subscribe({
      next: (res:any[])=>{
        this.departments=res;
      },
      error: ()=>{
        this.departments=[];
      }
    })
  }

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
