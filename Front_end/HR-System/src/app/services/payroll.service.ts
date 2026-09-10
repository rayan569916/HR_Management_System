import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { environment } from '../environment/environment';

export type PayrollPermissionCode =
  | 'PAYROLL_VIEW'
  | 'PAYROLL_MANAGER'
  | 'PAYROLL_REPORT_VIEW'
  | 'PAYROLL_EXPORT'
  | 'CAREER_MANAGEMENT'
  | 'CAREER_FOLDER_MANAGEMENT'
  | 'USER_MANAGEMENT'
  | 'DAILY_REPORTS_MANAGEMENT'
  | 'AGREEMENT_VIEW'
  | 'AGREEMENT_DELETE';

export type PayrollTransactionType =
  | 'DAILY_SALARY'
  | 'BONUS'
  | 'COMMISSION'
  | 'DEDUCTION'
  | 'SALARY_PAYMENT';

export interface WalletResponse {
  userId: number;
  employeeName: string;
  pendingBalance: number;
  paidBalance: number;
  bonusTotal: number;
  commissionTotal: number;
  deductionTotal: number;
  updatedAt: string | null;
  entryTime?: string;
  exitTime?: string;
  workingHours?: number;
}

export interface PayrollTransactionResponse {
  id: number;
  userId: number;
  employeeName: string;
  transactionType: PayrollTransactionType;
  amount: number;
  reason: string | null;
  remarks: string | null;
  paymentMethod: string | null;
  referenceNumber: string | null;
  transactionDate: string;
  createdAt: string;
}

export interface UserPermissionResponse {
  userId: number;
  employeeName: string;
  email: string;
  permissions: PayrollPermissionCode[];
}

export interface SalaryConfigurationResponse {
  id: number;
  userId: number;
  employeeName: string;
  monthlySalary: number;
  dailySalary: number;
  effectiveDate: string;
  active: boolean;
  entryTime: string;
  exitTime: string;
  workingHours: number;
}

export interface PayrollReportResponse {
  from: string;
  to: string;
  dailySalaryTotal: number;
  bonusTotal: number;
  commissionTotal: number;
  deductionTotal: number;
  salaryPaymentTotal: number;
  netAccruedTotal: number;
}

export interface PermissionResponse {
  id: number;
  code: PayrollPermissionCode;
  description: string;
}

export interface SalaryConfigurationRequest {
  userId: number;
  monthlySalary: number;
  effectiveDate?: string;
  entryTime?: string;
  exitTime?: string;
  workingHours?: number;
}

export interface DailySalaryEntryRequest {
  userId: number;
  date?: string;
  bonus?: number | null;
  bonusReason?: string;
  commission?: number | null;
  commissionReason?: string;
  deduction?: number | null;
  deductionReason?: string;
  remarks?: string;
}

export interface PayrollTransactionRequest {
  userId: number;
  transactionType: Exclude<PayrollTransactionType, 'SALARY_PAYMENT'>;
  amount: number;
  reason?: string;
  remarks?: string;
  transactionDate?: string;
}

export interface SalaryPaymentRequest {
  userId: number;
  amount: number;
  paymentMethod: 'Cash' | 'Bank Transfer' | string;
  referenceNumber?: string;
  remarks?: string;
}

@Injectable({
  providedIn: 'root'
})
export class PayrollService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);
  private apiUrl = environment.apiUrl + '/payroll';

  getMyPermissions(): Observable<UserPermissionResponse> {
    if (!isPlatformBrowser(this.platformId)) {
      return of({ userId: 0, employeeName: '', email: '', permissions: [] });
    }
    return this.http.get<UserPermissionResponse>(`${this.apiUrl}/permissions/me`);
  }

  getMyWallet(): Observable<WalletResponse> {
    if (!isPlatformBrowser(this.platformId)) return of(this.emptyWallet());
    return this.http.get<WalletResponse>(`${this.apiUrl}/wallets/me`);
  }

  getWallets(): Observable<WalletResponse[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<WalletResponse[]>(`${this.apiUrl}/wallets`);
  }

  getMyTransactions(): Observable<PayrollTransactionResponse[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<PayrollTransactionResponse[]>(`${this.apiUrl}/transactions/me`);
  }

  getUserTransactions(userId: number): Observable<PayrollTransactionResponse[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<PayrollTransactionResponse[]>(`${this.apiUrl}/transactions/user/${userId}`);
  }

  getSalaryConfigurations(): Observable<SalaryConfigurationResponse[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<SalaryConfigurationResponse[]>(`${this.apiUrl}/configurations`);
  }

  configureSalary(request: SalaryConfigurationRequest): Observable<SalaryConfigurationResponse> {
    if (!isPlatformBrowser(this.platformId)) return of({ id: 0, userId: request.userId, employeeName: '', monthlySalary: request.monthlySalary, dailySalary: request.monthlySalary / 30, effectiveDate: request.effectiveDate || '', active: true, entryTime: request.entryTime || '', exitTime: request.exitTime || '', workingHours: request.workingHours || 0 });
    return this.http.post<SalaryConfigurationResponse>(`${this.apiUrl}/configurations`, request);
  }

  submitDailySalaryEntry(request: DailySalaryEntryRequest): Observable<PayrollTransactionResponse[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.post<PayrollTransactionResponse[]>(`${this.apiUrl}/transactions/daily`, request);
  }

  addTransaction(request: PayrollTransactionRequest): Observable<PayrollTransactionResponse> {
    if (!isPlatformBrowser(this.platformId)) return of({ id: 0, userId: request.userId, employeeName: '', transactionType: request.transactionType, amount: request.amount, reason: request.reason || null, remarks: request.remarks || null, paymentMethod: null, referenceNumber: null, transactionDate: request.transactionDate || '', createdAt: '' });
    return this.http.post<PayrollTransactionResponse>(`${this.apiUrl}/transactions`, request);
  }

  processPayment(request: SalaryPaymentRequest): Observable<PayrollTransactionResponse> {
    if (!isPlatformBrowser(this.platformId)) return of({ id: 0, userId: request.userId, employeeName: '', transactionType: 'SALARY_PAYMENT', amount: request.amount, reason: 'Salary payment', remarks: request.remarks || null, paymentMethod: request.paymentMethod, referenceNumber: request.referenceNumber || null, transactionDate: '', createdAt: '' });
    return this.http.post<PayrollTransactionResponse>(`${this.apiUrl}/payments`, request);
  }

  getPermissions(): Observable<PermissionResponse[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<PermissionResponse[]>(`${this.apiUrl}/permissions`);
  }

  searchPermissionAssignments(search = ''): Observable<UserPermissionResponse[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    const params = search ? new HttpParams().set('search', search) : undefined;
    return this.http.get<UserPermissionResponse[]>(`${this.apiUrl}/permissions/assignments`, { params });
  }

  assignPermission(userId: number, code: PayrollPermissionCode): Observable<UserPermissionResponse> {
    if (!isPlatformBrowser(this.platformId)) return of({ userId, employeeName: '', email: '', permissions: [code] });
    return this.http.post<UserPermissionResponse>(`${this.apiUrl}/permissions/assignments`, { userId, code });
  }

  removePermission(userId: number, code: PayrollPermissionCode): Observable<UserPermissionResponse> {
    if (!isPlatformBrowser(this.platformId)) return of({ userId, employeeName: '', email: '', permissions: [] });
    return this.http.delete<UserPermissionResponse>(`${this.apiUrl}/permissions/assignments/${userId}/${code}`);
  }

  getReport(from?: string, to?: string): Observable<PayrollReportResponse> {
    if (!isPlatformBrowser(this.platformId)) return of(this.emptyReport());
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<PayrollReportResponse>(`${this.apiUrl}/reports`, { params });
  }

  private emptyWallet(): WalletResponse {
    return {
      userId: 0,
      employeeName: '',
      pendingBalance: 0,
      paidBalance: 0,
      bonusTotal: 0,
      commissionTotal: 0,
      deductionTotal: 0,
      updatedAt: null
    };
  }

  private emptyReport(): PayrollReportResponse {
    return {
      from: '',
      to: '',
      dailySalaryTotal: 0,
      bonusTotal: 0,
      commissionTotal: 0,
      deductionTotal: 0,
      salaryPaymentTotal: 0,
      netAccruedTotal: 0
    };
  }
}
