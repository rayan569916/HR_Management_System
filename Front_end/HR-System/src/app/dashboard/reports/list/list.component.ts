import { Component, OnInit, inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { DailyReportService, DailyReportResponseDto } from '../../../services/daily-report.service';
import { FormsModule } from '@angular/forms';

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
    if (isPlatformBrowser(this.platformId)) {
      this.route.paramMap.subscribe(params => {
        const idParam = params.get('userId');
        if (idParam && idParam !== 'my') {
          this.userId = +idParam;
          this.cdr.detectChanges();
        } 
        else {
          this.userId = null;
        }
        this.loadReports();
      });
    }
  }

  loadReports() {
    this.isLoading = true;
    const req = this.userId 
      ? this.dailyReportService.getUserReports(this.userId, this.currentPage, this.pageSize, this.selectedDateFilter)
      : this.dailyReportService.getMyReports(this.currentPage, this.pageSize, this.selectedDateFilter);

    req.subscribe({
      next: (res) => {
        this.reports = res.content;
        this.filteredReports = this.reports;
        this.totalElements = res.totalElements;
        this.totalPages = res.totalPages;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
    this.cdr.detectChanges();
  }

  applyFilter() {
    this.currentPage = 0;
    this.loadReports();
    this.cdr.detectChanges();
  }

  onPageChange(newPage: number) {
    if (newPage >= 0 && newPage < this.totalPages) {
      this.currentPage = newPage;
      this.loadReports();
    }
  }

  viewDetails(report: DailyReportResponseDto) {
    this.selectedReport = report;
    try {
      this.activeRequestsSnapshotParsed = JSON.parse(report.activeRequestsSnapshot || '[]');
    } catch (e) {
      this.activeRequestsSnapshotParsed = [];
    }
  }

  closeModal() {
    this.selectedReport = null;
    this.activeRequestsSnapshotParsed = [];
  }
}
