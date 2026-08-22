import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { PayrollService, WalletResponse, PayrollTransactionResponse } from '../../services/payroll.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-payroll-overview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './overview.html',
  styleUrl: './overview.css'
})
export class Overview implements OnInit {



  payrollService = inject(PayrollService);
  authService = inject(AuthService);

  wallet = signal<WalletResponse | null>(null);
  transactions = signal<PayrollTransactionResponse[]>([]);
  isLoading = signal(true);
  hiddenBalances = new Set<number>();
  userFullName = signal(this.authService.getUserFullName() || 'Employee');
  isPayrollHistoryExpanded = false;

  ngOnInit() {
    this.payrollService.getMyWallet().subscribe(w => this.wallet.set(w));
    this.payrollService.getMyTransactions().subscribe(t => {
      this.transactions.set(t);
      this.isLoading.set(false);
    });
  }
  togglePayrollHistory(): void {
    this.isPayrollHistoryExpanded = !this.isPayrollHistoryExpanded;
  }

  walletStats = computed(() => {
    const w = this.wallet();
    if (!w) return [];

    return [
      {
        label: 'Pending Salary',
        value: this.formatMoney(w.pendingBalance),
        icon: 'pending',
        accent: 'yellow',
        sub: 'Awaiting payout'
      },
      {
        label: 'Paid Salary',
        value: this.formatMoney(w.paidBalance),
        icon: 'salary',
        accent: 'green',
        sub: 'Successfully paid'
      },
      {
        label: 'Bonus',
        value: this.formatMoney(w.bonusTotal),
        icon: 'bonus',
        accent: 'lime',
        sub: 'Extra earnings'
      },
      {
        label: 'Commission',
        value: this.formatMoney(w.commissionTotal),
        icon: 'commission',
        accent: 'cyan',
        sub: 'Performance'
      },
      {
        label: 'Deductions',
        value: this.formatMoney(w.deductionTotal),
        icon: 'deduction',
        accent: 'red',
        sub: 'Salary deductions'
      }
    ];
  });



  toggleBalance(userId: number): void {
    if (this.hiddenBalances.has(userId)) {
      this.hiddenBalances.delete(userId);
    } else {
      this.hiddenBalances.add(userId);
    }
  }

  isBalanceHidden(userId: number): boolean {
    return this.hiddenBalances.has(userId);
  }



  formatMoney(value: number | null | undefined) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'SAR', minimumFractionDigits: 2 })
      .format(Number(value || 0));
  }

  transactionLabel(type: string) { return type.replace(/_/g, ' '); }
}
