const fs = require('fs');
const path = require('path');

const overviewTs = `import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { PayrollService, WalletResponse, PayrollTransactionResponse } from '../../services/payroll.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-payroll-overview',
  standalone: true,
  imports: [CommonModule, GlassCardComponent],
  templateUrl: './overview.html',
})
export class Overview implements OnInit {
  payrollService = inject(PayrollService);
  authService = inject(AuthService);

  wallet = signal<WalletResponse | null>(null);
  transactions = signal<PayrollTransactionResponse[]>([]);
  isLoading = signal(true);
  
  userFullName = signal(this.authService.getUserFullName() || 'Employee');

  walletStats = computed(() => {
    const w = this.wallet();
    if (!w) return [];
    return [
      { label: 'Pending Salary',   value: this.formatMoney(w.pendingBalance) },
      { label: 'Paid Salary',      value: this.formatMoney(w.paidBalance) },
      { label: 'Bonus Total',      value: this.formatMoney(w.bonusTotal) },
      { label: 'Commission Total', value: this.formatMoney(w.commissionTotal) },
      { label: 'Deduction Total',  value: this.formatMoney(w.deductionTotal) }
    ];
  });

  ngOnInit() {
    this.payrollService.getMyWallet().subscribe(w => this.wallet.set(w));
    this.payrollService.getMyTransactions().subscribe(t => {
      this.transactions.set(t);
      this.isLoading.set(false);
    });
  }

  formatMoney(value: number | null | undefined) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR', minimumFractionDigits: 2 })
      .format(Number(value || 0));
  }

  transactionLabel(type: string) { return type.replace(/_/g, ' '); }
}
`;

const employeesTs = `import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { PayrollService, WalletResponse, SalaryConfigurationResponse } from '../../services/payroll.service';
import { environment } from '../../environment/environment';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-payroll-employees',
  standalone: true,
  imports: [CommonModule, GlassCardComponent, FormsModule],
  templateUrl: './employees.html',
})
export class Employees implements OnInit {
  payrollService = inject(PayrollService);
  router = inject(Router);

  employeeWallets = signal<WalletResponse[]>([]);
  salaryConfigurations = signal<SalaryConfigurationResponse[]>([]);
  employeeSearch = signal('');
  selectedModal = signal<WalletResponse | null>(null);
  avatarTimestamp = Date.now();
  apiUrl = environment.apiUrl;

  errorMessage = signal('');
  successMessage = signal('');

  filteredEmployeeWallets = computed(() => {
    const s = this.employeeSearch().trim().toLowerCase();
    if (!s) return this.employeeWallets();
    return this.employeeWallets().filter(w => w.employeeName.toLowerCase().includes(s));
  });

  ngOnInit() {
    this.payrollService.getWallets().subscribe(w => this.employeeWallets.set(w));
    this.payrollService.getSalaryConfigurations().subscribe(c => this.salaryConfigurations.set(c));
  }

  openModal(wallet: WalletResponse) { this.selectedModal.set(wallet); }
  closeModal() { this.selectedModal.set(null); }

  dailySalaryFor(userId: number) {
    return this.salaryConfigurations().find(c => c.userId === userId)?.dailySalary || 0;
  }

  monthlySalaryFor(userId: number) {
    return this.salaryConfigurations().find(c => c.userId === userId)?.monthlySalary || 0;
  }

  goEditSalary(wallet: WalletResponse) {
    this.router.navigate(['/payroll/operations'], {
      state: { tab: 'configure', userId: wallet.userId, monthlySalary: this.monthlySalaryFor(wallet.userId) }
    });
    this.closeModal();
  }

  goDaily(wallet: WalletResponse) {
    this.router.navigate(['/payroll/operations'], {
      state: { tab: 'daily', userId: wallet.userId }
    });
    this.closeModal();
  }

  goPayment(wallet: WalletResponse) {
    this.router.navigate(['/payroll/operations'], {
      state: { tab: 'payment', userId: wallet.userId, amount: wallet.pendingBalance }
    });
    this.closeModal();
  }

  formatMoney(value: number | null | undefined) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR', minimumFractionDigits: 2 })
      .format(Number(value || 0));
  }

  getAvatarUrl(userId: string | number | null | undefined): string | null {
    if (!userId) return null;
    return \`\${this.apiUrl}/users/\${userId}/avatar?t=\${this.avatarTimestamp}\`;
  }
}
`;

const operationsTs = `import { CommonModule } from '@angular/common';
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

  selectedWallet = computed(() => {
    const userId = Number(this.paymentForm.userId || this.dailyForm.userId || this.salaryForm.userId || 0);
    return this.employeeWallets().find(w => w.userId === userId) || null;
  });

  selectedDailySalary = computed(() => {
    const userId = Number(this.dailyForm.userId || 0);
    return this.salaryConfigurations().find(c => c.userId === userId)?.dailySalary || 0;
  });

  ngOnInit() {
    const navState = this.router.getCurrentNavigation()?.extras.state;
    if (navState) {
      if (navState['tab']) this.operationTab.set(navState['tab']);
      if (navState['userId']) {
        this.salaryForm.userId = navState['userId'];
        this.dailyForm.userId = navState['userId'];
        this.paymentForm.userId = navState['userId'];
      }
      if (navState['amount']) this.paymentForm.amount = navState['amount'];
      if (navState['monthlySalary']) this.salaryForm.monthlySalary = navState['monthlySalary'];
    }
    this.loadData();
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
`;

const reportsTs = `import { CommonModule } from '@angular/common';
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
`;

const permissionsTs = `import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { PayrollService, PayrollPermissionCode, WalletResponse, PermissionResponse, UserPermissionResponse } from '../../services/payroll.service';

@Component({
  selector: 'app-payroll-permissions',
  standalone: true,
  imports: [CommonModule, FormsModule, GlassCardComponent],
  templateUrl: './permissions.html',
})
export class Permissions implements OnInit {
  payrollService = inject(PayrollService);

  employeeWallets = signal<WalletResponse[]>([]);
  availablePermissions = signal<PermissionResponse[]>([]);
  permissionAssignments = signal<UserPermissionResponse[]>([]);

  permissionSearch = signal('');
  permissionForm = { userId: 0, code: 'PAYROLL_VIEW' as PayrollPermissionCode };

  isSaving = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  permissionRows = computed(() => {
    const assigned = new Map(this.permissionAssignments().map(i => [i.userId, i]));
    this.employeeWallets().forEach(w => {
      if (!assigned.has(w.userId)) {
        assigned.set(w.userId, { userId: w.userId, employeeName: w.employeeName, email: '', permissions: [] });
      }
    });
    const s = this.permissionSearch().trim().toLowerCase();
    return Array.from(assigned.values()).filter(i =>
      !s || i.employeeName.toLowerCase().includes(s) || i.email.toLowerCase().includes(s)
    );
  });

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    forkJoin({
      employeeWallets: this.payrollService.getWallets(),
      permissions: this.payrollService.getPermissions(),
      assignments: this.payrollService.searchPermissionAssignments()
    }).subscribe({
      next: (data) => {
        this.employeeWallets.set(data.employeeWallets);
        this.availablePermissions.set(data.permissions);
        this.permissionAssignments.set(data.assignments);
        if (data.employeeWallets.length > 0 && !this.permissionForm.userId) {
          this.permissionForm.userId = data.employeeWallets[0].userId;
        }
      },
      error: () => this.errorMessage.set('Failed to load permissions data.')
    });
  }

  loadPermissionAssignments() {
    this.payrollService.searchPermissionAssignments(this.permissionSearch()).subscribe({
      next: r => this.permissionAssignments.set(r),
      error: e => this.errorMessage.set(e.error?.error || 'Unable to load payroll permissions.')
    });
  }

  assignPermission() {
    if (!this.permissionForm.userId || !this.permissionForm.code) return;
    this.isSaving.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');
    this.payrollService.assignPermission(this.permissionForm.userId, this.permissionForm.code).subscribe({
      next: () => {
        this.successMessage.set('Permission assigned.');
        this.isSaving.set(false);
        this.loadData();
      },
      error: (e) => {
        this.errorMessage.set(e.error?.error || 'Failed to assign permission.');
        this.isSaving.set(false);
      }
    });
  }

  removePermission(userId: number, code: PayrollPermissionCode) {
    this.isSaving.set(true);
    this.successMessage.set('');
    this.errorMessage.set('');
    this.payrollService.removePermission(userId, code).subscribe({
      next: () => {
        this.successMessage.set('Permission removed.');
        this.isSaving.set(false);
        this.loadData();
      },
      error: (e) => {
        this.errorMessage.set(e.error?.error || 'Failed to remove permission.');
        this.isSaving.set(false);
      }
    });
  }
}
`;

const payrollComponentTs = `import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit, inject, signal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { PayrollService } from '../services/payroll.service';
import { environment } from '../environment/environment';
import { GlassCardComponent } from '../shared/components/glass-card/glass-card.component';

interface NavEntry { route: string; label: string; icon: string; managerOnly: boolean; reportOnly?: boolean }

@Component({
  selector: 'app-payroll',
  standalone: true,
  imports: [CommonModule, RouterModule, GlassCardComponent],
  templateUrl: './payroll.component.html',
  styleUrl: './payroll.component.css'
})
export class PayrollComponent implements OnInit {
  router      = inject(Router);
  authService = inject(AuthService);
  payrollService = inject(PayrollService);

  isProfileOpen = false;
  apiUrl = environment.apiUrl;

  userProfile: any = null;
  userRole: string | null = null;
  userEmail: string | null = null;
  avatarTimestamp: number = Date.now();
  userFullName = signal('Employee');

  permissions = signal<string[]>([]);
  isLoading = signal(true);
  errorMessage = signal('');

  readonly allNavItems: NavEntry[] = [
    { route: 'overview',    label: 'My Payroll',  icon: 'wallet',   managerOnly: false },
    { route: 'employees',   label: 'Employees',   icon: 'users',    managerOnly: true  },
    { route: 'operations',  label: 'Operations',  icon: 'cog',      managerOnly: true  },
    { route: 'reports',     label: 'Reports',     icon: 'chart',    managerOnly: true, reportOnly: true },
    { route: 'permissions', label: 'Access',      icon: 'key',      managerOnly: true  },
  ];

  get visibleNavItems(): NavEntry[] {
    return this.allNavItems.filter(item => {
      if (item.reportOnly) return this.canViewReports();
      if (item.managerOnly) return this.canManagePayroll();
      return true;
    });
  }

  canViewReports() {
    return this.permissions().includes('PAYROLL_REPORT_VIEW') || this.permissions().includes('PAYROLL_MANAGER');
  }

  canManagePayroll() {
    return this.permissions().includes('PAYROLL_MANAGER');
  }

  get activeRoute(): string {
    const segments = this.router.url.split('/');
    return segments[segments.length - 1] || 'overview';
  }

  navigate(route: string) {
    this.router.navigate(['/payroll', route]);
  }

  toggleProfile() { this.isProfileOpen = !this.isProfileOpen; }

  logout() { this.authService.logout(); }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (this.isProfileOpen && !(event.target as HTMLElement).closest('.profile-dropdown-container')) {
      this.isProfileOpen = false;
    }
  }

  ngOnInit() {
    this.userFullName.set(this.authService.getUserFullName() || 'Employee');
    const stored = localStorage.getItem('loginTimestamp');
    this.avatarTimestamp = stored ? parseInt(stored) : Date.now();
    this.userRole    = this.authService.getUserRole();
    this.userEmail   = this.authService.getUserEmail();
    this.userProfile = this.authService.getUser();

    this.payrollService.getMyPermissions().subscribe({
      next: (res) => {
        this.permissions.set(res.permissions || []);
        if (res.employeeName) this.userFullName.set(res.employeeName);
        this.isLoading.set(false);
      },
      error: () => {
        this.errorMessage.set('Payroll permissions could not be loaded.');
        this.isLoading.set(false);
      }
    });
  }

  getAvatarUrl(userId: string | number | null | undefined): string | null {
    if (!userId) return null;
    return \`\${this.apiUrl}/users/\${userId}/avatar?t=\${this.avatarTimestamp}\`;
  }

  getInitials(): string {
    const name = this.userProfile?.fullName || this.userFullName() || 'U';
    if (name.includes(' ')) {
      const parts = name.split(' ');
      if (parts.length > 1) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }
}
`;

const guardTs = `import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PayrollService } from '../services/payroll.service';
import { map, catchError } from 'rxjs/operators';
import { of } from 'rxjs';

export const payrollManagerGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(PayrollService).getMyPermissions().pipe(
    map(res => {
      if (res.permissions && res.permissions.includes('PAYROLL_MANAGER')) return true;
      router.navigate(['/payroll/overview']);
      return false;
    }),
    catchError(() => {
      router.navigate(['/payroll/overview']);
      return of(false);
    })
  );
};

export const payrollReportGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(PayrollService).getMyPermissions().pipe(
    map(res => {
      if (res.permissions && (res.permissions.includes('PAYROLL_REPORT_VIEW') || res.permissions.includes('PAYROLL_MANAGER'))) return true;
      router.navigate(['/payroll/overview']);
      return false;
    }),
    catchError(() => {
      router.navigate(['/payroll/overview']);
      return of(false);
    })
  );
};
`;

const pDir = 'src/app/payroll';

fs.writeFileSync(path.join(pDir, 'overview/overview.ts'), overviewTs);
fs.writeFileSync(path.join(pDir, 'employees/employees.ts'), employeesTs);
fs.writeFileSync(path.join(pDir, 'operations/operations.ts'), operationsTs);
fs.writeFileSync(path.join(pDir, 'reports/reports.ts'), reportsTs);
fs.writeFileSync(path.join(pDir, 'permissions/permissions.ts'), permissionsTs);
fs.writeFileSync(path.join(pDir, 'payroll.component.ts'), payrollComponentTs);
fs.writeFileSync(path.join(pDir, 'payroll.guard.ts'), guardTs);

// 1. Remove state. from HTML files
const htmlFiles = [
  'overview/overview.html',
  'employees/employees.html',
  'operations/operations.html',
  'reports/reports.html',
  'permissions/permissions.html',
  'payroll.component.html'
];

htmlFiles.forEach(file => {
  const fp = path.join(pDir, file);
  if (fs.existsSync(fp)) {
    let content = fs.readFileSync(fp, 'utf8');
    content = content.replace(/state\./g, '');
    fs.writeFileSync(fp, content);
  }
});

const messageBanner = `
  <!-- Error -->
  <app-glass-card *ngIf="errorMessage()" customClass="p-5 mb-6 border-red-300/30">
    <p class="text-red-700 font-bold">{{ errorMessage() }}</p>
  </app-glass-card>

  <!-- Success -->
  <app-glass-card *ngIf="successMessage()" customClass="p-5 mb-6 border-emerald-300/30">
    <p class="text-emerald-700 font-bold">{{ successMessage() }}</p>
  </app-glass-card>
`;

['operations/operations.html', 'permissions/permissions.html', 'reports/reports.html', 'employees/employees.html'].forEach(f => {
  const fp = path.join(pDir, f);
  if (fs.existsSync(fp)) {
    let content = fs.readFileSync(fp, 'utf8');
    if (!content.includes('errorMessage()')) {
      content = messageBanner + content;
      fs.writeFileSync(fp, content);
    }
  }
});

let shellHtml = fs.readFileSync(path.join(pDir, 'payroll.component.html'), 'utf8');
shellHtml = shellHtml.replace(/<!-- Success -->[\s\S]*?<\/app-glass-card>/, '');
fs.writeFileSync(path.join(pDir, 'payroll.component.html'), shellHtml);

const stateServicePath = path.join(pDir, 'payroll-state.service.ts');
if (fs.existsSync(stateServicePath)) {
  fs.unlinkSync(stateServicePath);
}

console.log('Refactor complete!');
