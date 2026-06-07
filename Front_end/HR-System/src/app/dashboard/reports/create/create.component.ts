import { Component, OnInit, inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { DailyReportService } from '../../../services/daily-report.service';
import { ServiceRequestService, HistoryRequest } from '../../../services/service-request.service';
import { GlassCardComponent } from '../../../shared/components/glass-card/glass-card.component';

@Component({
  selector: 'app-create-report',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule,GlassCardComponent],
  templateUrl: './create.component.html',
})
export class CreateReportComponent implements OnInit {
  private fb = inject(FormBuilder);
  private dailyReportService = inject(DailyReportService);
  private serviceRequestService = inject(ServiceRequestService);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);
  private cdr = inject(ChangeDetectorRef);

  reportForm!: FormGroup;
  activeTasks: HistoryRequest[] = [];
  isLoading = false;
  hasSubmittedToday = false;
  checkingStatus = true;

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.checkIfSubmitted();
      this.initForm();
    }
  }

  checkIfSubmitted() {
    this.dailyReportService.checkToday().subscribe({
      next: (res) => {
        this.hasSubmittedToday = res.submitted;
        this.checkingStatus = false;
        if (!this.hasSubmittedToday) {
          this.fetchActiveTasks();
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.checkingStatus = false;
        this.cdr.detectChanges();
      }
    });
  }

  fetchActiveTasks() {
    this.serviceRequestService.getMyTasks().subscribe(res => {
      // Filter for IN_PROGRESS and APPROVED
      this.activeTasks = res.content.filter(t => t.status === 'IN_PROGRESS' || t.status === 'APPROVED');
      this.cdr.detectChanges();
    });
  }

  initForm() {
    this.reportForm = this.fb.group({
      tasksDoneToday: ['', Validators.required],
      justification: [''], // Only required if tasks weren't finished, can leave as optional generally
      planForTomorrow: [''],
      helpNeeded: ['']
    });
  }

  onSubmit() {
    if (this.reportForm.invalid) {
      this.reportForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.cdr.detectChanges();
    this.dailyReportService.submitReport(this.reportForm.value).subscribe({
      next: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
        this.router.navigate(['/dashboard/home']);
      },
      error: (err) => {
        this.isLoading = false;
        this.cdr.detectChanges();
        alert(err.error?.message || 'Failed to submit report');
      }
    });
  }
}
