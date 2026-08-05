import { CommonModule } from '@angular/common';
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
