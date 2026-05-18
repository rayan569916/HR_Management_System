import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environment/environment';
import { Observable, of } from 'rxjs';

export interface ServiceRequest {
  id: number;
  title: string;
  assignee: string;
  department: string;
  priority: string;
  status: string;
  dueDate: string;
  createdAt: string;
}

export interface User{
  id: number;
  name: string;
  role: string;
  department: string;
  email: string;
}

export interface MyRequest {
  id: number;
  title: string;
  description: string;
  assignee: string | null;
  department: string | null;
  priority: string;
  dueDate: string | null;
  status: string;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class ServiceRequestService {
  http = inject(HttpClient);
  platformId = inject(PLATFORM_ID);
  // BaseUrl resolves to: http://localhost:9000/api/requests
  private BaseUrl = environment.apiUrl + '/requests';

  // No manual headers needed — the authInterceptor handles Authorization automatically

  createRequest(data: any): Observable<any> {
    return this.http.post(`${this.BaseUrl}`, data);
  }

  getMyRequests(): Observable<MyRequest[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<MyRequest[]>(`${this.BaseUrl}/my`);
  }

  getPendingApprovals(role: string): Observable<ServiceRequest[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<ServiceRequest[]>(`${this.BaseUrl}/approvals/${role}`);
  }

  getApprovalHistory(role: string): Observable<ServiceRequest[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<ServiceRequest[]>(`${this.BaseUrl}/approvals/${role}/history`);
  }

  approveRequest(id: number, remarks?: string): Observable<any> {
    const params: any = {};
    if (remarks) {
      params.remarks = remarks;
    }
    return this.http.post(`${this.BaseUrl}/${id}/approve`, null, { params });
  }

  rejectRequest(id: number, remarks: string): Observable<any> {
    return this.http.post(`${this.BaseUrl}/${id}/reject`, null, { params: { remarks } });
  }

  getMyTasks(): Observable<ServiceRequest[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<ServiceRequest[]>(`${this.BaseUrl}/tasks/my`);
  }

  startTask(id: number): Observable<any> {
    return this.http.post(`${this.BaseUrl}/tasks/${id}/start`, {});
  }

  updateTaskProgress(id: number, note: string): Observable<any> {
    return this.http.post(`${this.BaseUrl}/tasks/${id}/progress`, { note });
  }

  completeTask(id: number): Observable<any> {
    return this.http.post(`${this.BaseUrl}/tasks/${id}/complete`, {});
  }

  getAllUsers(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/auth/username`); 
  }

  getAllDepartments(): Observable<any> {
    return this.http.get(`${environment.apiUrl}/all-users/alldepartments`);
  }
}
