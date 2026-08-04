import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CareersService,
  CareerApplicationManagementDto,
  CareerManagementDashboard,
  CountryDto,
  StateDto,
  LanguageDto,
  CareerPositionsDto,
} from '../../services/careers.service';
import { environment } from '../../environment/environment';
import { RemarksModalComponent } from '../../shared/components/remarks-modal/remarks-modal.component';
import { AuthService } from '../../services/auth.service';

type Tab = 'applicants' | 'lookup';

const ZODIAC_SIGNS = [
  'Aquarius', 'Pisces', 'Aries', 'Taurus', 'Gemini', 'Cancer',
  'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn'
];

@Component({
  selector: 'app-management',
  imports: [CommonModule, FormsModule, RemarksModalComponent],
  templateUrl: './management.html',
  styleUrl: './management.css',
})
export class Management implements OnInit, OnDestroy {

  private svc = inject(CareersService);

  // ─── Tabs ────────────────────────────────────────────────────────────────────
  activeTab: Tab = 'applicants';
  readonly tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'applicants', label: 'Applicants', icon: '👥' },
    // { id: 'lookup', label: 'Lookup Data', icon: '🗂️' },
  ];

  // ─── Dashboard data ──────────────────────────────────────────────────────────
  dashboard: CareerManagementDashboard = { totalRequests: 0, filteredRequests: 0, applications: [] };
  loading = false;

  // ─── Filters ─────────────────────────────────────────────────────────────────
  filterLanguage = '';
  filterCountry = '';
  filterState = '';
  filterPosition = '';
  filterZodiac = '';
  readonly zodiacSigns = ZODIAC_SIGNS;

  userRole = '';

  filterOpen = false;
  filterSearch = '';
  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  // ─── Lookup lists (fetched once) ─────────────────────────────────────────────
  countries: CountryDto[] = [];
  states: StateDto[] = [];
  languages: LanguageDto[] = [];
  positions: CareerPositionsDto[] = [];
  allStates: StateDto[] = [];   // unfiltered for management state list

  // ─── "Add" forms ─────────────────────────────────────────────────────────────
  newCountry = { name: '', code: '', flag: '' };
  newState = { name: '', countryId: 0 };
  newLanguage = { name: '' };
  newPosition = { positionName: '', status: 'ACTIVE', positionType: 'General' };

  savingCountry = false;
  savingState = false;
  savingLanguage = false;
  savingPosition = false;

  editingCountryId: number | null = null;
  editingStateId: number | null = null;
  editingLanguageId: number | null = null;
  editingPositionId: number | null = null;
  editCountry = { name: '', code: '', flag: '' };
  editState = { name: '', countryId: 0 };
  editLanguage = { name: '' };
  editPosition = { positionName: '', status: 'ACTIVE', positionType: 'General' };
  savingLookupEdit = false;

  toast = '';
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  deleteModalOpen = false;
  deletingApplicationId: number | null = null;
  deleting = false;

  authService = inject(AuthService);

  // ─── Detail drawer ────────────────────────────────────────────────────────────
  selectedApp: CareerApplicationManagementDto | null = null;

  cdr: ChangeDetectorRef = inject(ChangeDetectorRef);



  private readonly styles: Record<'purple' | 'green' | 'blue' | 'amber' | 'pink', { bg: string; glow: string }> = {
    purple: { bg: 'from-[#c9b8f5] to-[#8b7ae0]', glow: 'shadow-[0_25px_60px_-10px_rgba(139,122,224,0.55)]' },
    green: { bg: 'from-[#7fe8b8] to-[#3fc98a]', glow: 'shadow-[0_25px_60px_-10px_rgba(63,201,138,0.55)]' },
    blue: { bg: 'from-[#6fa8f5] to-[#3d6fe0]', glow: 'shadow-[0_25px_60px_-10px_rgba(61,111,224,0.55)]' },
    amber: { bg: 'from-[#f5cf7f] to-[#e0a13d]', glow: 'shadow-[0_25px_60px_-10px_rgba(224,161,61,0.55)]' },
    pink: { bg: 'from-[#f5a8d0] to-[#e0619f]', glow: 'shadow-[0_25px_60px_-10px_rgba(224,97,159,0.55)]' },
  };

  get bgClass(): string {
    return this.styles['purple'].bg;
  }

  get glowClass(): string {
    return this.styles['purple'].glow;
  }

  tabGlowClass(tabId: string): string {
    const color = tabId === 'lookup' ? 'green' : tabId === 'approval' ? 'blue' : 'purple';
    const s = this.styles[color];
    return `bg-gradient-to-br ${s.bg} ${s.glow}`;
  }

  // ─── Lifecycle ───────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.userRole = this.authService.getUserRole() || 'Staff';

    this.loadDashboard();
    this.loadLookups();
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(() => this.cdr.detectChanges());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ─── Dashboard / filter ──────────────────────────────────────────────────────

  loadDashboard(): void {
    this.loading = true;
    this.svc.getDashboard({
      language: this.filterLanguage || undefined,
      country: this.filterCountry || undefined,
      state: this.filterState || undefined,
      position: this.filterPosition || undefined,
      zodiacSign: this.filterZodiac || undefined,
    }).subscribe({
      next: data => {
        this.dashboard = data;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => { this.loading = false; this.showToast('Failed to load applicants.'); }
    });
  }

  get filteredApplications() {
    const q = this.filterSearch.trim().toLowerCase();
    if (!q) return this.dashboard.applications;
    return this.dashboard.applications.filter(a =>
      (a.fullName ?? '').toLowerCase().includes(q) ||
      (a.email ?? '').toLowerCase().includes(q) ||
      (a.phone1 ?? '').toLowerCase().includes(q)
    );
  }

  onSearchInput(): void {
    this.searchSubject.next(this.filterSearch);
  }

  clearFilters(): void {
    this.filterLanguage = '';
    this.filterCountry = '';
    this.filterState = '';
    this.filterPosition = '';
    this.filterZodiac = '';
    this.filterSearch = '';
    this.loadDashboard();
  }

  // ─── Lookup loaders ──────────────────────────────────────────────────────────

  loadLookups(): void {
    this.svc.getCountries().subscribe(d => { this.countries = d; });
    this.svc.getLanguages().subscribe(d => { this.languages = d; });
    this.svc.getPositions().subscribe(d => { this.positions = d; });
    this.cdr.detectChanges();
  }

  onManageCountryChange(): void {
    if (!this.newState.countryId) { this.allStates = []; return; }
    this.svc.getStates(this.newState.countryId).subscribe(d => this.allStates = d);
  }

  // delete application
  openDeleteModal(applicationId: number): void {
    this.deletingApplicationId = applicationId;
    this.deleteModalOpen = true;
  }

  confirmDelete(remarks: string): void {

    if (!this.deletingApplicationId) return;

    this.deleting = true;

    this.svc.deleteApplication(this.deletingApplicationId).subscribe({

      next: () => {

        this.deleting = false;
        this.deleteModalOpen = false;

        this.deletingApplicationId = null;
        this.cdr.detectChanges();

        this.loadDashboard();

        this.showToast('Application deleted successfully.');

      },

      error: () => {

        this.deleting = false;

        this.showToast('Failed to delete application.');

      }

    });

  }

  closeDeleteModal(): void {

    this.deleteModalOpen = false;
    this.deletingApplicationId = null;

  }

  // ─── Create helpers ──────────────────────────────────────────────────────────

  addCountry(): void {
    if (!this.newCountry.name.trim()) return;
    this.savingCountry = true;
    this.svc.createCountry(this.newCountry).subscribe({
      next: c => {
        this.countries.push(c);
        this.newCountry = { name: '', code: '', flag: '' };
        this.savingCountry = false;
        this.cdr.detectChanges();
        this.showToast(`Country "${c.name}" added.`);
      },
      error: () => { this.savingCountry = false; this.showToast('Failed to add country.'); }
    });
  }

  addState(): void {
    if (!this.newState.name.trim() || !this.newState.countryId) return;
    this.savingState = true;
    this.svc.createState(this.newState).subscribe({
      next: s => {
        this.allStates.push(s);
        this.newState = { name: '', countryId: this.newState.countryId };
        this.savingState = false;
        this.cdr.detectChanges();
        this.showToast(`State "${s.name}" added.`);
      },
      error: () => { this.savingState = false; this.showToast('Failed to add state.'); }
    });
  }

  addLanguage(): void {
    if (!this.newLanguage.name.trim()) return;
    this.savingLanguage = true;
    this.svc.createLanguage(this.newLanguage).subscribe({
      next: l => {
        this.languages.push(l);
        this.newLanguage = { name: '' };
        this.savingLanguage = false;
        this.cdr.detectChanges();
        this.showToast(`Language "${l.name}" added.`);
      },
      error: () => { this.savingLanguage = false; this.showToast('Failed to add language.'); }
    });
  }

  addPosition(): void {
    if (!this.newPosition.positionName.trim()) return;
    this.savingPosition = true;
    this.svc.createPosition(this.newPosition).subscribe({
      next: p => {
        this.positions.push(p);
        this.newPosition = { positionName: '', status: 'ACTIVE', positionType: 'General' };
        this.savingPosition = false;
        this.cdr.detectChanges();
        this.showToast(`Position "${p.positionName}" added.`);
      },
      error: () => { this.savingPosition = false; this.showToast('Failed to add position.'); }
    });
  }

  // ─── UI helpers ──────────────────────────────────────────────────────────────

  startEditCountry(country: CountryDto): void {
    this.editingCountryId = country.countryId;
    this.editCountry = { name: country.name || '', code: country.code || '', flag: country.flag || '' };
  }

  saveCountryEdit(): void {
    if (!this.editingCountryId || !this.editCountry.name.trim()) return;
    this.savingLookupEdit = true;
    this.svc.updateCountry(this.editingCountryId, this.editCountry).subscribe({
      next: updated => {
        this.countries = this.countries.map(c => c.countryId === updated.countryId ? updated : c);
        this.savingLookupEdit = false;
        this.cancelLookupEdit();
        this.loadDashboard();
        this.cdr.detectChanges();
        this.showToast(`Country "${updated.name}" updated.`);
      },
      error: () => { this.savingLookupEdit = false; this.showToast('Failed to update country.'); }
    });
  }

  startEditState(state: StateDto): void {
    this.editingStateId = state.stateId;
    this.editState = { name: state.name || '', countryId: this.newState.countryId };
  }

  saveStateEdit(): void {
    if (!this.editingStateId || !this.editState.name.trim() || !this.editState.countryId) return;
    this.savingLookupEdit = true;
    this.svc.updateState(this.editingStateId, this.editState).subscribe({
      next: updated => {
        this.allStates = this.allStates.map(s => s.stateId === updated.stateId ? updated : s);
        this.savingLookupEdit = false;
        this.cancelLookupEdit();
        this.loadDashboard();
        this.cdr.detectChanges();
        this.showToast(`State "${updated.name}" updated.`);
      },
      error: () => { this.savingLookupEdit = false; this.showToast('Failed to update state.'); }
    });
  }

  startEditLanguage(language: LanguageDto): void {
    this.editingLanguageId = language.languageId;
    this.editLanguage = { name: language.name || '' };
  }

  saveLanguageEdit(): void {
    if (!this.editingLanguageId || !this.editLanguage.name.trim()) return;
    this.savingLookupEdit = true;
    this.svc.updateLanguage(this.editingLanguageId, this.editLanguage).subscribe({
      next: updated => {
        this.languages = this.languages.map(l => l.languageId === updated.languageId ? updated : l);
        this.savingLookupEdit = false;
        this.cancelLookupEdit();
        this.loadDashboard();
        this.cdr.detectChanges();
        this.showToast(`Language "${updated.name}" updated.`);
      },
      error: () => { this.savingLookupEdit = false; this.showToast('Failed to update language.'); }
    });
  }

  startEditPosition(position: CareerPositionsDto): void {
    this.editingPositionId = position.positionId;
    this.editPosition = {
      positionName: position.positionName || '',
      status: position.status || 'ACTIVE',
      positionType: position.positionType || 'General'
    };
  }

  savePositionEdit(): void {
    if (!this.editingPositionId || !this.editPosition.positionName.trim()) return;
    this.savingLookupEdit = true;
    this.svc.updatePosition(this.editingPositionId, this.editPosition).subscribe({
      next: updated => {
        this.positions = this.positions.map(p => p.positionId === updated.positionId ? updated : p);
        this.savingLookupEdit = false;
        this.cancelLookupEdit();
        this.loadDashboard();
        this.cdr.detectChanges();
        this.showToast(`Position "${updated.positionName}" updated.`);
      },
      error: () => { this.savingLookupEdit = false; this.showToast('Failed to update position.'); }
    });
  }

  cancelLookupEdit(): void {
    this.editingCountryId = null;
    this.editingStateId = null;
    this.editingLanguageId = null;
    this.editingPositionId = null;
    this.editCountry = { name: '', code: '', flag: '' };
    this.editState = { name: '', countryId: 0 };
    this.editLanguage = { name: '' };
    this.editPosition = { positionName: '', status: 'ACTIVE', positionType: 'General' };
    this.cdr.detectChanges();
  }

  setTab(tab: Tab): void { this.activeTab = tab; }

  openDetail(app: CareerApplicationManagementDto): void { this.selectedApp = app; }
  closeDetail(): void { this.selectedApp = null; }

  publicImageUrl(path: string | null | undefined): string | null {
    if (!path) return null;
    if (/^https?:\/\//i.test(path)) return path;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${environment.apiUrl}${cleanPath}`;
  }

  zodiacEmoji(sign: string): string {
    const map: Record<string, string> = {
      Aries: '♈', Taurus: '♉', Gemini: '♊', Cancer: '♋', Leo: '♌', Virgo: '♍',
      Libra: '♎', Scorpio: '♏', Sagittarius: '♐', Capricorn: '♑', Aquarius: '♒', Pisces: '♓'
    };
    return map[sign] ?? '✨';
  }

  initials(name: string): string {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    const first = parts[0]?.[0] ?? '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + last).toUpperCase();
  }

  private showToast(msg: string): void {
    this.toast = msg;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toast = ''; }, 3500);
  }
}
