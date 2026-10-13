import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environment/environment';

export interface AdminImage {
  id: number;
  title: string;
  description: string;
  category: string;
  fileName: string;
  publicUrl: string;
  thumbnailUrl: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
}

@Injectable({
  providedIn: 'root'
})
export class AdminGalleryService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/admin/gallery`;

  getAll(): Observable<AdminImage[]> {
    return this.http.get<AdminImage[]>(this.baseUrl);
  }

  upload(file: File, title: string, description?: string, category?: string): Observable<AdminImage> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    if (description) formData.append('description', description);
    if (category) formData.append('category', category);

    return this.http.post<AdminImage>(this.baseUrl, formData);
  }

  update(id: number, data: { title?: string; description?: string; category?: string; isActive?: boolean }): Observable<AdminImage> {
    return this.http.put<AdminImage>(`${this.baseUrl}/${id}`, data);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  reorder(items: { id: number; order: number }[]): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/reorder`, { items });
  }
}
