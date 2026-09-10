import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environment/environment';
import { forkJoin, Observable } from 'rxjs';

interface Placeholder {
  id: number;
  name: string;
  displayName: string;
  dataType: string;
  /** TEXT | NUMBER | DATE | EMAIL | BOOLEAN | LOOKUP | CURRENCY */
  inputType: string;
  lookupGroupCode?: string;
  required: boolean;
  permissionRequired: string;
  value?: string;
  canEdit: boolean;
}

interface Section {
  id: number;
  name: string;
  description: string;
  permissionRequired: string;
  canEdit: boolean;
  placeholders: Placeholder[];
}

interface AgreementInstance {
  id: number;
  templateName: string;
  status: string;
  currentStage?: string;
  currentPermission?: string;
  canSubmit: boolean;
  canApprove: boolean;
  canDownload: boolean;
  primaryActionLabel?: string;
  sections: Section[];
}

@Component({
  selector: 'app-agreement-fill',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './fill.html'
})
export class AgreementFillComponent implements OnInit {

  agreementId!: number;
  instance: AgreementInstance | null = null;
  formGroup!: FormGroup;
  isLoading = false;
  isSubmitting = false;
  savingSectionIds = new Set<number>();
  dirtySectionIds = new Set<number>();
  errorMessage = '';
  successMessage = '';
  apiUrl = environment.apiUrl;

  /** Cache of lookup values keyed by lookupGroupCode */
  lookupCache: Record<string, { value: string; label: string }[]> = {};
  signatureDrawing = false;
  private cdr = inject(ChangeDetectorRef);

  // --- New draft discard state ---
  alreadyDiscarded = false;
  showDiscardDialog = false;
  isDiscarding = false;
  isNavigatingProgrammatically = false;


  private discardDialogResolve: ((value: boolean) => void) | null = null;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private fb: FormBuilder,
    private http: HttpClient
  ) {
    this.formGroup = this.fb.group({});
  }

  ngOnInit(): void {
    window.addEventListener('beforeunload', this.onBeforeUnload);
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.agreementId = +id;
        this.loadAgreement();
      }
    });
  }
  ngOnDestroy(): void {
    window.removeEventListener('beforeunload', this.onBeforeUnload);
  }
  private onBeforeUnload = (event: BeforeUnloadEvent) => {

    if (
      this.instance?.status === 'DRAFT' &&
      !this.alreadyDiscarded &&
      !this.isNavigatingProgrammatically &&
      !this.isSubmitting
    ) {
  
      event.preventDefault();
      event.returnValue = '';
    }
  
  };
  hasUnsavedChanges(): boolean {
    return this.dirtySectionIds.size > 0;
  }
  // Called by CanDeactivate guard — shows dialog, returns a Promise resolved by user choice:
  showDraftDiscardDialog(): Promise<boolean> {
    this.showDiscardDialog = true;
    this.cdr.detectChanges();
    return new Promise<boolean>(resolve => {
      this.discardDialogResolve = resolve;
    });
  }
  onSaveDraft(): void {
    this.showDiscardDialog = false;
    this.discardDialogResolve?.(true);
    this.discardDialogResolve = null;
  }
  // User chose "Discard":
  onDiscardDraft(): void {
    this.isDiscarding = true;
    this.http.delete(`${this.apiUrl}/agreements/${this.agreementId}/discard`).subscribe({
      next: () => {
        this.isDiscarding = false;
        this.alreadyDiscarded = true;
        this.showDiscardDialog = false;
        this.discardDialogResolve?.(true);
        this.discardDialogResolve = null;
      },
      error: (err) => {
        this.isDiscarding = false;
        this.showDiscardDialog = false;
        this.discardDialogResolve?.(true); // navigate away even if delete fails
        this.discardDialogResolve = null;
        console.error('Discard failed', err);
      }
    });
  }
  // User chose "Stay on Page":
  onStayOnPage(): void {
    this.showDiscardDialog = false;
    this.discardDialogResolve?.(false);
    this.discardDialogResolve = null;
  }
  // Back button click handler:
  onBackClicked(): void {
    if (this.instance?.status === 'DRAFT' && !this.alreadyDiscarded) {
      this.showDraftDiscardDialog().then(canLeave => {
        if (canLeave) this.router.navigate(['/agreements']);
      });
    } else {
      this.router.navigate(['/agreements']);
    }
  }

  loadAgreement(): void {
    this.isLoading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.http.get<AgreementInstance>(`${this.apiUrl}/agreements/${this.agreementId}`).subscribe({
      next: data => {
        this.instance = data;
        this.loadRequiredLookups(data);
        this.buildForm();
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        this.errorMessage = err?.error?.message || err?.error?.error || 'Unable to load agreement.';
        this.isLoading = false;
      }
    });
  }

  /** Preload all lookup groups referenced by LOOKUP-type placeholders */
  loadRequiredLookups(instance: AgreementInstance): void {
    const codes = new Set<string>();
    instance.sections.forEach(s =>
      s.placeholders.forEach(p => {
        if (p.inputType === 'LOOKUP' && p.lookupGroupCode && !this.lookupCache[p.lookupGroupCode]) {
          codes.add(p.lookupGroupCode);
        }
      })
    );
    codes.forEach(code => {
      this.http.get<{ value: string; label: string }[]>(
        `${this.apiUrl}/agreements/lookups/by-code/${code}`
      ).subscribe({
        next: vals => { this.lookupCache[code] = vals; },
        error: () => { this.lookupCache[code] = []; }
      });
    });
  }

  getLookupValues(code?: string): { value: string; label: string }[] {
    if (!code) return [];
    return this.lookupCache[code] || [];
  }

  buildForm(): void {
    const group: any = {};

    if (this.instance) {
      this.instance.sections.forEach(section => {

        section.placeholders.forEach(ph => {

          const control = new FormControl(
            {
              value: ph.value || '',
              disabled: !ph.canEdit || !section.canEdit
            }
          );

          if (ph.required) {
            control.addValidators(Validators.required);
          }

          group[ph.name] = control;
        });

      });
    }

    this.formGroup = this.fb.group(group);

    this.setupSectionDirtyTracking();
  }

  private setupSectionDirtyTracking(): void {
    if (!this.instance) return;

    this.instance.sections.forEach(section => {

      section.placeholders.forEach(ph => {

        const control = this.formGroup.get(ph.name);

        if (!control) return;

        control.valueChanges.subscribe(() => {
          this.dirtySectionIds.add(section.id);
        });

      });

    });
  }

  private saveAllSections(): Observable<any[]> {

    if (!this.instance) {
      return new Observable(observer => {
        observer.next([]);
        observer.complete();
      });
    }

    const requests: Observable<any>[] = [];

    this.instance.sections.forEach(section => {

      if (!section.canEdit) return;

      const payload: Record<string, any> = {};

      section.placeholders.forEach(ph => {
        payload[ph.name] = this.formGroup.get(ph.name)?.value;
      });

      requests.push(
        this.http.put(
          `${this.apiUrl}/agreements/${this.agreementId}/sections/${section.id}`,
          payload
        )
      );

    });

    if (requests.length === 0) {
      return new Observable(observer => {
        observer.next([]);
        observer.complete();
      });
    }

    return forkJoin(requests);
  }

  saveSection(section: Section): void {

    if (!section.canEdit) return;

    const payload: Record<string, any> = {};

    section.placeholders.forEach(ph => {
      payload[ph.name] = this.formGroup.get(ph.name)?.value;
    });

    // Validate only this section
    let sectionInvalid = false;

    section.placeholders.forEach(ph => {

      const control = this.formGroup.get(ph.name);

      if (control?.invalid) {
        control.markAsTouched();
        sectionInvalid = true;
      }

    });

    if (sectionInvalid) {
      this.errorMessage = `Please fill out all required fields in ${section.name}.`;
      return;
    }

    this.savingSectionIds.add(section.id);
    this.errorMessage = '';
    this.successMessage = '';

    this.http.put(
      `${this.apiUrl}/agreements/${this.agreementId}/sections/${section.id}`,
      payload
    ).subscribe({

      next: () => {

        this.savingSectionIds.delete(section.id);

        // This section is now persisted.
        this.dirtySectionIds.delete(section.id);

        this.successMessage = `${section.name} saved.`;

        /*
         * IMPORTANT:
         * Do NOT call loadAgreement() here.
         *
         * Rebuilding the FormGroup would destroy unsaved values
         * from other sections.
         */

      },

      error: err => {

        this.savingSectionIds.delete(section.id);

        this.errorMessage =
          err?.error?.message ||
          err?.error?.error ||
          `Unable to save ${section.name}.`;

      }

    });
  }

  runPrimaryAction(): void {
    if (!this.instance) return;
    if (this.instance.canDownload) { this.downloadAgreement(); return; }
    if (this.instance.canApprove) { this.approveAgreement(); return; }
    if (this.instance.canSubmit) { this.submitAgreement(); }
  }

  submitAgreement(): void {

    if (!this.instance) return;

    // Prevent double clicking
    if (this.isSubmitting) return;

    // Validate the entire agreement
    if (this.formGroup.invalid) {

      this.errorMessage = 'Please fill out all required fields.';

      this.formGroup.markAllAsTouched();

      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    /*
     * First persist ALL editable sections.
     * This means the user does not need to manually
     * click "Save Section" before Submit.
     */
    this.saveAllSections().subscribe({

      next: () => {

        // All form data is now persisted.

        this.dirtySectionIds.clear();

        /*
         * Tell CanDeactivate that the next navigation
         * is intentional.
         */
        this.isNavigatingProgrammatically = true;

        this.http.put(
          `${this.apiUrl}/agreements/${this.agreementId}/submit`,
          {}
        ).subscribe({

          next: () => {

            this.isSubmitting = false;

            this.router.navigate(['/agreements/list']);

          },

          error: err => {

            this.isSubmitting = false;
            this.isNavigatingProgrammatically = false;

            this.errorMessage =
              err?.error?.message ||
              err?.error?.error ||
              'Unable to submit agreement.';

          }

        });

      },

      error: err => {

        this.isSubmitting = false;

        this.errorMessage =
          err?.error?.message ||
          err?.error?.error ||
          'Unable to save agreement data before submitting.';

      }

    });
  }

  approveAgreement(): void {

    if (!this.instance) return;
  
    if (this.isSubmitting) return;
  
    if (this.formGroup.invalid) {
  
      this.errorMessage = 'Please fill out all required fields.';
  
      this.formGroup.markAllAsTouched();
  
      return;
    }
  
    this.isSubmitting = true;
    this.errorMessage = '';
    this.successMessage = '';
  
    // Save everything first
    this.saveAllSections().subscribe({
  
      next: () => {
  
        this.dirtySectionIds.clear();
  
        this.isNavigatingProgrammatically = true;
  
        this.http.put(
          `${this.apiUrl}/agreements/${this.agreementId}/approve`,
          {}
        ).subscribe({
  
          next: () => {
  
            this.isSubmitting = false;
  
            this.loadAgreement();
  
          },
  
          error: err => {
  
            this.isSubmitting = false;
            this.isNavigatingProgrammatically = false;
  
            this.errorMessage =
              err?.error?.message ||
              err?.error?.error ||
              'Unable to approve agreement.';
  
          }
  
        });
  
      },
  
      error: err => {
  
        this.isSubmitting = false;
  
        this.errorMessage =
          err?.error?.message ||
          err?.error?.error ||
          'Unable to save agreement data before approving.';
  
      }
  
    });
  }

  downloadAgreement(): void {
    this.errorMessage = '';
    this.http.get(`${this.apiUrl}/agreements/${this.agreementId}/download`, { responseType: 'blob' }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${this.instance?.templateName || 'agreement'}-${this.agreementId}.docx`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: err => { this.errorMessage = err?.error?.message || err?.error?.error || 'Unable to download agreement.'; }
    });
  }

  downloadAgreementPdf(): void {
    this.errorMessage = '';
    this.http.get(`${this.apiUrl}/agreements/${this.agreementId}/pdf`, { responseType: 'blob' }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${this.instance?.templateName || 'agreement'}-${this.agreementId}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: err => { this.errorMessage = err?.error?.message || err?.error?.error || 'Unable to download agreement.'; }
    });
  }

  isSavingSection(sectionId: number) { return this.savingSectionIds.has(sectionId); }

  hasPrimaryAction() {
    return !!this.instance && (this.instance.canSubmit || this.instance.canApprove || this.instance.canDownload);
  }

  isInputType(ph: Placeholder, type: string): boolean {
    return (ph.inputType || 'TEXT') === type;
  }

  isTextLike(ph: Placeholder): boolean {
    const it = ph.inputType || 'TEXT';
    return it === 'TEXT' || it === 'CURRENCY';
  }

  isMediaType(ph: Placeholder): boolean {
    const it = ph.inputType || 'TEXT';
    const dt = ph.dataType || 'TEXT';
    return it === 'FILE_UPLOAD' || it === 'SIGNATURE_PAD' || dt === 'IMAGE' || dt === 'SIGNATURE';
  }

  onImageSelected(event: Event, ph: Placeholder): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.errorMessage = 'Please upload an image file.';
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      this.formGroup.get(ph.name)?.setValue(reader.result as string);
      this.formGroup.get(ph.name)?.markAsDirty();
    };
    reader.readAsDataURL(file);
  }

  clearMedia(ph: Placeholder, fileInput?: HTMLInputElement): void {
    this.formGroup.get(ph.name)?.setValue('');
    this.formGroup.get(ph.name)?.markAsDirty();
    if (fileInput) fileInput.value = '';
  }

  startSignature(event: PointerEvent, ph: Placeholder): void {
    if (!ph.canEdit) return;
    this.signatureDrawing = true;
    const canvas = event.target as HTMLCanvasElement;
    canvas.setPointerCapture(event.pointerId);
    this.drawSignature(event, ph);
  }

  drawSignature(event: PointerEvent, ph: Placeholder): void {
    if (!this.signatureDrawing || !ph.canEdit) return;
    const canvas = event.target as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (!context) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;

    context.lineWidth = 3;
    context.lineCap = 'round';
    context.strokeStyle = '#111827';
    context.lineTo(x, y);
    context.stroke();
    context.beginPath();
    context.moveTo(x, y);
  }

  endSignature(event: PointerEvent, ph: Placeholder): void {
    if (!this.signatureDrawing) return;
    this.signatureDrawing = false;
    const canvas = event.target as HTMLCanvasElement;
    canvas.getContext('2d')?.beginPath();
    this.formGroup.get(ph.name)?.setValue(canvas.toDataURL('image/png'));
    this.formGroup.get(ph.name)?.markAsDirty();
  }
}
