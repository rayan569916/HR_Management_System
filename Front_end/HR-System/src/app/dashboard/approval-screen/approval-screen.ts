import { Component, inject, signal } from '@angular/core';
import { ManagerApprovalsComponent } from '../approvals/manager/manager-approvals.component';
import { AdminApprovalsComponent } from '../approvals/admin/admin-approvals.component';
import { SuperAdminApprovalsComponent } from '../approvals/super-admin/super-admin';
import { HistoryComponent } from '../approvals/history/history';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-approval-screen',
  imports: [AdminApprovalsComponent, ManagerApprovalsComponent, SuperAdminApprovalsComponent, HistoryComponent],
  templateUrl: './approval-screen.html',
  styleUrl: './approval-screen.css',
})
export class ApprovalScreen {

  authService = inject(AuthService);
  activeTab = signal<'department' | 'admin' | 'super_admin' | 'history'>(
    this.authService.getUserRole() === 'SUPER_ADMIN' 
      ? 'super_admin'
      : this.authService.getUserRole() === 'ADMINISTRATOR'
        ? 'admin'
        : 'department'
  );
  UserRole = signal<string>(this.authService.getUserRole()!);
}
