import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { environment } from '../environment/environment';

export interface DailyReportRequestDto {
  justification: string;
  tasksDoneToday: string;
  planForTomorrow: string;
  helpNeeded: string;
}

export interface DailyReportResponseDto {
  id: number;
  userId: number;
  userName: string;
  reportDate: string;
  justification: string;
  tasksDoneToday: string;
  planForTomorrow: string;
  helpNeeded: string;
  activeRequestsSnapshot: string;
  createdAt: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

@Injectable({
  providedIn: 'root'
})
export class DailyReportService {
  http = inject(HttpClient);
  platformId = inject(PLATFORM_ID);
  private apiUrl = environment.apiUrl + '/reports';

  submitReport(dto: DailyReportRequestDto): Observable<DailyReportResponseDto> {
    return this.http.post<DailyReportResponseDto>(this.apiUrl, dto);
  }

  getMyReports(page: number = 0, size: number = 10, date: string = ''): Observable<PageResponse<DailyReportResponseDto>> {
    if (!isPlatformBrowser(this.platformId)) return of({ content: [], totalElements: 0, totalPages: 0, size, number: 0 });
    let params = new HttpParams().set('page', page.toString()).set('size', size.toString());
    if (date) params = params.set('date', date);
    return this.http.get<PageResponse<DailyReportResponseDto>>(`${this.apiUrl}/my-reports`, { params });
  }

  getUserReports(userId: number, page: number = 0, size: number = 10, date: string = ''): Observable<PageResponse<DailyReportResponseDto>> {
    if (!isPlatformBrowser(this.platformId)) return of({ content: [], totalElements: 0, totalPages: 0, size, number: 0 });
    let params = new HttpParams().set('page', page.toString()).set('size', size.toString());
    if (date) params = params.set('date', date);
    return this.http.get<PageResponse<DailyReportResponseDto>>(`${this.apiUrl}/user/${userId}`, { params });
  }

  checkToday(): Observable<{ submitted: boolean }> {
    if (!isPlatformBrowser(this.platformId)) return of({ submitted: true });
    return this.http.get<{ submitted: boolean }>(`${this.apiUrl}/check-today`);
  }

  updateReport(id: number, dto: DailyReportRequestDto): Observable<DailyReportResponseDto> {
    return this.http.put<DailyReportResponseDto>(`${this.apiUrl}/${id}`, dto);
  }

  getAllReports(page: number = 0, size: number = 10, date: string = ''): Observable<PageResponse<DailyReportResponseDto>> {
    if (!isPlatformBrowser(this.platformId)) return of({ content: [], totalElements: 0, totalPages: 0, size, number: 0 });
    let params = new HttpParams().set('page', page.toString()).set('size', size.toString());
    if (date) params = params.set('date', date);
    return this.http.get<PageResponse<DailyReportResponseDto>>(`${this.apiUrl}/all`, { params });
  }
}
