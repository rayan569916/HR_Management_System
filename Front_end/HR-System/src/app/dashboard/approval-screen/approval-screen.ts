import { Component, inject, signal } from '@angular/core';
import { ManagerApprovalsComponent } from '../approvals/manager/manager-approvals.component';
import { AdminApprovalsComponent } from '../approvals/admin/admin-approvals.component';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-approval-screen',
  imports: [AdminApprovalsComponent, ManagerApprovalsComponent],
  templateUrl: './approval-screen.html',
  styleUrl: './approval-screen.css',
})
export class ApprovalScreen {

  authService = inject(AuthService);
  activeTab = signal<'department' | 'admin'>(
    this.authService.getUserRole() === 'ADMINISTRATOR'
      ? 'admin'
      : 'department'
  );
  UserRole = signal<string>(this.authService.getUserRole()!);
}
