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
  savingKeys = signal<string[]>([]);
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

  readonly permissionStyles: Record<
    string,
    {
      bg: string;
      text: string;
      border: string;
      gradient: string;
      iconBg: string;
      shadow: string;
    }
  > = {
      // ─────────────────────────────────────
      // PAYROLL
      // ─────────────────────────────────────

      PAYROLL_VIEW: {
        bg: 'bg-blue-50/70',
        text: 'text-blue-700',
        border: 'border-blue-200',
        gradient: 'bg-gradient-to-r from-blue-400 to-cyan-500',
        iconBg: 'bg-blue-100 text-blue-600',
        shadow: 'shadow-blue-500/20',
      },

      PAYROLL_MANAGER: {
        bg: 'bg-gradient-to-br from-red-50/80 to-rose-100/70',
        text: 'text-red-700',
        border: 'border-red-200',
        gradient: 'bg-gradient-to-r from-red-500 to-rose-600',
        iconBg: 'bg-red-100 text-red-600',
        shadow: 'shadow-red-500/20',
      },

      PAYROLL_REPORT_VIEW: {
        bg: 'bg-gradient-to-br from-cyan-50/80 to-sky-100/70',
        text: 'text-cyan-700',
        border: 'border-cyan-200',
        gradient: 'bg-gradient-to-r from-cyan-500 to-sky-500',
        iconBg: 'bg-cyan-100 text-cyan-600',
        shadow: 'shadow-cyan-500/20',
      },

      PAYROLL_EXPORT: {
        bg: 'bg-gradient-to-br from-teal-50/80 to-emerald-100/70',
        text: 'text-teal-700',
        border: 'border-teal-200',
        gradient: 'bg-gradient-to-r from-teal-500 to-emerald-500',
        iconBg: 'bg-teal-100 text-teal-600',
        shadow: 'shadow-teal-500/20',
      },

      // ─────────────────────────────────────
      // AGREEMENT - CREATE
      // ─────────────────────────────────────

      AGREEMENT_CREATE: {
        bg: 'bg-gradient-to-br from-emerald-50/80 to-green-100/70',
        text: 'text-emerald-700',
        border: 'border-emerald-200',
        gradient: 'bg-gradient-to-r from-emerald-500 to-green-500',
        iconBg: 'bg-emerald-100 text-emerald-600',
        shadow: 'shadow-emerald-500/20',
      },

      // ─────────────────────────────────────
      // AGREEMENT - VIEW
      // ─────────────────────────────────────

      AGREEMENT_VIEW: {
        bg: 'bg-gradient-to-br from-blue-50/80 to-indigo-100/70',
        text: 'text-blue-700',
        border: 'border-blue-200',
        gradient: 'bg-gradient-to-r from-blue-500 to-indigo-500',
        iconBg: 'bg-blue-100 text-blue-600',
        shadow: 'shadow-blue-500/20',
      },

      // ─────────────────────────────────────
      // AGREEMENT - EDIT
      // ─────────────────────────────────────

      AGREEMENT_EDIT_USER_SECTION: {
        bg: 'bg-gradient-to-br from-violet-50/80 to-purple-100/70',
        text: 'text-violet-700',
        border: 'border-violet-200',
        gradient: 'bg-gradient-to-r from-violet-500 to-purple-600',
        iconBg: 'bg-violet-100 text-violet-600',
        shadow: 'shadow-violet-500/20',
      },

      AGREEMENT_EDIT_ADMIN_SECTION: {
        bg: 'bg-gradient-to-br from-purple-50/80 to-fuchsia-100/70',
        text: 'text-purple-700',
        border: 'border-purple-200',
        gradient: 'bg-gradient-to-r from-purple-500 to-fuchsia-500',
        iconBg: 'bg-purple-100 text-purple-600',
        shadow: 'shadow-purple-500/20',
      },

      AGREEMENT_EDIT_CEO_SECTION: {
        bg: 'bg-gradient-to-br from-fuchsia-50/80 to-pink-100/70',
        text: 'text-fuchsia-700',
        border: 'border-fuchsia-200',
        gradient: 'bg-gradient-to-r from-fuchsia-500 to-pink-500',
        iconBg: 'bg-fuchsia-100 text-fuchsia-600',
        shadow: 'shadow-fuchsia-500/20',
      },

      // ─────────────────────────────────────
      // AGREEMENT - TEMPLATE
      // ─────────────────────────────────────

      AGREEMENT_TEMPLATE_CREATE: {
        bg: 'bg-gradient-to-br from-green-50/80 to-emerald-100/70',
        text: 'text-green-700',
        border: 'border-green-200',
        gradient: 'bg-gradient-to-r from-green-500 to-emerald-500',
        iconBg: 'bg-green-100 text-green-600',
        shadow: 'shadow-green-500/20',
      },

      AGREEMENT_TEMPLATE_EDIT: {
        bg: 'bg-gradient-to-br from-purple-50/80 to-violet-100/70',
        text: 'text-purple-700',
        border: 'border-purple-200',
        gradient: 'bg-gradient-to-r from-purple-500 to-violet-500',
        iconBg: 'bg-purple-100 text-purple-600',
        shadow: 'shadow-purple-500/20',
      },

      AGREEMENT_TEMPLATE_UPLOAD: {
        bg: 'bg-gradient-to-br from-sky-50/80 to-blue-100/70',
        text: 'text-sky-700',
        border: 'border-sky-200',
        gradient: 'bg-gradient-to-r from-sky-500 to-blue-500',
        iconBg: 'bg-sky-100 text-sky-600',
        shadow: 'shadow-sky-500/20',
      },

      // ─────────────────────────────────────
      // AGREEMENT - CONFIGURATION
      // ─────────────────────────────────────

      AGREEMENT_PLACEHOLDER_MANAGE: {
        bg: 'bg-gradient-to-br from-red-50/80 to-rose-100/70',
        text: 'text-red-700',
        border: 'border-red-200',
        gradient: 'bg-gradient-to-r from-red-500 to-rose-600',
        iconBg: 'bg-red-100 text-red-600',
        shadow: 'shadow-red-500/20',
      },

      AGREEMENT_SECTION_MANAGE: {
        bg: 'bg-gradient-to-br from-red-50/80 to-orange-100/70',
        text: 'text-orange-700',
        border: 'border-orange-200',
        gradient: 'bg-gradient-to-r from-red-500 to-orange-500',
        iconBg: 'bg-orange-100 text-orange-600',
        shadow: 'shadow-orange-500/20',
      },

      AGREEMENT_WORKFLOW_MANAGE: {
        bg: 'bg-gradient-to-br from-amber-50/80 to-orange-100/70',
        text: 'text-amber-700',
        border: 'border-amber-200',
        gradient: 'bg-gradient-to-r from-amber-500 to-orange-500',
        iconBg: 'bg-amber-100 text-amber-600',
        shadow: 'shadow-amber-500/20',
      },

      // ─────────────────────────────────────
      // AGREEMENT - APPROVAL
      // ─────────────────────────────────────

      AGREEMENT_APPROVE: {
        bg: 'bg-gradient-to-br from-amber-50/80 to-yellow-100/70',
        text: 'text-amber-700',
        border: 'border-amber-200',
        gradient: 'bg-gradient-to-r from-amber-500 to-yellow-500',
        iconBg: 'bg-amber-100 text-amber-600',
        shadow: 'shadow-amber-500/20',
      },

      // ─────────────────────────────────────
      // AGREEMENT - DELETE
      // ─────────────────────────────────────

      AGREEMENT_DELETE: {
        bg: 'bg-gradient-to-br from-red-50/80 to-rose-100/70',
        text: 'text-red-700',
        border: 'border-red-200',
        gradient: 'bg-gradient-to-r from-red-500 to-rose-600',
        iconBg: 'bg-red-100 text-red-600',
        shadow: 'shadow-red-500/20',
      },

      // ─────────────────────────────────────
      // CAREER
      // ─────────────────────────────────────

      CAREER_MANAGEMENT: {
        bg: 'bg-gradient-to-br from-red-50/80 to-rose-100/70',
        text: 'text-red-700',
        border: 'border-red-200',
        gradient: 'bg-gradient-to-r from-red-500 to-rose-600',
        iconBg: 'bg-red-100 text-red-600',
        shadow: 'shadow-red-500/20',
      },

      CAREER_FOLDER_MANAGEMENT: {
        bg: 'bg-gradient-to-br from-pink-50/80 to-fuchsia-100/70',
        text: 'text-pink-700',
        border: 'border-pink-200',
        gradient: 'bg-gradient-to-r from-pink-500 to-fuchsia-500',
        iconBg: 'bg-pink-100 text-pink-600',
        shadow: 'shadow-pink-500/20',
      },
    };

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

  private cellKey(userId: number, code: string): string {
    return `${userId}:${code}`;
  }

  isCellSaving(userId: number, code: string): boolean {
    return this.savingKeys().includes(this.cellKey(userId, code));
  }

  togglePermission(row: UserPermissionResponse, code: PayrollPermissionCode) {
    const key = this.cellKey(row.userId, code);
    if (this.savingKeys().includes(key)) return; // ignore rapid double-clicks on the same cell

    const hasPermission = row.permissions.includes(code);
    this.savingKeys.set([...this.savingKeys(), key]);
    this.errorMessage.set('');

    const request = hasPermission
      ? this.payrollService.removePermission(row.userId, code)
      : this.payrollService.assignPermission(row.userId, code);

    request.subscribe({
      next: () => {
        this.successMessage.set(
          hasPermission
            ? `Revoked ${code} from ${row.employeeName}.`
            : `Granted ${code} to ${row.employeeName}.`
        );
        this.savingKeys.set(this.savingKeys().filter(k => k !== key));
        this.loadPermissionAssignments(); // lighter than loadData() — only refetches assignments
      },
      error: (e) => {
        this.errorMessage.set(e.error?.error || 'Failed to update permission.');
        this.savingKeys.set(this.savingKeys().filter(k => k !== key));
      }
    });
  }

  getPermissionStyle(code: string) {
    return (
      this.permissionStyles[code] ?? {
        bg: 'bg-gradient-to-br from-slate-50 to-slate-100',
        text: 'text-slate-700',
        border: 'border-slate-200',
        gradient: 'bg-gradient-to-r from-slate-500 to-slate-600',
        iconBg: 'bg-slate-100 text-slate-600',
        shadow: 'shadow-slate-500/20',
      }
    );
  }
}
