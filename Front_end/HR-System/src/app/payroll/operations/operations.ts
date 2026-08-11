import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { PayrollService, WalletResponse, SalaryConfigurationResponse } from '../../services/payroll.service';
import { GlassConfirmModal, GlassModalIcon, GlassModalMode } from '../../shared/components/glass-confirm-modal/glass-confirm-modal';

export type OperationTab = 'configure' | 'daily' | 'transaction' | 'bulk' | 'payment';

// Describes a pending confirmation action
interface PendingConfirm {
  title: string;
  message: string;
  icon: GlassModalIcon;
  action: () => void;
}

@Component({
  selector: 'app-payroll-operations',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, GlassCardComponent, GlassConfirmModal],
  templateUrl: './operations.html',
})
export class Operations implements OnInit {
  payrollService = inject(PayrollService);
  router = inject(Router);
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);

  operationTab = signal<OperationTab>('transaction');
  employeeWallets = signal<WalletResponse[]>([]);
  salaryConfigurations = signal<SalaryConfigurationResponse[]>([]);

  isSaving = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  bulkDate = signal(this.today());

  // ─── Confirm Modal State ─────────────────────────────────────────────────────
  confirmVisible = false;
  confirmTitle = '';
  confirmMessage = '';
  confirmIcon: GlassModalIcon = 'payroll';
  private pendingAction: (() => void) | null = null;
  workingHours = 0;
  modalMode: GlassModalMode = 'confirm';

  // ---------------------------------------------------------------------
  // Reactive Forms
  // ---------------------------------------------------------------------
  salaryFormGroup: FormGroup = this.fb.group({
    userId: [0, Validators.required],
    monthlySalary: [0, [Validators.required, Validators.min(0)]],
    effectiveDate: [this.today(), Validators.required],
    entryTime: ['00:00'],
    exitTime: ['00:00'],
    workingHours: [9, Validators.required],
  });

  dailyFormGroup: FormGroup = this.fb.group({
    userId: [0, Validators.required],
    date: [this.today(), Validators.required],
    bonus: [null as number | null],
    bonusReason: [''],
    commission: [null as number | null],
    commissionReason: [''],
    deduction: [null as number | null],
    deductionReason: [''],
    remarks: [''],
  });

  transactionFormGroup: FormGroup = this.fb.group({
    userId: [0, Validators.required],
    transactionType: ['BONUS'],
    amount: [0, [Validators.required, Validators.min(0.01)]],
    reason: [''],
    remarks: [''],
    transactionDate: [this.today()],
  });

  paymentFormGroup: FormGroup = this.fb.group({
    userId: [0, Validators.required],
    amount: [0, [Validators.required, Validators.min(0.01)]],
    paymentMethod: ['Cash'],
    referenceNumber: [''],
    remarks: [''],
  });

  bulkFormGroup: FormGroup = this.fb.group({
    rows: this.fb.array([]),
  });

  get bulkRowsArray(): FormArray {
    return this.bulkFormGroup.get('rows') as FormArray;
  }

  get bulkSummary() {
    const rows = this.bulkRowsArray.controls;

    const dailySalary = rows.reduce(
      (sum, row) => sum + (+row.get('dailySalary')?.value || 0),
      0
    );

    const bonus = rows.reduce(
      (sum, row) => sum + (+row.get('bonus')?.value || 0),
      0
    );

    const commission = rows.reduce(
      (sum, row) => sum + (+row.get('commission')?.value || 0),
      0
    );

    const deduction = rows.reduce(
      (sum, row) => sum + (+row.get('deduction')?.value || 0),
      0
    );

    return {
      dailySalary,
      bonus,
      commission,
      deduction,
      grandTotal:
        dailySalary +
        bonus +
        commission -
        deduction,
    };
  }



  private updateTransactionAmount(): void {
    const transactionType =
      this.transactionFormGroup.get('transactionType')?.value;

    const userId =
      this.transactionFormGroup.get('userId')?.value;

    const amountControl =
      this.transactionFormGroup.get('amount');

    if (!amountControl) {
      return;
    }

    if (transactionType === 'DAILY_SALARY') {

      // No employee selected yet
      if (!userId) {
        amountControl.setValue(0, { emitEvent: false });
        amountControl.disable({ emitEvent: false });
        return;
      }

      // Get salary for currently selected employee
      const dailySalary = this.selectedDailySalary('transaction')

      amountControl.setValue(dailySalary, {
        emitEvent: false
      });

      amountControl.disable({
        emitEvent: false
      });

    } else {

      // Other transaction types
      amountControl.enable({
        emitEvent: false
      });

      amountControl.setValue(0, {
        emitEvent: false
      });
    }
  }


  selectedWallet() {
    const userId = Number(
      this.paymentFormGroup.get('userId')?.value ||
      this.dailyFormGroup.get('userId')?.value ||
      this.salaryFormGroup.get('userId')?.value ||
      0
    );
    return this.employeeWallets().find((w) => w.userId === userId) || null;
  }

  selectedDailySalary(type: 'daily' | 'transaction') {
    if (type === 'transaction') {
      const userId = Number(this.transactionFormGroup.get('userId')?.value || 0);
      const config = this.salaryConfigurations().find((c) => Number(c.userId) === userId);
      return config?.dailySalary ?? 0;
    }
    else {
      const userId = Number(this.dailyFormGroup.get('userId')?.value || 0);
      const config = this.salaryConfigurations().find((c) => Number(c.userId) === userId);
      return config?.dailySalary ?? 0;
    }
  }


  ngOnInit() {
    const navState = history.state;
    if (navState) {
      if (navState['tab']) this.operationTab.set(navState['tab']);
      if (navState['userId']) {
        this.salaryFormGroup.patchValue({ userId: navState['userId'] });
        this.dailyFormGroup.patchValue({ userId: navState['userId'] });
        this.transactionFormGroup.patchValue({ userId: navState['userId'] });
        this.paymentFormGroup.patchValue({ userId: navState['userId'] });
      }
      if (navState['amount']) this.paymentFormGroup.patchValue({ amount: navState['amount'] });
      if (navState['monthlySalary']) {
        this.salaryFormGroup.patchValue({ monthlySalary: navState['monthlySalary'] });
      }
    }

    this.dailyFormGroup.get('date')?.valueChanges.subscribe(() => this.cdr.detectChanges());
    this.salaryFormGroup.get('effectiveDate')?.valueChanges.subscribe(() => this.cdr.detectChanges());

    this.salaryFormGroup.get('userId')?.valueChanges.subscribe((userId) => {
      if (userId) {
        this.onConfigureUserChange(userId);
      }
    });

    this.loadData();
    this.transactionFormGroup
      .get('transactionType')
      ?.valueChanges
      .subscribe((type) => {
        this.updateTransactionAmount();
      });

    this.transactionFormGroup
      .get('userId')
      ?.valueChanges
      .subscribe((userId) => {
        this.updateTransactionAmount();
      });
  }



  calculateWorkingHours(): void {

    const start = this.salaryFormGroup.value.entryTime;
    const end = this.salaryFormGroup.value.exitTime;

    if (!start || !end) {
      this.workingHours = 0;
      return;
    }

    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);

    let startMinutes = sh * 60 + sm;
    let endMinutes = eh * 60 + em;

    // overnight shift support
    if (endMinutes < startMinutes) {
      endMinutes += 24 * 60;
    }

    this.workingHours = Number(
      ((endMinutes - startMinutes) / 60).toFixed(2)
    );
    this.salaryFormGroup.patchValue({ workingHours: this.workingHours });
  }

  onUserChange(userId: number) {
    this.dailyFormGroup.patchValue({ userId: Number(userId) });
  }

  onConfigureUserChange(userId: number) {
    const id = Number(userId);
    const config = this.salaryConfigurations().find((x) => x.userId === id);
    this.workingHours = config?.workingHours ?? 0;

    this.salaryFormGroup.patchValue({
      monthlySalary: config ? config.monthlySalary : 0,
      entryTime: config?.entryTime || '00:00',
      exitTime: config?.exitTime || '00:00',
      workingHours: this.workingHours
    }, { emitEvent: false });
  }

  editConfig(config: SalaryConfigurationResponse) {
    this.workingHours = config.workingHours || 0;
    this.salaryFormGroup.patchValue({
      userId: config.userId,
      monthlySalary: config.monthlySalary,
      entryTime: config.entryTime || '00:00',
      exitTime: config.exitTime || '00:00',
      workingHours: this.workingHours
    });
    this.cdr.detectChanges();
  }

  selectWalletForPayment(item: WalletResponse) {
    this.paymentFormGroup.patchValue({
      userId: item.userId,
      amount: item.pendingBalance,
    });
    this.cdr.detectChanges();
  }

  loadData() {
    forkJoin({
      employeeWallets: this.payrollService.getWallets(),
      salaryConfigurations: this.payrollService.getSalaryConfigurations(),
    }).subscribe({
      next: (data) => {
        this.employeeWallets.set(data.employeeWallets);
        this.salaryConfigurations.set(data.salaryConfigurations);
        this.buildBulkRows();

        // if (!this.salaryFormGroup.get('userId')?.value && data.employeeWallets.length > 0) {
        //   const id = data.employeeWallets[0].userId;
        //   this.salaryFormGroup.patchValue({ userId: id });
        //   this.dailyFormGroup.patchValue({ userId: id });
        //   this.transactionFormGroup.patchValue({ userId: id });
        //   this.paymentFormGroup.patchValue({ userId: id });
        // }

        const currentUserId = this.salaryFormGroup.get('userId')?.value;
        if (currentUserId) {
          this.onConfigureUserChange(currentUserId);
        }

        this.cdr.detectChanges();
      },
      error: () => this.showError('Failed to load operations data.', 'Failed to load operations data.'),
    });
  }

  buildBulkRows() {
    const configMap = new Map(this.salaryConfigurations().map((c) => [c.userId, c.dailySalary]));

    this.bulkRowsArray.clear();
    this.employeeWallets().forEach((w) => {
      this.bulkRowsArray.push(
        this.fb.group({
          userId: [w.userId],
          employeeName: [w.employeeName],
          dailySalary: [configMap.get(w.userId) || 0],
          bonus: [null as number | null],
          commission: [null as number | null],
          deduction: [null as number | null],
        })
      );
    });
  }
  getSalaryConfig(userId: number) {
    return this.salaryConfigurations().find(c => c.userId === userId);
  }

  setOpTab(tab: any) {
    this.operationTab.set(tab);
    this.clearMessages();
  }

  // ─── Confirm Modal Helpers ───────────────────────────────────────────────────

  private openConfirm(pending: PendingConfirm): void {
    this.confirmTitle = pending.title;
    this.confirmMessage = pending.message;
    this.confirmIcon = pending.icon;
    this.pendingAction = pending.action;
    this.modalMode = 'confirm';
    this.confirmVisible = true;
    this.cdr.detectChanges();
  }
  showSuccess(title: string, message: string) {
    this.confirmTitle = title;
    this.confirmMessage = message;
    this.confirmIcon = 'success';
    this.modalMode = 'success';
    this.confirmVisible = true;
    this.cdr.detectChanges();
  }

  showError(title: string, message: string) {
    this.confirmTitle = title;
    this.confirmMessage = message;
    this.confirmIcon = 'error';
    this.modalMode = 'error';
    this.confirmVisible = true;
    this.cdr.detectChanges();
  }

  onConfirmModalConfirm(): void {
    this.confirmVisible = false;
    if (this.pendingAction) {
      this.pendingAction();
      this.pendingAction = null;
    }
  }

  onConfirmModalCancel(): void {
    this.confirmVisible = false;
    this.pendingAction = null;
  }

  // ─── Action Triggers (show modal first) ──────────────────────────────────────

  saveSalary() {
    if (this.salaryFormGroup.invalid) {
      this.salaryFormGroup.markAllAsTouched();
      return;
    }
    const wallet = this.employeeWallets().find(w => w.userId === Number(this.salaryFormGroup.value.userId));
    this.openConfirm({
      title: 'Configure Salary',
      message: `Set monthly salary to ${this.formatMoney(this.salaryFormGroup.value.monthlySalary)} for ${wallet?.employeeName ?? 'this employee'}?`,
      icon: 'payroll',
      action: () => this.saveRequest(
        this.payrollService.configureSalary({ ...this.salaryFormGroup.value }),
        'Salary configuration saved.'
      ),
    });
  }

  submitDailyEntry() {
    if (!this.dailyFormGroup.get('userId')?.value) return;
    const wallet = this.employeeWallets().find(w => w.userId === Number(this.dailyFormGroup.value.userId));
    this.openConfirm({
      title: 'Submit Daily Entry',
      message: `Submit daily salary entry of ${this.formatMoney(this.dailyTotal())} for ${wallet?.employeeName ?? 'this employee'} on ${this.dailyFormGroup.value.date}?`,
      icon: 'payroll',
      action: () => this.saveRequest(
        this.payrollService.submitDailySalaryEntry({ ...this.dailyFormGroup.value }),
        'Daily salary entry submitted.'
      ),
    });
  }

  addTransaction() {
    const { userId, amount, transactionType } = this.transactionFormGroup.getRawValue();
    if (!userId || !amount) return;
    const wallet = this.employeeWallets().find(w => w.userId === Number(userId));
    this.openConfirm({
      title: 'Add Transaction',
      message: `Add a ${transactionType} of ${this.formatMoney(amount)} for ${wallet?.employeeName ?? 'this employee'}?`,
      icon: 'payroll',
      action: () => this.saveRequest(
        this.payrollService.addTransaction({ ...this.transactionFormGroup.getRawValue() }),
        'Transaction added.'
      ),
    });
  }

  paySalary() {
    const { userId, amount, paymentMethod } = this.paymentFormGroup.value;
    if (!userId || !amount) return;
    const wallet = this.employeeWallets().find(w => w.userId === Number(userId));
    this.openConfirm({
      title: 'Process Payment',
      message: `Pay ${this.formatMoney(amount)} via ${paymentMethod} to ${wallet?.employeeName ?? 'this employee'}?`,
      icon: 'payroll',
      action: () => this.saveRequest(
        this.payrollService.processPayment({ ...this.paymentFormGroup.value }),
        'Salary payment processed.'
      ),
    });
  }

  saveBulkEntries() {
    const bulkDate = this.bulkDate();
    const rows = this.bulkRowsArray.controls.map((c) => c.value).filter((r) => r.userId && r.dailySalary > 0);
    if (!rows.length) return;
    this.openConfirm({
      title: 'Submit Bulk Entries',
      message: `Submit daily salary entries for ${rows.length} employee(s) on ${bulkDate}?`,
      icon: 'payroll',
      action: () => {
        const reqs = rows.map((r) =>
          this.payrollService.submitDailySalaryEntry({
            userId: r.userId,
            date: bulkDate,
            bonus: r.bonus,
            commission: r.commission,
            deduction: r.deduction,
            remarks: 'Bulk daily salary entry',
          })
        );
        this.saveRequest(forkJoin(reqs), 'Bulk daily salary entries submitted.');
      },
    });
  }

  formatMoney(value: number | null | undefined) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'SAR',
      minimumFractionDigits: 2,
    }).format(Number(value || 0));
  }

  dailyTotal() {
    const v = this.dailyFormGroup.value;
    return (
      this.selectedDailySalary('daily') + Number(v.bonus || 0) + Number(v.commission || 0) - Number(v.deduction || 0)
    );
  }

  bulkRowTotal(row: any) {
    return (
      Number(row.dailySalary || 0) + Number(row.bonus || 0) + Number(row.commission || 0) - Number(row.deduction || 0)
    );
  }

  calculatedDailySalary() {
    return Number(this.salaryFormGroup.get('monthlySalary')?.value || 0) / 30;
  }

  clearMessages() {
    this.successMessage.set('');
    this.errorMessage.set('');
  }

  private saveRequest(request: any, message: string) {
    this.isSaving.set(true);
    this.clearMessages();
    request.subscribe({
      next: () => {
        this.showSuccess(
          'Success',
          message
        );
        this.isSaving.set(false);
        this.loadData();
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.showError(
          'Operation Failed',
          err.error?.error ||
          err.error?.message ||
          'Something went wrong.'
        );
        this.isSaving.set(false);
        this.cdr.detectChanges();
      },
    });
  }

  private today() {
    return new Date().toISOString().slice(0, 10);
  }
}