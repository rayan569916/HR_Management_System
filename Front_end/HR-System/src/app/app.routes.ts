import { Routes } from '@angular/router';
import { SignUp } from './auth/sign-up/sign-up';
import { Login } from './auth/login/login';
import { VerifyOtp } from './auth/verify-otp/verify-otp';
import { authGuard, redirectIfLoggedInGuard, roleGuard } from './auth.guard';
import { payrollManagerGuard, payrollReportGuard } from './payroll/payroll.guard';
import { careerManagementGuard } from './careers/careers.guard';
import { userManagementGuard } from './dashboard/admin/user.management.guard';
import { DraftDiscardGuard } from './agreements/fill/draft-discard.guard';

export const routes: Routes = [
  { path: 'signup', component: SignUp, canActivate: [redirectIfLoggedInGuard] },
  { path: 'login', component: Login, canActivate: [redirectIfLoggedInGuard] },
  { path: 'verify-otp', component: VerifyOtp, canActivate: [redirectIfLoggedInGuard] },
  { path: 'landing', loadComponent: () => import('./landing.page/landing.page').then(m => m.LandingPageComponent) },
  // { 
  //   path: 'public-services', 
  //   children: [
  //     { path: '', loadComponent: () => import('./agreements/guest-services/guest-services').then(m => m.GuestServicesComponent) },
  //     { path: ':id/fill', loadComponent: () => import('./agreements/guest-form/guest-form').then(m => m.GuestFormComponent) },
  //     { path: 'track/:ticketId', loadComponent: () => import('./agreements/guest-track/guest-track').then(m => m.GuestTrackComponent) },
  //     { path: 'payment-callback', loadComponent: () => import('./agreements/guest-services/payment-callback.component').then(m => m.PaymentCallbackComponent) },
  //     { path: 'pay/:ticketId', loadComponent: () => import('./agreements/guest-services/payment-callback.component').then(m => m.PaymentCallbackComponent) },
  //   ] 
  // },
  { path: 'portal', loadComponent: () => import('./portal/portal.component').then(m => m.PortalComponent), canActivate: [authGuard] },
  {path: 'profile', loadComponent: () => import('./dashboard/profile/profile.component').then(c => c.ProfileComponent), canActivate: [authGuard] },
  {
    path: 'admin-portal',
    loadComponent: () => import('./admin.screen/admin.screen').then(m => m.AdminScreen),
    canActivate: [roleGuard],
    data: { expectedRoles: ['SUPER_ADMIN', 'ADMINISTRATOR'] },
    children: [
      { path: '', redirectTo: 'permissions', pathMatch: 'full' },
      // User management dashboard
      // {
      //   path: 'admin',
      //   loadComponent: () => import('./dashboard/admin/admin').then(c => c.Admin),
      //   canActivate: [roleGuard],
      //   data: { expectedRoles: ['SUPER_ADMIN', 'ADMINISTRATOR', 'DEPARTMENT_MANAGER'] }
      // },
      // Permissions management
      { path: 'permissions', loadComponent: () => import('./payroll/permissions/permissions').then(c => c.Permissions) },
      // Shared sidebar links
      { path: 'profile', loadComponent: () => import('./dashboard/profile/profile.component').then(c => c.ProfileComponent) },
      { path: 'tasks/my-tasks', loadComponent: () => import('./dashboard/tasks/my-tasks/my-tasks.component').then(c => c.MyTasksComponent) },
      { path: 'notifications', loadComponent: () => import('./dashboard/notifications/notifications.component').then(c => c.NotificationsComponent) },
      { path: 'approval-screen', loadComponent: () => import('./dashboard/approval-screen/approval-screen').then(c => c.ApprovalScreen), canActivate: [roleGuard], data: { expectedRoles: ['DEPARTMENT_MANAGER', 'SUPER_ADMIN', 'ADMINISTRATOR'] } },
      { path: 'home', loadComponent: () => import('./dashboard/home/home.component').then(c => c.HomeComponent) },
      { path: 'admin-gallery', loadComponent: () => import('./admin-gallery/admin-gallery.component').then(c => c.AdminGalleryComponent) },
    ]
  },
  {
    path: 'payroll',
    loadComponent: () => import('./payroll/payroll.component').then(m => m.PayrollComponent),
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'overview', pathMatch: 'full' },
      {
        path: 'overview',
        loadComponent: () => import('./payroll/overview/overview').then(c => c.Overview)
      },
      {
        path: 'employees',
        loadComponent: () => import('./payroll/employees/employees').then(c => c.Employees),
        canActivate: [payrollManagerGuard]
      },
      {
        path: 'operations',
        loadComponent: () => import('./payroll/operations/operations').then(c => c.Operations),
        canActivate: [payrollManagerGuard]
      },
      {
        path: 'reports',
        loadComponent: () => import('./payroll/reports/reports').then(c => c.Reports),
        canActivate: [payrollReportGuard]
      },
      {
        path: 'permissions',
        loadComponent: () => import('./payroll/permissions/permissions').then(c => c.Permissions),
        canActivate: [payrollManagerGuard]
      },
    ]
  },
  {
    path: 'agreements', loadComponent: () => import('./agreements/overview/overview').then(m => m.Overview), canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'list', pathMatch: 'full' },
      { path: "home", loadComponent: () => import('./agreements/dashboard/dashboard').then(m => m.Dashboard) },
      { path: "list", loadComponent: () => import('./agreements/admin/list/list').then(m => m.List) },
      { path: "create", loadComponent: () => import('./agreements/admin/create/create').then(m => m.CreateAgreement) },
      { path: "fill/:id", loadComponent: () => import('./agreements/fill/fill').then(m => m.AgreementFillComponent), canDeactivate: [DraftDiscardGuard] },
      {
        path: "admin", loadComponent: () => import('./agreements/admin/admin').then(m => m.Admin),
        children: [
          { path: '', redirectTo: 'templates', pathMatch: 'full' },
          { path: 'create', loadComponent: () => import('./agreements/admin/create/create').then(m => m.CreateAgreement) },
          { path: 'templates', loadComponent: () => import('./agreements/admin/templates/templates').then(m => m.Templates) },
          { path: 'templates/:id/configure', loadComponent: () => import('./agreements/admin/template-configure/template-configure').then(m => m.TemplateConfigure) },
          { path: 'placeholders', loadComponent: () => import('./agreements/admin/placeholders/placeholders').then(m => m.Placeholders) },
          { path: 'sections', loadComponent: () => import('./agreements/admin/sections/sections').then(m => m.Sections) },
          { path: 'workflows', loadComponent: () => import('./agreements/admin/workflows/workflows').then(m => m.Workflows) },
          { path: 'list', loadComponent: () => import('./agreements/admin/list/list').then(m => m.List) },
          { path: 'lookups', loadComponent: () => import('./agreements/admin/lookups/lookups').then(m => m.Lookups) },
          { path: 'agreement-category', loadComponent: () => import('./agreements/agreement.category/agreement.category').then(m => m.AgreementCategory) },
          { path: 'category-access', loadComponent: () => import('./agreements/admin/category-access/category-access').then(m => m.CategoryAccess) },
        ]
      }
    ]
  },
  {
    path: 'dashboard', loadComponent: () => import('./dashboard/overview/overview').then(m => m.Overview), canActivate: [authGuard],
    children: [{
      path: '',
      redirectTo: 'home',
      pathMatch: 'full'
    },
    { path: 'home', loadComponent: () => import('./dashboard/home/home.component').then(c => c.HomeComponent) },
    // { path: 'profile', loadComponent: () => import('./dashboard/profile/profile.component').then(c => c.ProfileComponent) },
    { path: 'requests/create', loadComponent: () => import('./dashboard/requests/create/create.component').then(c => c.CreateRequestComponent) },
    { path: 'requests/my-requests', loadComponent: () => import('./dashboard/requests/list/list.component').then(c => c.ListRequestsComponent) },
    // { path: 'approvals/department', loadComponent: () => import('./dashboard/approvals/manager/manager-approvals.component').then(c => c.ManagerApprovalsComponent) },
    // { path: 'approvals/admin', loadComponent: () => import('./dashboard/approvals/admin/admin-approvals.component').then(c => c.AdminApprovalsComponent) },
    { path: 'tasks/my-tasks', loadComponent: () => import('./dashboard/tasks/my-tasks/my-tasks.component').then(c => c.MyTasksComponent) },
    { path: 'notifications', loadComponent: () => import('./dashboard/notifications/notifications.component').then(c => c.NotificationsComponent) },
    { path: 'admin', loadComponent: () => import('./dashboard/admin/admin').then(c => c.Admin), canActivate: [roleGuard], data: { expectedRoles: ['SUPER_ADMIN', 'ADMINISTRATOR', 'DEPARTMENT_MANAGER'] } },
    { path: 'approval-screen', loadComponent: () => import('./dashboard/approval-screen/approval-screen').then(c => c.ApprovalScreen), canActivate: [roleGuard], data: { expectedRoles: ['DEPARTMENT_MANAGER', 'SUPER_ADMIN', 'ADMINISTRATOR'] } },
    { path: 'reports/create', loadComponent: () => import('./dashboard/reports/create/create.component').then(c => c.CreateReportComponent) },
    { path: 'reports/user/:userId', loadComponent: () => import('./dashboard/reports/list/list.component').then(c => c.ListReportsComponent) },
    ]
  },
  {
    path: 'careers',
    children: [
      { path: '', redirectTo: 'form', pathMatch: 'full' },
      {
        path: 'dashboard', loadComponent: () => import('./careers/dashboard/dashboard').then(m => m.Dashboard),
        canActivate: [careerManagementGuard],
        children: [
          {
            path: 'management/:section',
            loadComponent: () => import('./careers/management/management').then(m => m.Management),
            canActivate: [careerManagementGuard]
          },
        ]
      },
      { path: 'form', loadComponent: () => import('./careers/form/form').then(m => m.Form) },
    ]
  },
  { path: 'user-management', loadComponent: () => import('./dashboard/admin/admin').then(c => c.Admin), 
    canActivate: [userManagementGuard],
    children: [
      {
        path: 'users',
        loadComponent: () => import('./dashboard/admin/users/users.component').then(c => c.UserManagementComponent),
        canActivate: [userManagementGuard]
      },
      {
        path: 'departments',
        loadComponent: () => import('./dashboard/admin/departments/departments.component').then(c => c.DepartmentManagementComponent),
        canActivate: [userManagementGuard]
      },
      {
        path: 'banners',
        loadComponent: () => import('./dashboard/admin/banners/banners.component').then(c => c.BannersAdminComponent),
        canActivate: [userManagementGuard]
      },
      { path: '', redirectTo: 'users', pathMatch: 'full' }
    ]
  },
  { path: '', redirectTo: 'landing', pathMatch: 'full' }
];

