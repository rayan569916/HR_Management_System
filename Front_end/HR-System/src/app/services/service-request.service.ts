import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environment/environment';
import { Observable, of } from 'rxjs';

export interface ServiceRequest {
  id: number;
  title: string;
  description: string;
  requesterName: string | null;
  assignee: string | null;
  department: string | null;
  priority: string;
  status: string;
  dueDate: string | null;
  createdAt: string;
  requestComments?: RequestComment[];
  taskProgress?: TaskProgress[];
}

export interface RequestComment {
  id: number;
  userName: string;
  comment: string;
  createdAt: string;
  attachmentFileName?: string | null;
  attachmentUrl?: string | null;
}

export interface TaskProgress {
  id: number;
  updatedBy: string;
  progressNote: string;
  createdAt: string;
}

export interface User{
  id: number;
  name: string;
  role: string;
  department: string;
  departmentId?: number | null;
  email: string;
  positionDescription?: string | null;
  profilePicture?: string | null;
}

export interface MyRequest {
  id: number;
  title: string;
  description: string;
  assignee: string | null;
  assigneeId: number | null;
  department: string | null;
  priority: string;
  dueDate: string | null;
  status: string;
  createdAt: string;
  requestComments?: RequestComment[];
  taskProgress?: TaskProgress[];
}

export interface HistoryRequest {
  id: number;
  title: string;
  description: string;
  assignee: string | null;
  assigneeId: number | null;
  requesterName: string | null;
  requesterId: number | null;
  department: string | null;
  priority: string;
  dueDate: string | null;
  status: string;
  createdAt: string;
  requestComments?: RequestComment[];
  taskProgress?: TaskProgress[];
  rejectable?: boolean;
}

export interface SystemBanner {
  id: number;
  title: string;
  message: string;
  isActive: boolean;
  targetAudience?: 'ALL' | 'INDIVIDUAL';
  targetUserIds?: number[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ApprovalStats {
  pendingCount: number;
  approvedToday: number;
  totalReviewed: number;
}

export interface DashboardStatsDto {
  totalRequests: number;
  totalInprogressBasedDepartment: number;
  totalRequestByMe: number;
  totalAssignedToMe: number;
  totalApprovedRequestByMe: number;
  totalApprovedAssignedToMe: number;
  totalInprogressAssignedToMe: number;
  totalInprogressRequestByMe: number;
  totalCompletedAssignedToMe: number;
  totalCompletedRequestToMe: number;
  totalUserCompletedWaitingRequesterApprovalRequestByMe: number;
  totalUserCompletedWaitingRequesterApprovalAssignedToMe: number;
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

  getMyRequests(params: any = {}): Observable<{content: MyRequest[], totalPages: number, totalElements: number}> {
    if (!isPlatformBrowser(this.platformId)) return of({content: [], totalPages: 0, totalElements: 0});
    return this.http.get<{content: MyRequest[], totalPages: number, totalElements: number}>(`${this.BaseUrl}/my`, { params });
  }

  getTotalTasks(role: string): Observable<DashboardStatsDto> {
    if (!isPlatformBrowser(this.platformId)) return of({} as DashboardStatsDto);
    return this.http.get<DashboardStatsDto>(`${this.BaseUrl}/${role}/total-tasks`);
  }

  getPendingApprovals(role: string, params: any = {}): Observable<{content: HistoryRequest[], totalPages: number, totalElements: number}> {
    if (!isPlatformBrowser(this.platformId)) return of({content: [], totalPages: 0, totalElements: 0});
    return this.http.get<{content: HistoryRequest[], totalPages: number, totalElements: number}>(`${this.BaseUrl}/approvals/${role}`, { params });
  }

  getApprovalStats(role: string): Observable<ApprovalStats> {
    if (!isPlatformBrowser(this.platformId)) return of({ pendingCount: 0, approvedToday: 0, totalReviewed: 0 });
    return this.http.get<ApprovalStats>(`${this.BaseUrl}/approvals/${role}/stats`);
  }

  getApprovalHistory(role: string, params: any = {}): Observable<{content: HistoryRequest[], totalPages: number, totalElements: number}> {
    if (!isPlatformBrowser(this.platformId)) return of({content: [], totalPages: 0, totalElements: 0});
    return this.http.get<{content: HistoryRequest[], totalPages: number, totalElements: number}>(`${this.BaseUrl}/approvals/${role}/history`, { params });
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

  getMyTasks(params?: any): Observable<{content: HistoryRequest[], totalPages: number, totalElements: number}> {
    if (!isPlatformBrowser(this.platformId)) return of({content: [], totalPages: 0, totalElements: 0});
    return this.http.get<{content: HistoryRequest[], totalPages: number, totalElements: number}>(`${this.BaseUrl}/tasks/my`, { params });
  }

  startTask(id: number, note?: string): Observable<any> {
    return this.http.post(`${this.BaseUrl}/tasks/${id}/start`, note ? { note } : {});
  }

  updateTaskProgress(id: number, note: string): Observable<any> {
    return this.http.post(`${this.BaseUrl}/tasks/${id}/progress`, { note });
  }

  completeTask(id: number, note?: string): Observable<any> {
    return this.http.post(`${this.BaseUrl}/tasks/${id}/complete`, note ? { note } : {});
  }

  confirmCompletion(id: number, feedback: string): Observable<any> {
    return this.http.post(`${this.BaseUrl}/${id}/confirm`, { feedback });
  }

  reopenRequest(id: number, reason: string): Observable<any> {
    return this.http.post(`${this.BaseUrl}/${id}/reopen`, { reason });
  }

  deleteRequest(id: number, reason: string): Observable<any> {
    return this.http.post(`${this.BaseUrl}/${id}/delete`, { reason });
  }

  getAllUsers(): Observable<any> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get(`${environment.apiUrl}/all-users/users`);
  }

  getAllDepartments(): Observable<any> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get(`${environment.apiUrl}/all-users/alldepartments`);
  }

  // --- System Banners ---

  getActiveBanners(userEmail?: string): Observable<SystemBanner[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    const params: any = {};
    if (userEmail != null) params.userEmail = userEmail;
    return this.http.get<SystemBanner[]>(`${this.BaseUrl}/banners/active`, { params });
  }

  getAllBanners(): Observable<SystemBanner[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<SystemBanner[]>(`${this.BaseUrl}/banners`);
  }

  createBanner(banner: Partial<SystemBanner>): Observable<SystemBanner> {
    return this.http.post<SystemBanner>(`${this.BaseUrl}/banners`, banner);
  }

  updateBanner(id: number, banner: Partial<SystemBanner>): Observable<SystemBanner> {
    return this.http.put<SystemBanner>(`${this.BaseUrl}/banners/${id}`, banner);
  }

  deleteBanner(id: number): Observable<any> {
    return this.http.delete(`${this.BaseUrl}/banners/${id}`);
  }

  // --- Chat / Comments ---

  getComments(requestId: number): Observable<RequestComment[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<RequestComment[]>(`${this.BaseUrl}/${requestId}/comments`);
  }

  addComment(requestId: number, comment: string, file?: File | null): Observable<any> {
    const formData = new FormData();
    if (comment?.trim()) formData.append('comment', comment.trim());
    if (file) formData.append('file', file, file.name);
    return this.http.post(`${this.BaseUrl}/${requestId}/comment`, formData);
  }

  /**
   * Downloads a chat attachment via HttpClient so the JWT token is
   * automatically included (via the auth interceptor).
   * Returns an observable that resolves to a Blob.
   */
  downloadAttachment(attachmentUrl: string): Observable<Blob> {
    const fullUrl = attachmentUrl.startsWith('http')
      ? attachmentUrl
      : environment.apiUrl + attachmentUrl;
    return this.http.get(fullUrl, { responseType: 'blob' });
  }
}
