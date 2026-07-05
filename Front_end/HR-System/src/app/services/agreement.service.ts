import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../environment/environment";



@Injectable({
    providedIn: 'root'
})
export class AgreementService {
    http=inject(HttpClient)
    apiUrl = environment.apiUrl;

    getAgreementCategory():Observable<any>{
        return this.http.get(`${this.apiUrl}/agreements/categories`)
    }

    createCategory(category: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/agreements/categories`, category, { responseType: 'text' });
    }

    updateCategory(categoryId: number, category: any): Observable<any> {
        return this.http.put(`${this.apiUrl}/agreements/categories/${categoryId}`, category, { responseType: 'text' });
    }

    getCategoryById(categoryId: number): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/agreements/categories/${categoryId}`);
    }

    deleteCategory(categoryId: number): Observable<any> {
        return this.http.delete(`${this.apiUrl}/agreements/categories/${categoryId}`, { responseType: 'text' });
    }

    deactivateCategory(categoryId: number): Observable<any> {
        return this.http.put(`${this.apiUrl}/agreements/categories/${categoryId}/deactivate`, {}, { responseType: 'text' });
    }

    activateCategory(categoryId: number): Observable<any> {
        return this.http.put(`${this.apiUrl}/agreements/categories/${categoryId}/activate`, {}, { responseType: 'text' });
    }

    // ---- Category Access ----

    grantCategoryAccess(userId: number, categoryId: number): Observable<any> {
        return this.http.post<any>(`${this.apiUrl}/agreements/categories/access/grant`, { userId, categoryId });
    }

    revokeCategoryAccess(categoryId: number, userId: number): Observable<any> {
        return this.http.delete(`${this.apiUrl}/agreements/categories/${categoryId}/access/${userId}`, { responseType: 'text' });
    }

    getCategoryAccess(categoryId: number): Observable<any[]> {
        return this.http.get<any[]>(`${this.apiUrl}/agreements/categories/${categoryId}/access`);
    }

    getUserCategoryAccess(userId: number): Observable<any[]> {
        return this.http.get<any[]>(`${this.apiUrl}/agreements/categories/access/user/${userId}`);
    }

    getAllCategoryAccess(): Observable<any[]> {
        return this.http.get<any[]>(`${this.apiUrl}/agreements/categories/access/all`);
    }

    getMyAccessibleCategoryIds(): Observable<number[]> {
        return this.http.get<number[]>(`${this.apiUrl}/agreements/categories/access/me`);
    }

}