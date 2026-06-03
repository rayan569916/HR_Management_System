import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { PayrollService, PayrollPermissionCode, WalletResponse, PermissionResponse, UserPermissionResponse } from '../../services/payroll.service';
import { environment } from '../../environment/environment';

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
  apiUrl = environment.apiUrl;
  avatarTimestamp = Date.now();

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
  getAvatarUrl(userId: string | number | null | undefined): string | null {
    if (!userId) return null;
    return `${this.apiUrl}/users/${userId}/avatar?t=${this.avatarTimestamp}`;
  }
}
