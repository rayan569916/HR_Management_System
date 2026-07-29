import { Component, inject, OnInit } from '@angular/core';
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

type Tab = 'applicants' | 'countries' | 'states' | 'languages' | 'positions';

const ZODIAC_SIGNS = [
  'Aquarius','Pisces','Aries','Taurus','Gemini','Cancer',
  'Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn'
];

@Component({
  selector: 'app-management',
  imports: [CommonModule, FormsModule],
  templateUrl: './management.html',
  styleUrl: './management.css',
})
export class Management implements OnInit {

  private svc = inject(CareersService);

  // ─── Tabs ────────────────────────────────────────────────────────────────────
  activeTab: Tab = 'applicants';
  readonly tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'applicants', label: 'Applicants',  icon: '👥' },
    { id: 'countries',  label: 'Countries',   icon: '🌍' },
    { id: 'states',     label: 'States',      icon: '🗺️'  },
    { id: 'languages',  label: 'Languages',   icon: '🗣️'  },
    { id: 'positions',  label: 'Positions',   icon: '💼'  },
  ];

  // ─── Dashboard data ──────────────────────────────────────────────────────────
  dashboard: CareerManagementDashboard = { totalRequests: 0, filteredRequests: 0, applications: [] };
  loading = false;

  // ─── Filters ─────────────────────────────────────────────────────────────────
  filterLanguage  = '';
  filterCountry   = '';
  filterState     = '';
  filterPosition  = '';
  filterZodiac    = '';
  readonly zodiacSigns = ZODIAC_SIGNS;

  // ─── Lookup lists (fetched once) ─────────────────────────────────────────────
  countries:  CountryDto[]         = [];
  states:     StateDto[]           = [];
  languages:  LanguageDto[]        = [];
  positions:  CareerPositionsDto[] = [];
  allStates:  StateDto[]           = [];   // unfiltered for management state list

  // ─── "Add" forms ─────────────────────────────────────────────────────────────
  newCountry  = { name: '', code: '', flag: '' };
  newState    = { name: '', countryId: 0 };
  newLanguage = { name: '' };
  newPosition = { positionName: '', status: 'ACTIVE', positionType: 'General' };

  savingCountry   = false;
  savingState     = false;
  savingLanguage  = false;
  savingPosition  = false;

  toast = '';
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  // ─── Detail drawer ────────────────────────────────────────────────────────────
  selectedApp: CareerApplicationManagementDto | null = null;

  // ─── Lifecycle ───────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.loadDashboard();
    this.loadLookups();
  }

  // ─── Dashboard / filter ──────────────────────────────────────────────────────

  loadDashboard(): void {
    this.loading = true;
    this.svc.getDashboard({
      language:   this.filterLanguage   || undefined,
      country:    this.filterCountry    || undefined,
      state:      this.filterState      || undefined,
      position:   this.filterPosition   || undefined,
      zodiacSign: this.filterZodiac     || undefined,
    }).subscribe({
      next: data => { this.dashboard = data; this.loading = false; },
      error: ()  => { this.loading = false; this.showToast('Failed to load applicants.'); }
    });
  }

  clearFilters(): void {
    this.filterLanguage  = '';
    this.filterCountry   = '';
    this.filterState     = '';
    this.filterPosition  = '';
    this.filterZodiac    = '';
    this.loadDashboard();
  }

  // ─── Lookup loaders ──────────────────────────────────────────────────────────

  loadLookups(): void {
    this.svc.getCountries().subscribe(d => { this.countries = d; });
    this.svc.getLanguages().subscribe(d => { this.languages = d; });
    this.svc.getPositions().subscribe(d => { this.positions = d; });
  }

  onManageCountryChange(): void {
    if (!this.newState.countryId) { this.allStates = []; return; }
    this.svc.getStates(this.newState.countryId).subscribe(d => this.allStates = d);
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
        this.showToast(`Position "${p.positionName}" added.`);
      },
      error: () => { this.savingPosition = false; this.showToast('Failed to add position.'); }
    });
  }

  // ─── UI helpers ──────────────────────────────────────────────────────────────

  setTab(tab: Tab): void { this.activeTab = tab; }

  openDetail(app: CareerApplicationManagementDto): void { this.selectedApp = app; }
  closeDetail(): void { this.selectedApp = null; }

  zodiacEmoji(sign: string): string {
    const map: Record<string, string> = {
      Aries:'♈', Taurus:'♉', Gemini:'♊', Cancer:'♋', Leo:'♌', Virgo:'♍',
      Libra:'♎', Scorpio:'♏', Sagittarius:'♐', Capricorn:'♑', Aquarius:'♒', Pisces:'♓'
    };
    return map[sign] ?? '✨';
  }

  private showToast(msg: string): void {
    this.toast = msg;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toast = ''; }, 3500);
  }
}
