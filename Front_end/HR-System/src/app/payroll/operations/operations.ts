import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { PayrollService, WalletResponse, SalaryConfigurationResponse, DailySalaryEntryRequest } from '../../services/payroll.service';

export type OperationTab = 'configure' | 'daily' | 'bulk' | 'payment';

@Component({
  selector: 'app-payroll-operations',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassCardComponent],
  templateUrl: './operations.html',
})
export class Operations implements OnInit {
  payrollService = inject(PayrollService);
  router = inject(Router);

  operationTab = signal<OperationTab>('configure');
  employeeWallets = signal<WalletResponse[]>([]);
  salaryConfigurations = signal<SalaryConfigurationResponse[]>([]);

  isSaving = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  salaryForm = { userId: 0, monthlySalary: 0, effectiveDate: this.today() };
  dailyForm: DailySalaryEntryRequest = {
    userId: 0, date: this.today(),
    bonus: null, bonusReason: '',
    commission: null, commissionReason: '',
    deduction: null, deductionReason: '',
    remarks: ''
  };
  transactionForm = {
    userId: 0, transactionType: 'BONUS' as 'BONUS' | 'COMMISSION' | 'DEDUCTION',
    amount: 0, reason: '', remarks: '', transactionDate: this.today()
  };
  paymentForm = { userId: 0, amount: 0, paymentMethod: 'Cash', referenceNumber: '', remarks: '' };

  bulkDate = signal(this.today());
  bulkRows = signal<Array<{
    userId: number; employeeName: string; dailySalary: number;
    bonus: number | null; commission: number | null; deduction: number | null;
  }>>([]);

  selectedWallet() {
    const userId = Number(this.paymentForm.userId || this.dailyForm.userId || this.salaryForm.userId || 0);
    return this.employeeWallets().find(w => w.userId === userId) || null;
  }

  selectedDailySalary() {
    const userId = Number(this.dailyForm.userId || 0);
    const config = this.salaryConfigurations().find(c => Number(c.userId) === userId);
    return config?.dailySalary ?? 0;
  }

  ngOnInit() {
    const navState = history.state;
    if (navState) {
      if (navState['tab']) this.operationTab.set(navState['tab']);
      if (navState['userId']) {
        this.salaryForm.userId = navState['userId'];
        this.dailyForm.userId = navState['userId'];
        this.transactionForm.userId = navState['userId'];
        this.paymentForm.userId = navState['userId'];
      }
      if (navState['amount']) this.paymentForm.amount = navState['amount'];
      if (navState['monthlySalary']) this.salaryForm.monthlySalary = navState['monthlySalary'];
    }
    this.loadData();
  }

  onUserChange(userId: number) {
    this.dailyForm.userId = Number(userId);
  }

  onConfigureUserChange(userId: number) {
    this.salaryForm.userId = Number(userId);
    const config = this.salaryConfigurations().find(x => x.userId === this.salaryForm.userId);
    if (config) {
      this.salaryForm.monthlySalary = config.monthlySalary;
    } else {
      this.salaryForm.monthlySalary = 0;
    }
  }

  loadData() {
    forkJoin({
      employeeWallets: this.payrollService.getWallets(),
      salaryConfigurations: this.payrollService.getSalaryConfigurations()
    }).subscribe({
      next: (data) => {
        this.employeeWallets.set(data.employeeWallets);
        this.salaryConfigurations.set(data.salaryConfigurations);
        this.buildBulkRows();

        if (!this.salaryForm.userId && data.employeeWallets.length > 0) {
          const id = data.employeeWallets[0].userId;
          this.salaryForm.userId = id;
          this.dailyForm.userId = id;
          this.transactionForm.userId = id;
          this.paymentForm.userId = id;
        }

        // ✅ Auto-fill monthlySalary from config if not passed via nav state
        if (this.salaryForm.userId && !this.salaryForm.monthlySalary) {
          const config = this.salaryConfigurations().find(
            x => x.userId === this.salaryForm.userId
          );
          if (config) this.salaryForm.monthlySalary = config.monthlySalary;
        }
      },
      error: (err) => this.errorMessage.set('Failed to load operations data.')
    });
  }

  buildBulkRows() {
    const configMap = new Map(this.salaryConfigurations().map(c => [c.userId, c.dailySalary]));
    this.bulkRows.set(this.employeeWallets().map(w => ({
      userId: w.userId, employeeName: w.employeeName,
      dailySalary: configMap.get(w.userId) || 0,
      bonus: null, commission: null, deduction: null
    })));
  }

  setOpTab(tab: any) {
    this.operationTab.set(tab);
    this.clearMessages();
  }

  saveSalary() {
    if (!this.salaryForm.userId || !this.salaryForm.monthlySalary) return;
    this.saveRequest(this.payrollService.configureSalary({ ...this.salaryForm }), 'Salary configuration saved.');
  }

  submitDailyEntry() {
    if (!this.dailyForm.userId) return;
    this.saveRequest(this.payrollService.submitDailySalaryEntry({ ...this.dailyForm }), 'Daily salary entry submitted.');
  }

  addTransaction() {
    if (!this.transactionForm.userId || !this.transactionForm.amount) return;
    this.saveRequest(this.payrollService.addTransaction({ ...this.transactionForm }), 'Transaction added.');
  }

  paySalary() {
    if (!this.paymentForm.userId || !this.paymentForm.amount) return;
    this.saveRequest(this.payrollService.processPayment({ ...this.paymentForm }), 'Salary payment processed.');
  }

  saveBulkEntries() {
    const reqs = this.bulkRows()
      .filter(r => r.userId && r.dailySalary > 0)
      .map(r => this.payrollService.submitDailySalaryEntry({
        userId: r.userId, date: this.bulkDate(),
        bonus: r.bonus, commission: r.commission, deduction: r.deduction,
        remarks: 'Bulk daily salary entry'
      }));
    if (!reqs.length) return;
    this.saveRequest(forkJoin(reqs), 'Bulk daily salary entries submitted.');
  }

  updateBulkRow(userId: number, field: 'bonus' | 'commission' | 'deduction', value: string | number | null) {
    const parsed = value === '' || value === null ? null : Number(value);
    this.bulkRows.update(rows => rows.map(r => r.userId === userId ? { ...r, [field]: parsed } : r));
  }

  formatMoney(value: number | null | undefined) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR', minimumFractionDigits: 2 })
      .format(Number(value || 0));
  }

  dailyTotal() {
    return this.selectedDailySalary()
      + Number(this.dailyForm.bonus || 0)
      + Number(this.dailyForm.commission || 0)
      - Number(this.dailyForm.deduction || 0);
  }

  calculatedDailySalary() { return Number(this.salaryForm.monthlySalary || 0) / 30; }

  clearMessages() { this.successMessage.set(''); this.errorMessage.set(''); }

  private saveRequest(request: any, message: string) {
    this.isSaving.set(true);
    this.clearMessages();
    request.subscribe({
      next: () => { this.successMessage.set(message); this.isSaving.set(false); this.loadData(); },
      error: (err: any) => { this.errorMessage.set(err.error?.error || err.error?.message || 'Action failed.'); this.isSaving.set(false); }
    });
  }

  private today() { return new Date().toISOString().slice(0, 10); }
}
