import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { PayrollService, PayrollReportResponse } from '../../services/payroll.service';

@Component({
  selector: 'app-payroll-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassCardComponent],
  templateUrl: './reports.html',
})
export class Reports {
  payrollService = inject(PayrollService);

  reportFrom = signal('');
  reportTo = signal('');
  report = signal<PayrollReportResponse | null>(null);

  errorMessage = signal('');
  successMessage = signal('');

  loadReport() {
    if (!this.reportFrom() || !this.reportTo()) return;
    this.errorMessage.set('');
    this.payrollService.getReport(this.reportFrom(), this.reportTo()).subscribe({
      next: r => this.report.set(r),
      error: e => this.errorMessage.set(e.error?.error || 'Unable to load payroll report.')
    });
  }

  formatMoney(value: number | null | undefined) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR', minimumFractionDigits: 2 })
      .format(Number(value || 0));
  }
}
