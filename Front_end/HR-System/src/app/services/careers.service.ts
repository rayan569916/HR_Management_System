import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../environment/environment';
import { Observable, of } from 'rxjs';

// ─── Shared DTOs ──────────────────────────────────────────────────────────────

export interface CountryDto {
  countryId: number;
  name: string;
  code: string;
  flag?: string;
}

export interface StateDto {
  stateId: number;
  name: string;
}

export interface LanguageDto {
  languageId: number;
  name: string;
}

export interface CareerPositionsDto {
  positionId: number;
  positionName: string;
  status: string;
  positionType: string;
}

export interface CareerApplicationResponse {
  id: number;
  status: string;
  message: string;
}

export interface FolderDto {
  folderName: string | null;
  folderId: number;
}

export interface CareerRemarkDto {
  id: string;
  userId: number;
  userFullName: string;
  remarks: string;
}

// ─── Management DTOs ──────────────────────────────────────────────────────────

export interface CareerApplicationManagementDto {
  id: number;
  fullName: string;
  email: string;
  phone1: string;
  country: string;
  state: string;
  realDob: string;
  legalDob: string;
  zodiacSign: string;
  salaryExpectation: number | null;
  lastSalarySar: number | null;
  yearsExperienceSaudi: number | null;
  carAvailable: string;
  carType: string;
  positionsInterestedIn: string[];
  languagesKnown: string[];
  photoPath: string | null;
  iqamaPhotoPath: string | null;
  humanVerImgPath: string | null;
  cvPath: string | null;
  status: string;
  submittedAt: string;
  folder: FolderDto | null;
  remarks: CareerRemarkDto[];
}

export interface CareerManagementDashboard {
  totalRequests: number;
  filteredRequests: number;
  totalPages?: number;
  totalElements?: number;
  applications: CareerApplicationManagementDto[];
}

export interface CountryCreateRequest { name: string; code: string; flag?: string; }
export interface StateCreateRequest { name: string; countryId: number; }
export interface LanguageCreateRequest { name: string; }
export interface PositionCreateRequest { positionName: string; status: string; positionType: string; }

export interface CareerFolderDto {
  id?: number;
  name: string;
  minimumCount?: number | null;
  priorityOrder?: number | null;
  isBin?: boolean;
  isUnassigned?: boolean;
  applicantCount?: number;
}

export interface UserWithCareerAccessDto {
  id: number;
  name: string;
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable({ providedIn: 'root' })
export class CareersService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);

  /** Base URL — routes through API Gateway to the request-service */
  private readonly base = `${environment.apiUrl}/careers`;

  // ─── Public (no auth) ───────────────────────────────────────────────────────

  getCountries(): Observable<CountryDto[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<CountryDto[]>(`${this.base}/countries`);
  }

  getStates(countryId: number): Observable<StateDto[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<StateDto[]>(`${this.base}/states`, {
      params: { countryId: countryId.toString() }
    });
  }

  getLanguages(): Observable<LanguageDto[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<LanguageDto[]>(`${this.base}/languages`);
  }

  getPositions(): Observable<CareerPositionsDto[]> {
    if (!isPlatformBrowser(this.platformId)) return of([]);
    return this.http.get<CareerPositionsDto[]>(`${this.base}/positions`);
  }

  submitApplication(formData: FormData): Observable<CareerApplicationResponse> {
    return this.http.post<CareerApplicationResponse>(`${this.base}/apply`, formData);
  }

  // ─── Management (requires CAREER_MANAGEMENT permission / auth token) ────────

  getDashboard(filters: {
    language?: string[];
    country?: string[];
    state?: string[];
    position?: string[];
    zodiacSign?: string[];
    gender?: string[];
    carAvailable?: string[];
    folderId?: number[];
    search?: string;
    sortBy?: string;
    sortDir?: string;
    page?: number;
    size?: number;
  } = {}): Observable<CareerManagementDashboard> {
    if (!isPlatformBrowser(this.platformId)) {
      return of({
        totalRequests: 0,
        filteredRequests: 0,
        applications: []
      });
    }

    let params = new HttpParams();

    /*
     * Helper for multi-value parameters.
     *
     * Example:
     * country = ['Saudi Arabia', 'India']
     *
     * produces:
     * ?country=Saudi%20Arabia&country=India
     */
    const appendArray = (
      key: string,
      values?: string[] | number[]
    ) => {
      if (!values || values.length === 0) {
        return;
      }

      values.forEach(value => {
        params = params.append(key, value.toString());
      });
    };

    appendArray('language', filters.language);
    appendArray('country', filters.country);
    appendArray('state', filters.state);
    appendArray('position', filters.position);
    appendArray('zodiacSign', filters.zodiacSign);
    appendArray('gender', filters.gender);
    appendArray('carAvailable', filters.carAvailable);
    appendArray('folderId', filters.folderId);

    if (filters.search) {
      params = params.set('search', filters.search);
    }

    if (filters.sortBy) {
      params = params.set('sortBy', filters.sortBy);
    }

    if (filters.sortDir) {
      params = params.set('sortDir', filters.sortDir);
    }

    if (filters.page !== undefined) {
      params = params.set('page', filters.page.toString());
    }

    if (filters.size !== undefined) {
      params = params.set('size', filters.size.toString());
    }

    return this.http.get<CareerManagementDashboard>(
      `${this.base}/management/dashboard`,
      { params }
    );
  }

  createCountry(req: CountryCreateRequest): Observable<CountryDto> {
    return this.http.post<CountryDto>(`${this.base}/management/countries`, req);
  }

  updateCountry(id: number, req: CountryCreateRequest): Observable<CountryDto> {
    return this.http.put<CountryDto>(`${this.base}/management/countries/${id}`, req);
  }

  createState(req: StateCreateRequest): Observable<StateDto> {
    return this.http.post<StateDto>(`${this.base}/management/states`, req);
  }

  updateState(id: number, req: StateCreateRequest): Observable<StateDto> {
    return this.http.put<StateDto>(`${this.base}/management/states/${id}`, req);
  }

  createLanguage(req: LanguageCreateRequest): Observable<LanguageDto> {
    return this.http.post<LanguageDto>(`${this.base}/management/languages`, req);
  }

  updateLanguage(id: number, req: LanguageCreateRequest): Observable<LanguageDto> {
    return this.http.put<LanguageDto>(`${this.base}/management/languages/${id}`, req);
  }

  createPosition(req: PositionCreateRequest): Observable<CareerPositionsDto> {
    return this.http.post<CareerPositionsDto>(`${this.base}/management/positions`, req);
  }

  updatePosition(id: number, req: PositionCreateRequest): Observable<CareerPositionsDto> {
    return this.http.put<CareerPositionsDto>(`${this.base}/management/positions/${id}`, req);
  }

  deleteApplication(applicationId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/management/applications/${applicationId}`);
  }

  getFolders(): Observable<CareerFolderDto[]> {
    return this.http.get<CareerFolderDto[]>(`${this.base}/management/folders`);
  }

  createFolder(req: CareerFolderDto): Observable<CareerFolderDto> {
    return this.http.post<CareerFolderDto>(`${this.base}/management/folders`, req);
  }

  updateFolder(id: number, req: CareerFolderDto): Observable<CareerFolderDto> {
    return this.http.put<CareerFolderDto>(`${this.base}/management/folders/${id}`, req);
  }

  assignToFolder(applicationId: number, folderId: number): Observable<void> {
    return this.http.put<void>(`${this.base}/management/applications/${applicationId}/folder/${folderId}`, {});
  }

  moveToBin(applicationId: number): Observable<void> {
    return this.http.put<void>(`${this.base}/management/applications/${applicationId}/bin`, {});
  }

  addRemark(applicationId: number, remarks: string): Observable<CareerApplicationManagementDto> {
    return this.http.post<CareerApplicationManagementDto>(
      `${this.base}/management/applications/${applicationId}/remarks`,
      { remarks }
    );
  }


  deleteFolder(folderId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/management/folders/${folderId}`);
  }

/** Returns users who have CAREER_MANAGEMENT — for the Assign modal picker */
getUsersWithAccess(): Observable<UserWithCareerAccessDto[]> {
  if (!isPlatformBrowser(this.platformId)) return of([]);
  return this.http.get<UserWithCareerAccessDto[]>(
    `${this.base}/management/users-with-career-access`
  );
}
/** Pre-populate modal: who is currently assigned to this folder */
getFolderUsers(folderId: number): Observable<{ folderId: number; folderName: string; assignedUsers: UserWithCareerAccessDto[] }> {
  return this.http.get<any>(`${this.base}/management/folders/${folderId}/users`);
}
/** Save folder→users assignment (replaces entire list) */
assignFolderToUsers(folderId: number, userIds: number[]): Observable<void> {
  return this.http.post<void>(
    `${this.base}/management/folders/${folderId}/assign-users`,
    { folderId, userIds }
  );
}
/** Folders the logged-in user has access to */
getMyFolders(): Observable<CareerFolderDto[]> {
  if (!isPlatformBrowser(this.platformId)) return of([]);
  return this.http.get<CareerFolderDto[]>(`${this.base}/management/my-folders`);
}
}
