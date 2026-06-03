import { CommonModule } from '@angular/common';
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
    return `${this.apiUrl}/users/${userId}/avatar?t=${this.avatarTimestamp}`;
  }
}
