import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { PayrollService, PayrollReportResponse, WalletResponse } from '../../services/payroll.service';

interface DailyReportRow {
  date: string;
  dailySalary: number;
  bonus: number;
  commission: number;
  deduction: number;
  grantTotal: number;
  salaryPayment:number;
}

@Component({
  selector: 'app-payroll-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassCardComponent],
  templateUrl: './reports.html',
  styleUrl:'./reports.css'
})
export class Reports implements OnInit {
  payrollService = inject(PayrollService);

  // Summary Report State
  reportFrom = signal('');
  reportTo = signal('');
  report = signal<PayrollReportResponse | null>(null);

  // Detailed Report State
  users = signal<WalletResponse[]>([]);
  detailedReportUserId = signal<number | null>(null);
  detailedReportFrom = signal('');
  detailedReportTo = signal('');
  detailedReportRows = signal<DailyReportRow[]>([]);

  detailedSummary = computed(() => {
    const rows = this.detailedReportRows();
    return rows.reduce((acc, row) => {
      acc.dailySalary += row.dailySalary;
      acc.bonus += row.bonus;
      acc.commission += row.commission;
      acc.deduction += row.deduction;
      acc.grantTotal += row.grantTotal;
      acc.salaryPayment += row.salaryPayment;
      return acc;
    }, {
      dailySalary: 0,
      bonus: 0,
      commission: 0,
      deduction: 0,
      grantTotal: 0,
      salaryPayment: 0
    });
  });

  errorMessage = signal('');
  successMessage = signal('');

  ngOnInit() {
    this.payrollService.getWallets().subscribe({
      next: (w) => this.users.set(w),
      error: () => console.error('Failed to load wallets for reports')
    });
  }

  loadReport() {
    if (!this.reportFrom() || !this.reportTo()) return;
    this.errorMessage.set('');
    this.payrollService.getReport(this.reportFrom(), this.reportTo()).subscribe({
      next: r => this.report.set(r),
      error: e => this.errorMessage.set(e.error?.error || 'Unable to load payroll report.')
    });
  }

  loadDetailedReport() {
    if (!this.detailedReportUserId() || !this.detailedReportFrom() || !this.detailedReportTo()) return;
    
    this.errorMessage.set('');
    this.payrollService.getUserTransactions(Number(this.detailedReportUserId())).subscribe({
      next: (transactions) => {
        // filter by dates using string comparison (YYYY-MM-DD)
        const fromDateStr = this.detailedReportFrom();
        const toDateStr = this.detailedReportTo();
         
        const validTxs = transactions.filter(t => {
          if (!t.transactionDate) return false;
          // Simple string comparison works because dates are in YYYY-MM-DD format
          return t.transactionDate >= fromDateStr && t.transactionDate <= toDateStr;
        });

        const grouped = new Map<string, DailyReportRow>();
        validTxs.forEach(t => {
          if (!grouped.has(t.transactionDate)) {
            grouped.set(t.transactionDate, {
              date: t.transactionDate,
              dailySalary: 0,
              bonus: 0,
              commission: 0,
              deduction: 0,
              grantTotal: 0,
              salaryPayment:0
            });
          }
          const row = grouped.get(t.transactionDate)!;
          if (t.transactionType === 'DAILY_SALARY') row.dailySalary += t.amount;
          else if (t.transactionType === 'BONUS') row.bonus += t.amount;
          else if (t.transactionType === 'COMMISSION') row.commission += t.amount;
          else if (t.transactionType === 'DEDUCTION') row.deduction += t.amount;
          else if (t.transactionType === 'SALARY_PAYMENT') row.salaryPayment += t.amount;
            
          row.grantTotal = row.dailySalary + row.bonus + row.commission - row.deduction;
        });

        const sorted = Array.from(grouped.values()).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        this.detailedReportRows.set(sorted);
      },
      error: e => this.errorMessage.set(e.error?.error || 'Unable to load detailed report.')
    });
  }

  formatMoney(value: number | null | undefined) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR', minimumFractionDigits: 2 })
      .format(Number(value || 0));
  }
}
