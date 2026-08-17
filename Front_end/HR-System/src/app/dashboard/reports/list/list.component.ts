import { Component, OnInit, inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { DailyReportService, DailyReportResponseDto, PageResponse } from '../../../services/daily-report.service';
import { FormsModule } from '@angular/forms';
import { PayrollService } from '../../../services/payroll.service';
import { ServiceRequestService } from '../../../services/service-request.service';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-list-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './list.component.html',
})
export class ListReportsComponent implements OnInit {
  private dailyReportService = inject(DailyReportService);
  private route = inject(ActivatedRoute);
  private platformId = inject(PLATFORM_ID);
  private cdr = inject(ChangeDetectorRef);
  private payrollService = inject(PayrollService);
  private userService = inject(ServiceRequestService);

  hasDailyReportsManagement = false;
  employees: { userId: number; employeeName: string }[] = [];
  selectedUserId: number | null = null;   // null = show all (admin) or own (user)
  // Replace single selectedDateFilter with a range:
  dateFrom = '';   // existing date input repurposed as "from"
  dateTo = '';   // new "to" date input

  currentUserId: number | null = null;   // loaded once in ngOnInit
  isEditMode = false;                    // whether the modal is showing the edit form
  editSaving = false;                    // spinner guard
  editForm = {                           // bound to the edit form fields
    tasksDoneToday: '',
    justification: '',
    planForTomorrow: '',
    helpNeeded: '',
  };

  reports: DailyReportResponseDto[] = [];
  filteredReports: DailyReportResponseDto[] = [];
  userId: number | null = null;

  currentPage = 0;
  pageSize = 10;
  totalElements = 0;
  totalPages = 0;
  isLoading = false;

  selectedDateFilter: string = '';

  selectedReport: DailyReportResponseDto | null = null;
  activeRequestsSnapshotParsed: any[] = [];

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    // 1. Resolve route userId (existing logic – keep as-is)
    this.route.paramMap.subscribe(params => {
      const idParam = params.get('userId');
      this.userId = (idParam && idParam !== 'my') ? +idParam : null;
      // 2. Fetch permissions, then conditionally load employee list
      this.payrollService.getMyPermissions().subscribe(perms => {
        this.hasDailyReportsManagement =
          perms.permissions.includes('DAILY_REPORTS_MANAGEMENT');
        this.currentUserId = perms.userId;
        if (this.hasDailyReportsManagement) {
          // Load the wallet list to populate employee dropdown
          this.userService.getAllUsers().subscribe((users: any) => {
            this.employees = users.map((w: any) => ({
              userId: w.id ?? 0,
              employeeName: w.name ?? '',
            }));
            this.cdr.detectChanges();
          });
        }
        this.loadReports();
      });
    });
  }

loadReports() {
  this.isLoading = true;

  let req: Observable<PageResponse<DailyReportResponseDto>>;

  if (this.hasDailyReportsManagement) {
    // If admin and a specific user is selected, get that user's reports.
    // If no user is selected ("All employees"), get all reports in the system.
    if (this.selectedUserId) {
      req = this.dailyReportService.getUserReports(this.selectedUserId, this.currentPage, this.pageSize, this.dateFrom);
    } else {
      req = this.dailyReportService.getAllReports(this.currentPage, this.pageSize, this.dateFrom);
    }
  } else {
    // Standard user behavior
    req = this.userId
      ? this.dailyReportService.getUserReports(this.userId, this.currentPage, this.pageSize, this.dateFrom)
      : this.dailyReportService.getMyReports(this.currentPage, this.pageSize, this.dateFrom);
  }

  req.subscribe({
    next: res => {
      this.reports = res.content;
      this.filteredReports = this.applyClientSideRangeFilter(res.content);
      this.totalElements = res.totalElements;
      this.totalPages = res.totalPages;
      this.isLoading = false;
      this.cdr.detectChanges();
    },
    error: () => { this.isLoading = false; this.cdr.detectChanges(); }
  });
}


  canEditSelectedReport(): boolean {
    if (!this.selectedReport) return false;
    // Must be own report
    if (this.selectedReport.userId !== this.currentUserId) return false;
    // Must be today's date
    const today = new Date().toISOString().split('T')[0];
    return this.selectedReport.reportDate === today;
  }

enterEditMode(): void {
  if (!this.selectedReport) return;
  this.editForm = {
    tasksDoneToday: this.selectedReport.tasksDoneToday,
    justification:  this.selectedReport.justification  ?? '',
    planForTomorrow: this.selectedReport.planForTomorrow ?? '',
    helpNeeded:     this.selectedReport.helpNeeded     ?? '',
  };
  this.isEditMode = true;
}

saveEdit(): void {
  if (!this.selectedReport || this.editSaving) return;
  this.editSaving = true;
  this.dailyReportService.updateReport(this.selectedReport.id, this.editForm).subscribe({
    next: updated => {
      // Replace the report in the grid and in the modal
      this.filteredReports = this.filteredReports.map(r =>
        r.id === updated.id ? updated : r
      );
      this.selectedReport = updated;
      this.isEditMode = false;
      this.editSaving = false;
      this.cdr.detectChanges();
    },
    error: () => {
      this.editSaving = false;
      this.cdr.detectChanges();
    }
  });
}

cancelEdit(): void {
  this.isEditMode = false;
}

  applyClientSideRangeFilter(reports: DailyReportResponseDto[]): DailyReportResponseDto[] {
    if (!this.dateTo) return reports;
    return reports.filter(r => r.reportDate <= this.dateTo);
  }

  applyFilter() {
    this.currentPage = 0;
    this.loadReports();
  }

  clearFilters() {
    this.dateFrom = '';
    this.dateTo = '';
    this.selectedUserId = null;
    this.applyFilter();
  }

  onPageChange(newPage: number) {
    if (newPage >= 0 && newPage < this.totalPages) {
      this.currentPage = newPage;
      this.loadReports();
    }
  }

  getEmployeeName(userId: number | null): string {
    if (userId === null) return '';
    return this.employees.find(e => e.userId === userId)?.employeeName ?? '';
  }


  viewDetails(report: DailyReportResponseDto) {
    this.selectedReport = report;
    try {
      this.activeRequestsSnapshotParsed = JSON.parse(report.activeRequestsSnapshot || '[]');
    } catch (e) {
      this.activeRequestsSnapshotParsed = [];
    }
  }

closeModal(): void {
  this.selectedReport = null;
  this.activeRequestsSnapshotParsed = [];
  this.isEditMode = false;   // ← add this
  this.editSaving = false;
}
}
