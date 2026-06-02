import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, HostListener, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { environment } from '../environment/environment';
import {
  DailySalaryEntryRequest,
  PayrollPermissionCode,
  PayrollReportResponse,
  PayrollService,
  PayrollTransactionResponse,
  PermissionResponse,
  SalaryConfigurationResponse,
  UserPermissionResponse,
  WalletResponse
} from '../services/payroll.service';
import { GlassCardComponent } from '../shared/components/glass-card/glass-card.component';

type PayrollTab = 'overview' | 'employees' | 'operations' | 'reports' | 'permissions';
type OperationTab = 'configure' | 'daily' | 'bulk' | 'payment';

@Component({
  selector: 'app-payroll',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, GlassCardComponent],
  templateUrl: './payroll.component.html',
  styleUrl: './payroll.component.css'
})
export class PayrollComponent implements OnInit {
  router = inject(Router);
  authService = inject(AuthService);
  payrollService = inject(PayrollService);
  platformId = inject(PLATFORM_ID);
  apiUrl = environment.apiUrl;

  // ── Shell UI (mirrors dashboard overview) ──────────────────
  userProfile: any = null;
  userRole: string | null = null;
  userEmail: string | null = null;
  avatarTimestamp: number = Date.now();
  isProfileOpen = signal(false);

  getInitials(): string {
    const name = this.userProfile?.fullName || this.userFullName() || 'U';
    if (name.includes(' ')) {
      const parts = name.split(' ');
      if (parts.length > 1) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }

  getAvatarUrl(userId: string | number | null | undefined): string | null {
    if (!userId) return null;
    return `${this.apiUrl}/users/${userId}/avatar?t=${this.avatarTimestamp}`;
  }

  logout(): void { this.authService.logout(); }

  toggleProfile(): void { this.isProfileOpen.update(v => !v); }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isProfileOpen()) {
      if (!(event.target as HTMLElement).closest('.profile-dropdown-container')) {
        this.isProfileOpen.set(false);
      }
    }
  }
  // ────────────────────────────────────────────────────────────

  userFullName = signal('Employee');
  permissions = signal<string[]>([]);
  wallet = signal<WalletResponse | null>(null);
  transactions = signal<PayrollTransactionResponse[]>([]);
  employeeWallets = signal<WalletResponse[]>([]);
  salaryConfigurations = signal<SalaryConfigurationResponse[]>([]);
  report = signal<PayrollReportResponse | null>(null);
  availablePermissions = signal<PermissionResponse[]>([]);
  permissionAssignments = signal<UserPermissionResponse[]>([]);
  isLoading = signal(true);
  isSaving = signal(false);
  errorMessage = signal('');
  successMessage = signal('');
  activeTab = signal<PayrollTab>('overview');
  employeeSearch = signal('');
  reportFrom = signal('');
  reportTo = signal('');
  permissionSearch = signal('');
  operationTab = signal<OperationTab>('configure');
  selectedEmployeeModal = signal<WalletResponse | null>(null);

  canViewPayroll = computed(() =>
    this.permissions().includes('PAYROLL_VIEW') || this.permissions().includes('PAYROLL_MANAGER')
  );

  canManagePayroll = computed(() => this.permissions().includes('PAYROLL_MANAGER'));
  canViewReports = computed(() =>
    this.permissions().includes('PAYROLL_REPORT_VIEW') || this.permissions().includes('PAYROLL_MANAGER')
  );

  managerTabs = computed<Array<{ id: PayrollTab; label: string }>>(() => [
    { id: 'overview', label: 'My Payroll' },
    { id: 'employees', label: 'Employees' },
    { id: 'operations', label: 'Operations' },
    ...(this.canViewReports() ? [{ id: 'reports' as PayrollTab, label: 'Reports' }] : []),
    { id: 'permissions', label: 'Access' }
  ]);

  visibleTabs = computed<Array<{ id: PayrollTab; label: string }>>(() =>
    this.canManagePayroll() ? this.managerTabs() : [{ id: 'overview', label: 'My Payroll' }]
  );

  filteredEmployeeWallets = computed(() => {
    const search = this.employeeSearch().trim().toLowerCase();
    if (!search) return this.employeeWallets();
    return this.employeeWallets().filter((wallet) => wallet.employeeName.toLowerCase().includes(search));
  });

  permissionRows = computed(() => {
    const assigned = new Map(this.permissionAssignments().map((item) => [item.userId, item]));
    this.employeeWallets().forEach((wallet) => {
      if (!assigned.has(wallet.userId)) {
        assigned.set(wallet.userId, {
          userId: wallet.userId,
          employeeName: wallet.employeeName,
          email: '',
          permissions: []
        });
      }
    });
    const search = this.permissionSearch().trim().toLowerCase();
    return Array.from(assigned.values()).filter((item) =>
      !search ||
      item.employeeName.toLowerCase().includes(search) ||
      item.email.toLowerCase().includes(search)
    );
  });

  selectedWallet = computed(() => {
    const userId = Number(this.paymentForm.userId || this.dailyForm.userId || this.salaryForm.userId || 0);
    return this.employeeWallets().find((wallet) => wallet.userId === userId) || null;
  });

  selectedDailySalary = computed(() => {
    const userId = Number(this.dailyForm.userId || 0);
    return this.salaryConfigurations().find((config) => config.userId === userId)?.dailySalary || 0;
  });

  salaryForm = {
    userId: 0,
    monthlySalary: 0,
    effectiveDate: this.today()
  };

  dailyForm: DailySalaryEntryRequest = {
    userId: 0,
    date: this.today(),
    bonus: null,
    bonusReason: '',
    commission: null,
    commissionReason: '',
    deduction: null,
    deductionReason: '',
    remarks: ''
  };

  transactionForm = {
    userId: 0,
    transactionType: 'BONUS' as 'BONUS' | 'COMMISSION' | 'DEDUCTION',
    amount: 0,
    reason: '',
    remarks: '',
    transactionDate: this.today()
  };

  paymentForm = {
    userId: 0,
    amount: 0,
    paymentMethod: 'Cash',
    referenceNumber: '',
    remarks: ''
  };

  permissionForm = {
    userId: 0,
    code: 'PAYROLL_VIEW' as PayrollPermissionCode
  };

  bulkDate = signal(this.today());
  bulkRows = signal<Array<{ userId: number; employeeName: string; dailySalary: number; bonus: number | null; commission: number | null; deduction: number | null }>>([]);

  walletStats = computed(() => {
    const wallet = this.wallet();
    if (!wallet) return [];
    return [
      { label: 'Pending Salary', value: this.formatMoney(wallet.pendingBalance), tone: 'from-emerald-500 to-teal-600' },
      { label: 'Paid Salary', value: this.formatMoney(wallet.paidBalance), tone: 'from-blue-500 to-indigo-600' },
      { label: 'Bonus Total', value: this.formatMoney(wallet.bonusTotal), tone: 'from-fuchsia-500 to-pink-600' },
      { label: 'Commission Total', value: this.formatMoney(wallet.commissionTotal), tone: 'from-amber-500 to-orange-600' },
      { label: 'Deduction Total', value: this.formatMoney(wallet.deductionTotal), tone: 'from-rose-500 to-red-600' }
    ];
  });

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.userFullName.set(this.authService.getUserFullName() || 'Employee');
      const stored = localStorage.getItem('loginTimestamp');
      this.avatarTimestamp = stored ? parseInt(stored) : Date.now();
      this.userRole = this.authService.getUserRole();
      this.userEmail = this.authService.getUserEmail();
      this.userProfile = this.authService.getUser();
    }
  }

  ngOnInit() {
    if (!isPlatformBrowser(this.platformId)) {
      this.isLoading.set(false);
      return;
    }
    this.loadPayroll();
  }

  loadPayroll() {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.payrollService.getMyPermissions().pipe(
      catchError(() => {
        this.errorMessage.set('Payroll permissions could not be loaded.');
        return of({ userId: 0, employeeName: this.userFullName(), email: '', permissions: [] });
      })
    ).subscribe((permissionResponse) => {
      this.permissions.set(permissionResponse.permissions || []);
      if (permissionResponse.employeeName) {
        this.userFullName.set(permissionResponse.employeeName);
      }

      if (!this.canViewPayroll()) {
        this.isLoading.set(false);
        if (!this.errorMessage()) {
          this.errorMessage.set('Your account does not have payroll access yet.');
        }
        return;
      }

      forkJoin({
        wallet: this.payrollService.getMyWallet().pipe(catchError(() => of(null))),
        transactions: this.payrollService.getMyTransactions().pipe(catchError(() => of([]))),
        report: this.canViewReports()
          ? this.payrollService.getReport().pipe(catchError(() => of(null)))
          : of(null),
        employeeWallets: this.canManagePayroll()
          ? this.payrollService.getWallets().pipe(catchError(() => of([])))
          : of([]),
        salaryConfigurations: this.canManagePayroll()
          ? this.payrollService.getSalaryConfigurations().pipe(catchError(() => of([])))
          : of([]),
        permissions: this.canManagePayroll()
          ? this.payrollService.getPermissions().pipe(catchError(() => of([])))
          : of([]),
        permissionAssignments: this.canManagePayroll()
          ? this.payrollService.searchPermissionAssignments().pipe(catchError(() => of([])))
          : of([])
      }).subscribe((data) => {
        this.wallet.set(data.wallet);
        this.transactions.set(data.transactions);
        this.report.set(data.report);
        this.employeeWallets.set(data.employeeWallets);
        this.salaryConfigurations.set(data.salaryConfigurations);
        this.availablePermissions.set(data.permissions);
        this.permissionAssignments.set(data.permissionAssignments);
        this.seedDefaultForms();
        this.buildBulkRows();
        this.isLoading.set(false);
      });
    });
  }

  setTab(tab: PayrollTab) {
    this.activeTab.set(tab);
    this.successMessage.set('');
    this.errorMessage.set('');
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
    const requests = this.bulkRows()
      .filter((row) => row.userId && row.dailySalary > 0)
      .map((row) => this.payrollService.submitDailySalaryEntry({
        userId: row.userId,
        date: this.bulkDate(),
        bonus: row.bonus,
        commission: row.commission,
        deduction: row.deduction,
        remarks: 'Bulk daily salary entry'
      }));
    if (requests.length === 0) return;
    this.saveRequest(forkJoin(requests), 'Bulk daily salary entries submitted.');
  }

  loadReport() {
    this.payrollService.getReport(this.reportFrom(), this.reportTo()).subscribe({
      next: (report) => this.report.set(report),
      error: (err) => this.errorMessage.set(err.error?.error || 'Unable to load payroll report.')
    });
  }

  loadPermissionAssignments() {
    this.payrollService.searchPermissionAssignments(this.permissionSearch()).subscribe({
      next: (rows) => this.permissionAssignments.set(rows),
      error: (err) => this.errorMessage.set(err.error?.error || 'Unable to load payroll permissions.')
    });
  }

  assignPermission() {
    if (!this.permissionForm.userId || !this.permissionForm.code) return;
    this.saveRequest(
      this.payrollService.assignPermission(this.permissionForm.userId, this.permissionForm.code),
      'Permission assigned.'
    );
  }

  removePermission(userId: number, code: PayrollPermissionCode) {
    this.saveRequest(this.payrollService.removePermission(userId, code), 'Permission removed.');
  }

  editSalary(config: SalaryConfigurationResponse) {
    this.salaryForm = {
      userId: config.userId,
      monthlySalary: config.monthlySalary,
      effectiveDate: config.effectiveDate || this.today()
    };
    this.selectedEmployeeModal.set(null);
    this.operationTab.set('configure');
    this.setTab('operations' as PayrollTab);
  }

  openDaily(userId: number) {
    this.dailyForm.userId = userId;
    this.selectedEmployeeModal.set(null);
    this.operationTab.set('daily');
    this.setTab('operations' as PayrollTab);
  }

  openPayment(wallet: WalletResponse) {
    this.paymentForm.userId = wallet.userId;
    this.paymentForm.amount = wallet.pendingBalance;
    this.selectedEmployeeModal.set(null);
    this.operationTab.set('payment');
    this.setTab('operations' as PayrollTab);
  }

  openEmployeeModal(wallet: WalletResponse) {
    this.selectedEmployeeModal.set(wallet);
  }

  closeEmployeeModal() {
    this.selectedEmployeeModal.set(null);
  }

  updateBulkRow(userId: number, field: 'bonus' | 'commission' | 'deduction', value: string | number | null) {
    const parsed = value === '' || value === null ? null : Number(value);
    this.bulkRows.update((rows) => rows.map((row) => row.userId === userId ? { ...row, [field]: parsed } : row));
  }

  formatMoney(value: number | null | undefined) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'SAR',
      minimumFractionDigits: 2
    }).format(Number(value || 0));
  }

  transactionLabel(type: string) {
    return type.replace(/_/g, ' ');
  }

  salaryConfigFor(userId: number) {
    return this.salaryConfigurations().find((config) => config.userId === userId) || null;
  }

  monthlySalaryFor(userId: number) {
    return this.salaryConfigFor(userId)?.monthlySalary || 0;
  }

  dailySalaryFor(userId: number) {
    return this.salaryConfigFor(userId)?.dailySalary || 0;
  }

  editableSalaryFor(wallet: WalletResponse): SalaryConfigurationResponse {
    return this.salaryConfigFor(wallet.userId) || {
      id: 0,
      userId: wallet.userId,
      employeeName: wallet.employeeName,
      monthlySalary: 0,
      dailySalary: 0,
      effectiveDate: this.today(),
      active: true
    };
  }

  dailyTotal() {
    return this.selectedDailySalary()
      + Number(this.dailyForm.bonus || 0)
      + Number(this.dailyForm.commission || 0)
      - Number(this.dailyForm.deduction || 0);
  }

  calculatedDailySalary() {
    return Number(this.salaryForm.monthlySalary || 0) / 30;
  }

  private saveRequest(request: any, message: string) {
    this.isSaving.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');
    request.subscribe({
      next: () => {
        this.successMessage.set(message);
        this.isSaving.set(false);
        this.loadPayroll();
      },
      error: (err: any) => {
        this.errorMessage.set(err.error?.error || err.error?.message || 'Payroll action failed.');
        this.isSaving.set(false);
      }
    });
  }

  private seedDefaultForms() {
    const firstUserId = this.employeeWallets()[0]?.userId || 0;
    this.salaryForm.userId ||= firstUserId;
    this.dailyForm.userId ||= firstUserId;
    this.transactionForm.userId ||= firstUserId;
    this.paymentForm.userId ||= firstUserId;
    this.permissionForm.userId ||= firstUserId;
  }

  private buildBulkRows() {
    const configMap = new Map(this.salaryConfigurations().map((config) => [config.userId, config.dailySalary]));
    this.bulkRows.set(this.employeeWallets().map((wallet) => ({
      userId: wallet.userId,
      employeeName: wallet.employeeName,
      dailySalary: configMap.get(wallet.userId) || 0,
      bonus: null,
      commission: null,
      deduction: null
    })));
  }

  private today() {
    return new Date().toISOString().slice(0, 10);
  }
}
