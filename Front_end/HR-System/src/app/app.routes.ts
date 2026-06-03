import { Routes } from '@angular/router';
import { SignUp } from './auth/sign-up/sign-up';
import { Login } from './auth/login/login';
import { VerifyOtp } from './auth/verify-otp/verify-otp';
import { authGuard, redirectIfLoggedInGuard, roleGuard } from './auth.guard';
import { payrollManagerGuard, payrollReportGuard } from './payroll/payroll.guard';

export const routes: Routes = [
    { path: 'signup', component: SignUp, canActivate: [redirectIfLoggedInGuard] },
    { path: 'login', component: Login, canActivate: [redirectIfLoggedInGuard] },
    { path: 'verify-otp', component: VerifyOtp, canActivate: [redirectIfLoggedInGuard] },
    { path: 'portal', loadComponent: () => import('./portal/portal.component').then(m => m.PortalComponent), canActivate: [authGuard] },
    { path: 'payroll',
      loadComponent: () => import('./payroll/payroll.component').then(m => m.PayrollComponent),
      canActivate: [authGuard],
      children: [
        { path: '', redirectTo: 'overview', pathMatch: 'full' },
        { path: 'overview',
          loadComponent: () => import('./payroll/overview/overview').then(c => c.Overview) },
        { path: 'employees',
          loadComponent: () => import('./payroll/employees/employees').then(c => c.Employees),
          canActivate: [payrollManagerGuard] },
        { path: 'operations',
          loadComponent: () => import('./payroll/operations/operations').then(c => c.Operations),
          canActivate: [payrollManagerGuard] },
        { path: 'reports',
          loadComponent: () => import('./payroll/reports/reports').then(c => c.Reports),
          canActivate: [payrollReportGuard] },
        { path: 'permissions',
          loadComponent: () => import('./payroll/permissions/permissions').then(c => c.Permissions),
          canActivate: [payrollManagerGuard] },
      ]
    },
    { path: 'agreements', loadComponent: () => import('./agreements/overview/overview').then(m => m.Overview), canActivate: [authGuard],
        children:[
            {path: '', redirectTo: 'overview', pathMatch: 'full'},
            
        ]
     },
    { path: 'dashboard', loadComponent: () => import('./dashboard/overview/overview').then(m => m.Overview), canActivate: [authGuard],
        children:[{
            path: '',
            redirectTo: 'home',
            pathMatch: 'full'
        },
        { path: 'home', loadComponent: () => import('./dashboard/home/home.component').then(c => c.HomeComponent) },
        { path: 'profile', loadComponent: () => import('./dashboard/profile/profile.component').then(c => c.ProfileComponent) },
        { path: 'requests/create', loadComponent: () => import('./dashboard/requests/create/create.component').then(c => c.CreateRequestComponent) },
        { path: 'requests/my-requests', loadComponent: () => import('./dashboard/requests/list/list.component').then(c => c.ListRequestsComponent) },
        // { path: 'approvals/department', loadComponent: () => import('./dashboard/approvals/manager/manager-approvals.component').then(c => c.ManagerApprovalsComponent) },
        // { path: 'approvals/admin', loadComponent: () => import('./dashboard/approvals/admin/admin-approvals.component').then(c => c.AdminApprovalsComponent) },
        { path: 'tasks/my-tasks', loadComponent: () => import('./dashboard/tasks/my-tasks/my-tasks.component').then(c => c.MyTasksComponent) },
        { path: 'notifications', loadComponent: () => import('./dashboard/notifications/notifications.component').then(c => c.NotificationsComponent) },
        { path: 'admin', loadComponent: () => import('./dashboard/admin/admin').then(c => c.Admin), canActivate: [roleGuard], data: { expectedRoles: ['SUPER_ADMIN', 'ADMINISTRATOR'] } },
        { path: 'approval-screen', loadComponent: () => import('./dashboard/approval-screen/approval-screen').then(c => c.ApprovalScreen), canActivate: [roleGuard], data: { expectedRoles: ['DEPARTMENT_MANAGER', 'SUPER_ADMIN', 'ADMINISTRATOR'] } },
        { path: 'reports/create', loadComponent: () => import('./dashboard/reports/create/create.component').then(c => c.CreateReportComponent) },
        { path: 'reports/user/:userId', loadComponent: () => import('./dashboard/reports/list/list.component').then(c => c.ListReportsComponent) },
        ]
     },
    { path: '', redirectTo: 'login', pathMatch: 'full' }
];
