import { Routes } from '@angular/router';
import { SignUp } from './auth/sign-up/sign-up';
import { Login } from './auth/login/login';
import { VerifyOtp } from './auth/verify-otp/verify-otp';
import path from 'path';

export const routes: Routes = [
    { path: 'signup', component: SignUp },
    { path: 'login', component: Login },
    { path: 'verify-otp', component: VerifyOtp },
    { path: 'dashboard', loadComponent: () => import('./dashboard/overview/overview').then(m => m.Overview),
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
        { path: 'admin', loadComponent: () => import('./dashboard/admin/admin').then(c => c.Admin) },
        { path: 'approval-screen', loadComponent: () => import('./dashboard/approval-screen/approval-screen').then(c => c.ApprovalScreen) },
        ]
     },
    { path: '', redirectTo: 'login', pathMatch: 'full' }
];
