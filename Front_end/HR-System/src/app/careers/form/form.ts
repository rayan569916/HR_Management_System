import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormControl, FormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import {
  CareersService,
  CountryDto,
  StateDto,
  LanguageDto,
  CareerPositionsDto
} from '../../services/careers.service';

/** Validates that a form control's value is a non-empty array. */
function arrayNotEmpty(control: import('@angular/forms').AbstractControl) {
  const val = control.value;
  return Array.isArray(val) && val.length > 0 ? null : { required: true };
}

type QuestionType =
  | 'text' | 'email' | 'tel' | 'date' | 'number'
  | 'country' | 'state' | 'positions' | 'languages'
  | 'car' | 'file-iqama' | 'file-cv' | 'photo';

interface Question {
  key: string;
  type: QuestionType;
  label: string;
  sub?: string;
  placeholder?: string;
  section: string;
}

@Component({
  selector: 'app-form',
  imports: [CommonModule, ReactiveFormsModule, FormsModule],
  templateUrl: './form.html',
  styleUrl: './form.css',
})
export class Form implements OnInit {

  fb = inject(FormBuilder);
  careersService = inject(CareersService);

  // ─── Wizard state ────────────────────────────────────────────────────────────
  currentIndex = 0;
  showingSummary = false;
  isSubmitting = false;
  submitSuccess = false;
  submitError   = '';
  toastMessage  = '';
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  // input types that map 1:1 to the native HTML <input type="..."> attribute
  basicTypes: QuestionType[] = ['text', 'email', 'tel', 'date', 'number'];

  // One question per screen — indices MUST match *ngSwitchCase numbers in the HTML.
  questions: Question[] = [
    // 0
    { key: 'fullName',              type: 'text',       label: 'What\u2019s your full name?',           section: 'Personal information' },
    // 1
    { key: 'email',                 type: 'email',      label: 'What\u2019s your email address?',       sub: 'Optional \u2014 we\u2019ll send updates here.', section: 'Personal information' },
    // 2
    { key: 'phone1',                type: 'tel',        label: 'What\u2019s your phone number?',         section: 'Personal information' },
    // 3
    { key: 'phone2',                type: 'tel',        label: 'A secondary phone number?',               section: 'Personal information' },
    // 4
    { key: 'whatsapp',              type: 'tel',        label: 'What\u2019s your WhatsApp number?',       section: 'Personal information' },
    // 5
    { key: 'currentLocation',       type: 'text',       label: 'Where are you currently located?',  placeholder: 'Jeddah, Saudi Arabia', section: 'Personal information' },
    // 6
    { key: 'country',               type: 'country',    label: 'What\u2019s your nationality?',          section: 'Personal information' },
    // 7
    { key: 'state',                 type: 'state',      label: 'Which state or province?',               section: 'Personal information' },
    // 8
    { key: 'realDob',               type: 'date',       label: 'What\u2019s your real date of birth?',   section: 'Personal information' },
    // 9
    { key: 'legalDob',              type: 'date',       label: 'Date of birth on legal documents?',       section: 'Personal information' },
    // 10
    { key: 'salaryExpectation',     type: 'number',     label: 'What\u2019s your salary expectation?',   section: 'Career details' },
    // 11
    { key: 'lastSalarySar',         type: 'number',     label: 'What was your last salary (SAR)?',        section: 'Career details' },
    // 12
    { key: 'yearsExperienceSaudi',  type: 'number',     label: 'Years of experience in Saudi Arabia?',    section: 'Career details' },
    // 13
    { key: 'positionsInterestedIn', type: 'positions',  label: 'Which positions are you interested in?',  section: 'Career details' },
    // 14
    { key: 'languagesKnown',        type: 'languages',  label: 'Which languages do you know?',            section: 'Career details' },
    // 15
    { key: 'carAvailable',          type: 'car',        label: 'Do you have your own vehicle?', sub: 'Helps us understand transportation availability.', section: 'Career details' },
    // 16
    { key: 'cv',                    type: 'file-cv',    label: 'Upload your CV', sub: 'Optional, but recommended.', section: 'Career details' },
    // 17
    { key: 'iqamaPhoto',            type: 'file-iqama', label: 'Upload your Iqama photo',                 section: 'Career details' },
    // 18
    { key: 'photo',                 type: 'photo',      label: 'Add a profile photo', sub: 'Optional \u2014 helps us put a face to your name.', section: 'Personal information' },
  ];

  // ─── Reactive form ───────────────────────────────────────────────────────────
  form = this.fb.group({
    fullName:             ['', Validators.required],
    email:                [''],
    phone1:               ['', Validators.required],
    phone2:               ['', Validators.required],
    whatsapp:             ['', Validators.required],
    currentLocation:      ['', Validators.required],
    country:              ['', Validators.required],
    state:                [''],
    realDob:              ['', Validators.required],
    legalDob:             ['', Validators.required],
    carAvailable:         ['no', Validators.required],
    carType:              [''],
    salaryExpectation:    ['', Validators.required],
    positionsInterestedIn: new FormControl<string[]>([], { validators: arrayNotEmpty, nonNullable: true }),
    yearsExperienceSaudi: ['', Validators.required],
    lastSalarySar:        ['', Validators.required],
    languagesKnown:       new FormControl<string[]>([], { validators: arrayNotEmpty, nonNullable: true }),
    iqamaPhoto:           [null as File | null, Validators.required],
    cv:                   [null as File | null],
  });

  // ─── Photo / file state ──────────────────────────────────────────────────────
  photoFile:          File | null = null;
  photoPreview:       string | null = null;
  iqamaPhotoFile:     File | null = null;
  iqamaPhotoName      = '';
  iqamaPhotoPreview:  string | ArrayBuffer | null = null;
  cvName              = '';
  cvFile:             File | null = null;

  // ─── Dropdown / search state ─────────────────────────────────────────────────
  countries:         CountryDto[] = [];
  states:            StateDto[]   = [];
  languages:         LanguageDto[] = [];
  positions:         string[]      = [];

  selectedPositions: string[] = [];
  selectedLanguages: string[] = [];
  positionSearch    = '';
  languageSearch    = '';
  countrySearch     = '';
  stateSearch       = '';

  // Loading flags
  loadingCountries  = false;
  loadingStates     = false;
  loadingLanguages  = false;
  loadingPositions  = false;

  // ─── Lifecycle ───────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.loadCountries();
    this.loadLanguages();
    this.loadPositions();

    this.form.get('country')!.valueChanges.subscribe(countryName => {
      const found = this.countries.find(c => c.name === countryName);
      this.states = [];
      this.form.patchValue({ state: '' });
      if (found) {
        this.loadStates(found.countryId);
      }
    });

    this.form.get('carAvailable')!.valueChanges.subscribe(value => {
      const carType = this.form.get('carType')!;
      if (value === 'yes') {
        carType.setValidators(Validators.required);
      } else {
        carType.clearValidators();
        carType.setValue('');
      }
      carType.updateValueAndValidity();
    });

    this.form.get('carType')!.clearValidators();
    this.form.get('carType')!.updateValueAndValidity();
  }

  // ─── API loaders ─────────────────────────────────────────────────────────────

  loadCountries(): void {
    this.loadingCountries = true;
    this.careersService.getCountries().subscribe({
      next: data => { this.countries = data; this.loadingCountries = false; },
      error: () => { this.loadingCountries = false; }
    });
  }

  loadStates(countryId: number): void {
    this.loadingStates = true;
    this.careersService.getStates(countryId).subscribe({
      next: data => { this.states = data; this.loadingStates = false; },
      error: () => { this.loadingStates = false; }
    });
  }

  loadLanguages(): void {
    this.loadingLanguages = true;
    this.careersService.getLanguages().subscribe({
      next: data => { this.languages = data; this.loadingLanguages = false; },
      error: () => { this.loadingLanguages = false; }
    });
  }

  loadPositions(): void {
    this.loadingPositions = true;
    this.careersService.getPositions().subscribe({
      next: (data: CareerPositionsDto[]) => {
        this.positions = data.map(p => p.positionName);
        this.loadingPositions = false;
      },
      error: () => { this.loadingPositions = false; }
    });
  }

  // ─── File handlers ───────────────────────────────────────────────────────────

  onPhotoSelected(event: any): void {
    const file: File = event.target.files[0];
    if (!file) return;
    this.photoFile = file;
    const reader = new FileReader();
    reader.onload = () => { this.photoPreview = reader.result as string; };
    reader.readAsDataURL(file);
  }

  onCvSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.cvFile   = file;
    this.cvName   = file?.name ?? '';
    this.form.patchValue({ cv: file });
  }

  onIqamaPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const file = input.files[0];
    this.iqamaPhotoFile    = file;
    this.iqamaPhotoName    = file.name;
    this.form.patchValue({ iqamaPhoto: file });
    this.form.get('iqamaPhoto')?.markAsDirty();
    this.form.get('iqamaPhoto')?.updateValueAndValidity();
    const reader = new FileReader();
    reader.onload = () => { this.iqamaPhotoPreview = reader.result; };
    reader.readAsDataURL(file);
  }

  removeIqamaPhoto(): void {
    this.iqamaPhotoFile    = null;
    this.iqamaPhotoName    = '';
    this.iqamaPhotoPreview = null;
    this.form.patchValue({ iqamaPhoto: null });
    this.form.get('iqamaPhoto')?.markAsTouched();
    this.form.get('iqamaPhoto')?.updateValueAndValidity();
  }

  removePhoto(): void {
    this.photoFile = null;
    this.photoPreview = null;
  }

  // ─── Wizard navigation ───────────────────────────────────────────────────────

  get currentQuestion(): Question {
    return this.questions[this.currentIndex];
  }

  get isLastQuestion(): boolean {
    return this.currentIndex === this.questions.length - 1;
  }

  get progressPercent(): number {
    const step = this.showingSummary ? this.questions.length : this.currentIndex;
    return Math.round((step / this.questions.length) * 100);
  }

  /** Which form controls must be valid before advancing past the given question. */
  private controlsFor(q: Question): string[] {
    if (q.key === 'photo') return []; // decorative, no form control backs it
    if (q.type === 'car') {
      return this.form.get('carAvailable')?.value === 'yes'
        ? ['carAvailable', 'carType']
        : ['carAvailable'];
    }
    return [q.key];
  }

  nextQuestion(): void {
    const controls = this.controlsFor(this.currentQuestion);
    let allValid = true;

    controls.forEach(name => {
      const control = this.form.get(name);
      control?.updateValueAndValidity();
      if (control && control.invalid) {
        control.markAsTouched();
        allValid = false;
      }
    });

    if (!allValid) {
      this.showToast('Please answer this question to continue.');
      return;
    }

    if (this.currentIndex < this.questions.length - 1) {
      this.currentIndex++;
      // Reset the new question's control so no stale validation state shows
      const nextQ = this.questions[this.currentIndex];
      this.controlsFor(nextQ).forEach(name => {
        this.form.get(name)?.markAsUntouched();
        this.form.get(name)?.markAsPristine();
      });
    } else {
      this.showingSummary = true;
    }
  }

  /** Used by *ngFor trackBy to force DOM recreation when the question changes. */
  trackByQuestion(_index: number, q: Question): string {
    return q.key;
  }

  prevQuestion(): void {
    if (this.showingSummary) {
      this.showingSummary = false;
      return;
    }
    if (this.currentIndex > 0) {
      this.currentIndex--;
    }
  }

  /** Jump back to a specific question from the summary screen to edit it. */
  editQuestion(key: string): void {
    const idx = this.questions.findIndex(q => q.key === key);
    if (idx > -1) {
      this.currentIndex = idx;
      this.showingSummary = false;
    }
  }

  isInvalid(controlName: string): boolean {
    const control = this.form.get(controlName);
    return !!control && control.invalid && (control.touched || control.dirty);
  }

  private showToast(message: string): void {
    this.toastMessage = message;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastMessage = '';
      this.toastTimer = null;
    }, 3000);
  }

  // ─── Form submission ─────────────────────────────────────────────────────────

  submitForm(): void {
    if (this.isSubmitting) return;
    this.isSubmitting = true;
    this.submitError  = '';

    const v = this.form.value;

    const data = {
      fullName:             v.fullName,
      email:                v.email,
      phone1:               v.phone1,
      phone2:               v.phone2,
      whatsapp:             v.whatsapp,
      currentLocation:      v.currentLocation,
      country:              v.country,
      state:                v.state,
      realDob:              v.realDob,
      legalDob:             v.legalDob,
      salaryExpectation:    v.salaryExpectation ? Number(v.salaryExpectation) : null,
      lastSalarySar:        v.lastSalarySar     ? Number(v.lastSalarySar)     : null,
      yearsExperienceSaudi: v.yearsExperienceSaudi ? Number(v.yearsExperienceSaudi) : null,
      carAvailable:         v.carAvailable,
      carType:              v.carType,
      positionsInterestedIn: this.selectedPositions,
      languagesKnown:        this.selectedLanguages,
    };

    const formData = new FormData();
    formData.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }));

    if (this.photoFile)      formData.append('photo',      this.photoFile,      this.photoFile.name);
    if (this.iqamaPhotoFile) formData.append('iqamaPhoto', this.iqamaPhotoFile, this.iqamaPhotoFile.name);
    if (this.cvFile)         formData.append('cv',         this.cvFile,         this.cvFile.name);

    this.careersService.submitApplication(formData).subscribe({
      next: _res => {
        this.isSubmitting  = false;
        this.submitSuccess = true;
      },
      error: err => {
        this.isSubmitting = false;
        this.submitError  = err?.error?.message ?? 'Submission failed. Please try again.';
      }
    });
  }

  // ─── Position helpers ─────────────────────────────────────────────────────────

  togglePosition(position: string): void {
    const index = this.selectedPositions.indexOf(position);
    if (index > -1) {
      this.selectedPositions.splice(index, 1);
    } else {
      this.selectedPositions.push(position);
    }
    this.form.get('positionsInterestedIn')?.setValue(this.selectedPositions);
  }

  removePosition(position: string): void {
    this.selectedPositions = this.selectedPositions.filter(p => p !== position);
    this.form.get('positionsInterestedIn')?.setValue(this.selectedPositions);
  }

  filteredPositions(): string[] {
    return this.positions.filter(p =>
      p.toLowerCase().includes(this.positionSearch.toLowerCase())
    );
  }

  filteredCountries(): CountryDto[] {
    return this.countries.filter(c =>
      c.name.toLowerCase().includes(this.countrySearch.toLowerCase())
    );
  }

  filteredStates(): StateDto[] {
    return this.states.filter(s =>
      s.name.toLowerCase().includes(this.stateSearch.toLowerCase())
    );
  }

  // ─── Language helpers ─────────────────────────────────────────────────────────

  toggleLanguage(language: string): void {
    const index = this.selectedLanguages.indexOf(language);
    if (index > -1) {
      this.selectedLanguages.splice(index, 1);
    } else {
      this.selectedLanguages.push(language);
    }
    this.form.get('languagesKnown')?.setValue(this.selectedLanguages);
  }

  removeLanguage(language: string): void {
    this.selectedLanguages = this.selectedLanguages.filter(l => l !== language);
    this.form.get('languagesKnown')?.setValue(this.selectedLanguages);
  }

  filteredLanguages(): LanguageDto[] {
    return this.languages.filter(l =>
      l.name.toLowerCase().includes(this.languageSearch.toLowerCase())
    );
  }

  // ─── Summary helpers ──────────────────────────────────────────────────────────

  get countryDisplay(): string {
    return (this.form.value.country as string) || '—';
  }

  get stateDisplay(): string {
    return (this.form.value.state as string) || '—';
  }
}