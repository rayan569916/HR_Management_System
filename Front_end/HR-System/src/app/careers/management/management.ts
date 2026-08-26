import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit, ViewChild, ElementRef, AfterViewInit, PLATFORM_ID, HostListener, signal, computed } from '@angular/core';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CareersService,
  CareerApplicationManagementDto,
  CareerManagementDashboard,
  CountryDto,
  StateDto,
  LanguageDto,
  CareerPositionsDto,
  CareerFolderDto,
  UserWithCareerAccessDto,
} from '../../services/careers.service';
import { environment } from '../../environment/environment';
import { AuthService } from '../../services/auth.service';
import { ActivatedRoute } from '@angular/router';
import { GlassConfirmModal, GlassModalIcon } from '../../shared/components/glass-confirm-modal/glass-confirm-modal';
import { PayrollService } from '../../services/payroll.service';

type Tab = 'applicants' | 'folders' | 'lookup';

const ZODIAC_SIGNS = [
  'Aquarius', 'Pisces', 'Aries', 'Taurus', 'Gemini', 'Cancer',
  'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn'
];

@Component({
  selector: 'app-management',
  imports: [CommonModule, FormsModule, GlassConfirmModal],
  templateUrl: './management.html',
  styleUrl: './management.css',
})
export class Management implements OnInit, OnDestroy {

  @ViewChild('remarkInput') remarkInput!: ElementRef<HTMLTextAreaElement>;
  private svc = inject(CareersService);
  private route = inject(ActivatedRoute);
  authService = inject(AuthService);
  cdr: ChangeDetectorRef = inject(ChangeDetectorRef);
  platformId = inject(PLATFORM_ID);
  payrollService = inject(PayrollService);
  openFolderEditAppId: number | null = null;

  @ViewChild('scrollTrigger') scrollTrigger!: ElementRef;

  currentPage = 0;
  totalPages = 0;
  totalElements = 0;
  pageSize = 10;

  // ─── Tabs ────────────────────────────────────────────────────────────────────
  activeTab: Tab = 'applicants';
  readonly tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'applicants', label: 'Applicants', icon: '👥' },
  ];

  // ─── Dashboard data ──────────────────────────────────────────────────────────
  dashboard: CareerManagementDashboard = { totalRequests: 0, filteredRequests: 0, applications: [] };
  loading = false;

  // ─── Filters ─────────────────────────────────────────────────────────────────
  filterLanguage: string[] = [];
  filterCountry: string[] = [];
  filterState: string[] = [];
  filterPosition: string[] = [];
  filterZodiac: string[] = [];
  filterGender: string[] = [];
  filterCarAvailable: string[] = [];
  filterFolderId: number[] = [];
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

  mobileFilterOpen = false;
  focusMobileSearch = false;
  hasFolderManagement = false;
  hasFolderEditPermission = false;


  // ─── Folder Management ──────────────────────────────────────────────────────
  folders: CareerFolderDto[] = [];
  folderLoading = false;
  showFolderForm = false;
  editingFolder: CareerFolderDto | null = null;
  savingFolder = false;
  newFolder: CareerFolderDto = { name: '', minimumCount: null, priorityOrder: null };
  openFolderMenuId: number | null = null;
  openFolderMenuFolder: CareerFolderDto | null = null;
  // Add alongside your other signal declarations
  isProfileOpen = signal(false);
  allFolders: CareerFolderDto[] = [];


  // ─── Assign Folder to Users ────────────────────────────────────────────────

  showAssignFolderForm = false;
  assigningToFolder: CareerFolderDto | null = null;
  assignFolderSaving = false;

  isFolderUserLookupOpen = signal(false);
  folderUserSearch = signal('');
  selectedFolderUserIds = signal<number[]>([]);
  usersWithAccessLoading = false;
  usersWithAccess: { id: number; name: string; role: string; }[] = [];

  careerUsers: UserWithCareerAccessDto[] = [];
  careerUsersLoading = false;

  toggleCountry(name: string): void {
    this.filterCountry = this.toggleArrayValue(
      this.filterCountry,
      name
    );

    this.loadDashboard(true);
  }

  toggleLanguage(name: string): void {
    this.filterLanguage = this.toggleArrayValue(
      this.filterLanguage,
      name
    );

    this.loadDashboard(true);
  }

  togglePosition(name: string): void {
    this.filterPosition = this.toggleArrayValue(
      this.filterPosition,
      name
    );

    this.loadDashboard(true);
  }

  toggleState(name: string): void {
    this.filterState = this.toggleArrayValue(
      this.filterState,
      name
    );

    this.loadDashboard(true);
  }

  /** Reads the value from an input element, adds it as a chip, and clears the input. */
  addStateChip(input: HTMLInputElement): void {
    const val = input.value.trim();
    if (!val) return;
    if (!this.filterState.includes(val)) {
      this.filterState = [...this.filterState, val];
      this.loadDashboard(true);
    }
    input.value = '';
  }

  sortColumn: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  toggleSort(column: string): void {
    if (this.sortColumn === column) {
      if (this.sortDirection === 'asc') {
        this.sortDirection = 'desc';
      } else {
        this.sortColumn = '';
        this.sortDirection = 'asc';
      }
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
    this.loadDashboard(true);
  }

  toggleZodiac(sign: string): void {
    this.filterZodiac = this.toggleArrayValue(
      this.filterZodiac,
      sign
    );

    this.loadDashboard(true);
  }

  toggleGender(gender: string): void {
    this.filterGender = this.toggleArrayValue(
      this.filterGender,
      gender
    );

    this.loadDashboard(true);
  }

  toggleCarAvailable(value: string): void {
    this.filterCarAvailable = this.toggleArrayValue(
      this.filterCarAvailable,
      value
    );

    this.loadDashboard(true);
  }

  // toggleFolder(id: number | null | undefined): void {

  //   if (id == null) {
  //     this.filterFolderId = [];
  //   } else {

  //     const index = this.filterFolderId.indexOf(id);

  //     if (index === -1) {
  //       this.filterFolderId = [
  //         ...this.filterFolderId,
  //         id
  //       ];
  //     } else {
  //       this.filterFolderId =
  //         this.filterFolderId.filter(
  //           folderId => folderId !== id
  //         );
  //     }

  //   }

  //   this.loadDashboard(true);
  // }
  toggleFolder(id: number | null | undefined): void {
    const resolvedId = id ?? null;

    if (resolvedId === null) {
      // All folders
      this.filterFolderId = [];
    } else {
      // Single folder selection
      this.filterFolderId = [resolvedId];
    }

    this.loadDashboard(true);
  }

  userAge(dob?: string | null): number {
    if (!dob) return 0;

    const birthDate = new Date(dob);

    if (isNaN(birthDate.getTime())) {
      return 0;
    }

    const today = new Date();

    let age = today.getFullYear() - birthDate.getFullYear();

    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      age--;
    }

    return age;
  }


  applyMobileFilters() {
    this.mobileFilterOpen = false;
    this.loadDashboard(true);
  }

  private toggleArrayValue<T>(
    array: T[],
    value: T
  ): T[] {

    const index = array.indexOf(value);

    if (index === -1) {
      return [...array, value];
    }

    return array.filter(item => item !== value);
  }

  removeChip(
    key: string,
    value?: string | number
  ): void {

    switch (key) {

      case 'filterCountry':
        if (value !== undefined) {
          this.filterCountry =
            this.filterCountry.filter(x => x !== value);
        }
        break;

      case 'filterLanguage':
        if (value !== undefined) {
          this.filterLanguage =
            this.filterLanguage.filter(x => x !== value);
        }
        break;

      case 'filterPosition':
        if (value !== undefined) {
          this.filterPosition =
            this.filterPosition.filter(x => x !== value);
        }
        break;

      case 'filterState':
        if (value !== undefined) {
          this.filterState =
            this.filterState.filter(x => x !== value);
        }
        break;

      case 'filterZodiac':
        if (value !== undefined) {
          this.filterZodiac =
            this.filterZodiac.filter(x => x !== value);
        }
        break;

      case 'filterGender':
        if (value !== undefined) {
          this.filterGender =
            this.filterGender.filter(x => x !== value);
        }
        break;

      case 'filterCarAvailable':
        if (value !== undefined) {
          this.filterCarAvailable =
            this.filterCarAvailable.filter(x => x !== value);
        }
        break;

      case 'filterFolderId':
        if (typeof value === 'number') {
          this.filterFolderId =
            this.filterFolderId.filter(x => x !== value);
        }
        break;
    }

    this.loadDashboard(true);
  }

  activeFilterChips(): { key: string; label: string; value?: string | number }[] {
    const chips: {
      key: string;
      label: string;
      value?: string | number;
    }[] = [];

    // Countries
    this.filterCountry.forEach(country => {
      chips.push({
        key: 'filterCountry',
        label: `Country: ${country}`,
        value: country
      });
    });

    // Languages
    this.filterLanguage.forEach(language => {
      chips.push({
        key: 'filterLanguage',
        label: `Language: ${language}`,
        value: language
      });
    });

    // Positions
    this.filterPosition.forEach(position => {
      chips.push({
        key: 'filterPosition',
        label: `Position: ${position}`,
        value: position
      });
    });

    // States
    this.filterState.forEach(state => {
      chips.push({
        key: 'filterState',
        label: `State: ${state}`,
        value: state
      });
    });

    // Zodiac
    if (this.userRole === 'SUPER_ADMIN') {
      this.filterZodiac.forEach(zodiac => {
        chips.push({
          key: 'filterZodiac',
          label: `Zodiac: ${zodiac}`,
          value: zodiac
        });
      });
    }

    // Gender
    this.filterGender.forEach(gender => {
      chips.push({
        key: 'filterGender',
        label: `Gender: ${gender}`,
        value: gender
      });
    });

    // Car
    this.filterCarAvailable.forEach(car => {
      chips.push({
        key: 'filterCarAvailable',
        label: car === 'yes' ? 'Has car' : 'No car',
        value: car
      });
    });

    // Folders
    this.filterFolderId.forEach(folderId => {
      if (folderId === -1) {
        chips.push({
          key: 'filterFolderId',
          label: `Folder: Unassigned`,
          value: folderId
        });
      } else {
        const folder = this.folders.find(
          f => f.id === folderId
        );

        if (folder) {
          chips.push({
            key: 'filterFolderId',
            label: `Folder: ${folder.name}`,
            value: folderId
          });
        }
      }
    });

    return chips;
  }

  // ─── Glass Confirm Modal (pink / careers) ─────────────────────────────────────
  glassModalVisible = false;
  glassModalTitle = '';
  glassModalMessage = '';
  glassModalIcon: GlassModalIcon = 'warning';
  glassModalLoading = false;
  private glassModalAction: (() => void) | null = null;

  private openGlassConfirm(title: string, message: string, icon: GlassModalIcon, action: () => void): void {
    this.glassModalTitle = title;
    this.glassModalMessage = message;
    this.glassModalIcon = icon;
    this.glassModalAction = action;
    this.glassModalVisible = true;
    this.cdr.detectChanges();
  }

  onGlassModalConfirm(): void {
    if (this.glassModalAction) {
      this.glassModalAction();
      this.glassModalAction = null;
    }
  }

  onGlassModalCancel(): void {
    this.glassModalVisible = false;
    this.glassModalLoading = false;
    this.glassModalAction = null;
  }



  // ─── Detail drawer ────────────────────────────────────────────────────────────
  selectedApp: CareerApplicationManagementDto | null = null;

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
    this.route.params.subscribe(params => {
      this.activeTab = params['section'] || 'applicants';
      if (this.activeTab === 'folders') {
        this.loadFolders();
      }
      else if (this.activeTab === 'applicants') {
        this.loadDashboard();
        this.loadLookups();
        this.loadFolders();
      }
      else if (this.activeTab === 'lookup') {
        this.loadLookups();
      }
    });
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(() => this.loadDashboard(true));
    this.loadCareerUsers()
    this.getMyPermissions()
    this.getFolderManagementPermissions()
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  getMyPermissions() {
    this.payrollService.getMyPermissions().subscribe({
      next: (res) => {
        if (res.permissions && res.permissions.includes('CAREER_MANAGEMENT')) {
          this.hasFolderManagement = true;
        } else {
          console.log('[careerManagementGuard] Access denied.');
        }
      }
    })
  }

  getFolderManagementPermissions() {
    this.payrollService.getMyPermissions().subscribe({
      next: (res) => {
        if (res.permissions && res.permissions.includes('CAREER_FOLDER_MANAGEMENT')) {
          this.hasFolderEditPermission = true;
          this.getAllFolders();
        } else {
          console.log('[careerManagementGuard] Access denied.');
        }
      }
    })
  }

  private observer!: IntersectionObserver;

  ngAfterViewInit() {
    if (isPlatformBrowser(this.platformId)) {
      this.observer = new IntersectionObserver(
        (entries) => {
          if (
            entries[0].isIntersecting &&
            !this.loading &&
            this.currentPage < this.totalPages - 1
          ) {
            this.loadNextPage();
          }
        },
        { threshold: 0.2 }
      );

      if (this.scrollTrigger) {
        this.observer.observe(this.scrollTrigger.nativeElement);
      } else {
        // Fallback if scrollTrigger isn't immediately available due to *ngIf
        setTimeout(() => {
          if (this.scrollTrigger) this.observer.observe(this.scrollTrigger.nativeElement);
        }, 1000);
      }
    }
  }

  // ─── Dashboard / filter ──────────────────────────────────────────────────────

  loadDashboard(resetPage = false): void {

    if (resetPage) {
      this.currentPage = 0;
    }

    this.loading = true;

    this.svc.getDashboard({
      country: this.filterCountry,
      language: this.filterLanguage,
      state: this.filterState,
      position: this.filterPosition,
      zodiacSign: this.filterZodiac,
      gender: this.filterGender,
      carAvailable: this.filterCarAvailable,
      folderId: this.filterFolderId,
      search: this.filterSearch.trim() || undefined,
      sortBy: this.sortColumn || undefined,
      sortDir: this.sortColumn ? this.sortDirection : undefined,
      page: this.currentPage,
      size: this.pageSize
    }).subscribe({
      next: data => {
        if (this.currentPage === 0) {
          this.dashboard = data;
        } else {
          this.dashboard.applications = [...this.dashboard.applications, ...data.applications];
          this.dashboard.totalRequests = data.totalRequests;
          this.dashboard.filteredRequests = data.filteredRequests;
          this.dashboard.totalPages = data.totalPages;
          this.dashboard.totalElements = data.totalElements;
        }
        this.totalPages = data.totalPages ?? 0;
        this.totalElements = data.totalElements ?? 0;
        this.loading = false;

        if (this.scrollTrigger && this.observer && isPlatformBrowser(this.platformId)) {
          this.observer.observe(this.scrollTrigger.nativeElement);
        }

        this.cdr.detectChanges();
      },
      error: () => { this.loading = false; this.showToast('Failed to load applicants.'); }
    });
  }

  loadNextPage() {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.loadDashboard(false);
    }
  }

@HostListener('window:scroll', [])
onWindowScroll(): void {
  if (!isPlatformBrowser(this.platformId)) {
    return;
  }

  const scrollPosition =
    window.pageYOffset + window.innerHeight;

  const threshold =
    document.documentElement.scrollHeight - 150;

  if (scrollPosition > threshold) {
    if (
      !this.loading &&
      this.currentPage < this.totalPages - 1
    ) {
      this.loadNextPage();
    }
  }
}



  get filteredApplications() {
    return this.dashboard.applications;
  }

  onSearchInput(): void {
    this.searchSubject.next(this.filterSearch);
  }

  clearFilters(): void {

    this.filterLanguage = [];
    this.filterCountry = [];
    this.filterState = [];
    this.filterPosition = [];
    this.filterZodiac = [];
    this.filterGender = [];
    this.filterCarAvailable = [];
    this.filterFolderId = [];

    this.filterSearch = '';

    this.loadDashboard(true);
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
    this.openGlassConfirm(
      'Delete Application',
      'Are you sure you want to permanently delete this application? This action cannot be undone.',
      'delete',
      () => {
        if (!this.deletingApplicationId) return;
        this.glassModalLoading = true;
        this.deleting = true;
        this.svc.deleteApplication(this.deletingApplicationId).subscribe({
          next: () => {
            this.glassModalVisible = false;
            this.glassModalLoading = false;
            this.deleting = false;
            this.deleteModalOpen = false;
            this.deletingApplicationId = null;
            this.cdr.detectChanges();
            this.loadDashboard();
            this.showToast('Application deleted successfully.');
          },
          error: () => {
            this.glassModalVisible = false;
            this.glassModalLoading = false;
            this.deleting = false;
            this.showToast('Failed to delete application.');
          }
        });
      }
    );
  }

  confirmDelete(remarks: string): void {
    // kept for backward compat with remarks-modal in html (no-op; glass modal handles it now)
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

  setTab(tab: Tab): void {
    this.activeTab = tab;
    if (tab === 'folders') this.loadFolders();
  }

  openDetail(app: CareerApplicationManagementDto): void {
    this.selectedApp = app;
    this.assigningFolderId = app.folder?.folderId ?? null;
    this.newRemark = '';
    this.getAllFolders();
  }

  closeDetail(): void {
    this.selectedApp = null;
    this.assigningFolderId = null;
    this.newRemark = '';
  }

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

    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }

    this.toastTimer = setTimeout(() => {
      this.toast = '';
      this.toastTimer = null;
    }, 500);
  }
  // ─── Folder Management ──────────────────────────────────────────────────────



  getAllFolders(): void {
    this.svc.getFolders().subscribe({
      next: data => { this.allFolders = data; },
      error: () => { this.allFolders = []; }
    });
    this.cdr.detectChanges();
  }

  toggleFolderMenu(id: number): void {
    if (this.openFolderMenuId === id) {
      this.closeFolderMenu();
      return;
    }
    this.openFolderMenuId = id;
    this.openFolderMenuFolder = this.hasFolderEditPermission ? this.allFolders.find(f => f.id === id) ?? null : this.folders.find(f => f.id === id) ?? null;
  }
  closeFolderMenu(): void {
    this.openFolderMenuId = null;
    this.openFolderMenuFolder = null;
  }

  getOpenFolder(): CareerFolderDto | undefined {
    return this.folders.find(
      f => f.id === this.openFolderMenuId
    );
  }



  loadFolders(): void {
    this.folderLoading = true;
    this.svc.getMyFolders().subscribe({    // ← was getFolders()
      next: data => { this.folders = data; this.folderLoading = false; },
      error: () => { this.folderLoading = false; }
    });
    this.cdr.detectChanges();
  }

  openNewFolderForm(): void {
    this.editingFolder = null;
    this.newFolder = { name: '', minimumCount: null, priorityOrder: null };
    this.showFolderForm = true;
  }

  openEditFolder(f: CareerFolderDto): void {
    if (f.isBin || f.isUnassigned) return;
    this.editingFolder = f;
    this.newFolder = { name: f.name, minimumCount: f.minimumCount ?? null, priorityOrder: f.priorityOrder ?? null };
    this.showFolderForm = true;
  }

  cancelFolderForm(): void { this.showFolderForm = false; this.editingFolder = null; }

  saveFolder(): void {
    if (!this.newFolder.name.trim()) return;
    this.savingFolder = true;
    const obs = this.editingFolder?.id
      ? this.svc.updateFolder(this.editingFolder.id, this.newFolder)
      : this.svc.createFolder(this.newFolder);
    obs.subscribe({
      next: () => {
        this.savingFolder = false;
        this.showFolderForm = false;
        this.loadFolders();
        this.getAllFolders();

        this.showToast(this.editingFolder ? 'Folder updated.' : 'Folder created.');
        this.cdr.detectChanges();
      },
      error: () => { this.savingFolder = false; this.showToast('Failed to save folder.'); }
    });
  }

  filterByFolder(folderId: number | null): void {
    this.filterFolderId = folderId != null ? [folderId] : [];
    this.setTab('applicants');
    this.loadDashboard(true);
  }

  openDeleteFolder(f: CareerFolderDto): void {
    if (!f.id || f.isBin || f.isUnassigned) return;
    this.openGlassConfirm(
      'Delete Folder',
      `Delete folder "${f.name}"? All applicants inside will be moved to Unassigned.`,
      'delete',
      () => {
        this.glassModalLoading = true;
        this.svc.deleteFolder(f.id!).subscribe({
          next: () => {
            this.glassModalVisible = false;
            this.glassModalLoading = false;
            this.loadFolders();
            this.getAllFolders();
            this.showToast(`Folder "${f.name}" deleted. Applicants moved to Unassigned.`);
            this.cdr.detectChanges();
          },
          error: () => {
            this.glassModalVisible = false;
            this.glassModalLoading = false;
            this.showToast('Failed to delete folder.');
          }
        });
      }
    );
  }

  doMoveToBin(app: CareerApplicationManagementDto): void {
    this.openGlassConfirm(
      'Move to Bin',
      `Move "${app.fullName}" to the Bin? You can view them from the Bin folder later.`,
      'folder',
      () => {
        this.glassModalLoading = true;
        this.svc.moveToBin(app.id).subscribe({
          next: () => {
            this.glassModalVisible = false;
            this.glassModalLoading = false;
            this.showToast(`${app.fullName} moved to Bin.`);
            this.dashboard.applications = this.dashboard.applications.filter(a => a.id !== app.id);
            this.closeDetail();
            this.loadFolders();
            this.cdr.detectChanges();
          },
          error: () => {
            this.glassModalLoading = false;
            this.glassModalVisible = false;
            this.showToast('Failed to move to bin.');
          }
        });
      }
    );
  }

  assigningFolderId: number | null = null;
  newRemark = '';
  savingRemark = false;

  doAssignToFolder(app: CareerApplicationManagementDto, folderId: number): void {
    const folder = this.folders.find(f => f.id === folderId);
    this.openGlassConfirm(
      'Assign to Folder',
      `Move "${app.fullName}" into folder "${folder?.name ?? folderId}"?`,
      'folder',
      () => {
        this.glassModalLoading = true;
        this.svc.assignToFolder(app.id, folderId).subscribe({
          next: () => {
            this.glassModalVisible = false;
            this.glassModalLoading = false;
            this.showToast(`${app.fullName} assigned to folder.`);
            app.folder = {
              folderId,
              folderName: folder?.name ?? null
            };
            this.dashboard.applications = this.dashboard.applications.map(item =>
              item.id === app.id ? app : item
            );
            this.assigningFolderId = folderId;
            this.loadFolders();
            this.cdr.detectChanges();
          },
          error: () => {
            this.glassModalLoading = false;
            this.glassModalVisible = false;
            this.showToast('Failed to assign to folder.');
          }
        });
      }
    );
  }

  get regularFolders(): CareerFolderDto[] {
    return this.folders.filter(f => !f.isBin && !f.isUnassigned);
  }

  get binFolder(): CareerFolderDto | undefined {
    return this.folders.find(f => f.isBin);
  }

  addRemark(app: CareerApplicationManagementDto): void {
    const remarks = this.newRemark.trim();
    if (!remarks || this.savingRemark) return;

    this.savingRemark = true;
    this.svc.addRemark(app.id, remarks).subscribe({
      next: updated => {
        this.savingRemark = false;
        this.newRemark = '';
        this.selectedApp = updated;
        this.assigningFolderId = updated.folder?.folderId ?? null;
        this.dashboard.applications = this.dashboard.applications.map(item =>
          item.id === updated.id ? updated : item
        );
        this.cdr.detectChanges();
        this.showToast('Remark added.');
      },
      error: () => {
        this.savingRemark = false;
        this.showToast('Failed to add remark.');
      }
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;

    // Profile
    if (
      this.isProfileOpen() &&
      !target.closest('.profile-dropdown-container')
    ) {
      this.isProfileOpen.set(false);
    }





    // Folder cell popover (table row folder editor)
    if (
      this.openFolderEditAppId !== null &&
      !target.closest('.folder-cell-dropdown-container')
    ) {
      this.openFolderEditAppId = null;
    }

        if (
          this.openFolderMenuId !== null &&
          !target.closest('.folder-dropdown-container')
        ) {
          this.openFolderMenuId = null;
        }
  }


  loadCareerUsers(): void {
    this.careerUsersLoading = true;
    this.svc.getUsersWithAccess().subscribe({
      next: users => { this.careerUsers = users; this.careerUsersLoading = false; },
      error: () => { this.careerUsersLoading = false; }
    });
  }


  selectedFolderUsers = computed(() =>
    this.careerUsers.filter(u => this.selectedFolderUserIds().includes(u.id))
  );

  filteredFolderUsers = computed(() => {
    const q = this.folderUserSearch().trim().toLowerCase();
    const base = q
      ? this.careerUsers.filter(u =>
        u.name.toLowerCase().includes(q)
      )
      : this.careerUsers;
    return base.filter(u => !this.selectedFolderUserIds().includes(u.id));
  });

  assignFolderToUsers(folder: CareerFolderDto): void {
    this.openFolderMenuId = null;
    this.assigningToFolder = folder;
    this.selectedFolderUserIds.set([]);
    this.folderUserSearch.set('');
    this.isFolderUserLookupOpen.set(false);
    this.showAssignFolderForm = true;
    // Load existing assignments to pre-select them
    if (folder.id) {
      this.svc.getFolderUsers(folder.id).subscribe({
        next: res => {
          this.selectedFolderUserIds.set(res.assignedUsers.map(u => u.id));
        }
      });
    }
  }

  cancelAssignFolderForm(): void {
    if (this.assignFolderSaving) return;
    this.showAssignFolderForm = false;
    this.assigningToFolder = null;
    this.selectedFolderUserIds.set([]);
    this.folderUserSearch.set('');
    this.isFolderUserLookupOpen.set(false);
  }

  toggleFolderUserLookup(): void {
    this.isFolderUserLookupOpen.set(!this.isFolderUserLookupOpen());
  }

  toggleFolderUser(id: number, add?: boolean): void {
    const current = this.selectedFolderUserIds();
    const isSelected = current.includes(id);
    if (add && isSelected) return;
    this.selectedFolderUserIds.set(
      isSelected ? current.filter(x => x !== id) : [...current, id]
    );
  }

  removeFolderUser(id: number): void {
    this.selectedFolderUserIds.set(this.selectedFolderUserIds().filter(x => x !== id));
  }

  getUserInitials(name: string): string {
    const parts = name.trim().split(' ');
    return parts.length > 1
      ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      : name.substring(0, 2).toUpperCase();
  }

  submitAssignFolder(): void {
    const ids = this.selectedFolderUserIds();
    if (!this.assigningToFolder?.id || ids.length === 0 || this.assignFolderSaving) return;
    this.assignFolderSaving = true;
    this.svc.assignFolderToUsers(this.assigningToFolder.id, ids).subscribe({
      next: () => {
        this.assignFolderSaving = false;
        this.showToast(`Folder "${this.assigningToFolder?.name}" assigned to ${ids.length} user(s).`);
        this.cancelAssignFolderForm();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.assignFolderSaving = false;
        this.showToast(`Failed to assign folder: ${err?.error?.message ?? 'Unknown error'}`);
        this.cdr.detectChanges();
      }
    });
  }


  toggleFolderEdit(app: CareerApplicationManagementDto): void {
    if (this.openFolderEditAppId === app.id) {
      this.openFolderEditAppId = null;
      return;
    }
    this.openFolderEditAppId = app.id;
    this.assigningFolderId = app.folder?.folderId ?? null;
  }

  closeFolderEdit(): void {
    this.openFolderEditAppId = null;
  }


  getAge(realDob: string | null | undefined): number | null {
  if (!realDob) return null;
  const dob = new Date(realDob);
  if (isNaN(dob.getTime())) return null;
  const diff = Date.now() - dob.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25));
}

carAvailableLabel(app: any): string {
  if (!app.carAvailable) return '—';
  const yes = app.carAvailable.toLowerCase() === 'yes';
  if (!yes) return 'No';
  return app.carType ? `Yes • ${app.carType}` : 'Yes';
}


onRemarkEnter(event: Event): void {
  const keyboardEvent = event as KeyboardEvent;

  // Shift + Enter = create a new line
  if (keyboardEvent.shiftKey) {
    return;
  }

  // Prevent normal Enter/new line
  keyboardEvent.preventDefault();

  // Don't submit empty remarks or while saving
  if (this.savingRemark || !this.newRemark.trim()) {
    return;
  }
  if(this.selectedApp){
    this.addRemark(this.selectedApp);
  }
  else{
    this.showToast('No application selected.');
  }
  // Put focus back into textarea
  setTimeout(() => {
    this.remarkInput?.nativeElement.focus();
  }, 0);
}
}
