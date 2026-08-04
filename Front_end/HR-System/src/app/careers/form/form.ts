import { ChangeDetectorRef, Component, ElementRef, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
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
import {
  FilesetResolver,
  FaceLandmarker
} from '@mediapipe/tasks-vision';
import { Router } from '@angular/router';
import { DatePicker } from '../../shared/components/date.picker/date.picker';

/** Validates that a form control's value is a non-empty array. */
function arrayNotEmpty(control: import('@angular/forms').AbstractControl) {
  const val = control.value;
  return Array.isArray(val) && val.length > 0 ? null : { required: true };
}

type QuestionType =
  | 'text' | 'email' | 'tel' | 'date' | 'number'
  | 'country' | 'state' | 'positions' | 'languages'
  | 'car' | 'file-iqama' | 'file-cv' | 'photo' | 'gender';

interface Question {
  key: string;
  type: QuestionType;
  label: string;
  sub?: string;
  placeholder?: string;
  section: string;
}

export type ModalType =
  | 'success'
  | 'error'
  | 'loading'
  | 'warning';

@Component({
  selector: 'app-form',
  imports: [CommonModule, ReactiveFormsModule, FormsModule, DatePicker],
  templateUrl: './form.html',
  styleUrl: './form.css',
})
export class Form implements OnInit, OnDestroy {


  @ViewChild('video')
  video!: ElementRef<HTMLVideoElement>;
  private cdr = inject(ChangeDetectorRef);
  private faceLandmarker!: FaceLandmarker;
  fb = inject(FormBuilder);
  careersService = inject(CareersService);
  router = inject(Router);

  showModal = false;
  modalType: ModalType = 'success';
  modalTitle = '';
  modalMessage = '';

  // Liveness challenge state
  faceLandmarkerReady = false;
  livenessStatus = 'Initializing...';
  livenessStep = 1; // 1: Turn left, 2: Blink twice, 3: Smile
  blinkCount = 0;
  faceCentered = false;
  goodLighting = false;
  lookingForward = false;
  oneFace = false;
  autoCaptureCountdown = -1;
  private animationFrameId: number | null = null;
  private lastBlinkState = false;

  // ─── Wizard state ────────────────────────────────────────────────────────────
  currentIndex = 0;
  showingSummary = false;
  isSubmitting = false;
  submitSuccess = false;
  submitError = '';
  toastMessage = '';
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  // input types that map 1:1 to the native HTML <input type="..."> attribute
  basicTypes: QuestionType[] = ['text', 'email', 'tel', 'date', 'number'];

  // Wizard screens. Indices MUST match *ngSwitchCase numbers in the HTML.
  questions: Question[] = [
    // 0
    { key: 'fullName', type: 'text', label: 'What\u2019s your full name and email address?', sub: 'Email is optional, but must be valid if provided.', section: 'Personal information' },
    // 1
    { key: 'phone1', type: 'tel', label: 'What are your phone numbers?', sub: 'Select which one should be used for WhatsApp.', section: 'Personal information' },
    // 2
    { key: 'currentLocation', type: 'text', label: 'Where are you currently located?', placeholder: 'Jeddah, Saudi Arabia', section: 'Personal information' },
    // 3
    { key: 'country', type: 'country', label: 'What\u2019s your nationality?', section: 'Personal information' },
    // 4
    { key: 'state', type: 'state', label: 'Which state or province?', section: 'Personal information' },
    // 5
    { key: 'realDob', type: 'date', label: 'What are your real and legal dates of birth?', section: 'Personal information' },
    // 6
    { key: 'salaryExpectation', type: 'number', label: 'Salary expectation and last salary', section: 'Career details' },
    // 7
    { key: 'yearsExperienceSaudi', type: 'number', label: 'Years of experience in Saudi Arabia?', section: 'Career details' },
    // 8
    { key: 'positionsInterestedIn', type: 'positions', label: 'Which positions are you interested in?', section: 'Career details' },
    // 9
    { key: 'languagesKnown', type: 'languages', label: 'Which languages do you know?', section: 'Career details' },
    // 10
    { key: 'carAvailable', type: 'car', label: 'Do you have your own vehicle?', sub: 'Helps us understand transportation availability.', section: 'Career details' },
    // 11
    { key: 'cv', type: 'file-cv', label: 'Upload your CV', sub: 'Optional, but recommended.', section: 'Career details' },
    // 12
    { key: 'iqamaPhoto', type: 'file-iqama', label: 'Upload your Resident ID (Front Side) Photo', section: 'Career details' },
    // 13
    { key: 'photo', type: 'photo', label: 'Add a profile photo', sub: 'Optional \u2014 helps us put a face to your name.', section: 'Personal information' },
    // 14
    { key: 'gender', type: 'gender', label: 'Gender', sub: 'Select your gender.', section: 'Personal information' }
  ];

  // ─── Reactive form ───────────────────────────────────────────────────────────
  form = this.fb.group({
    fullName: ['', Validators.required],
    email: ['', Validators.email],
    phone1: ['', [Validators.required, Validators.pattern(/^\+?[0-9]{7,15}$/)]],
    phone2: [''],
    whatsapp: ['', Validators.required],
    currentLocation: ['', Validators.required],
    country: ['', Validators.required],
    state: [''],
    realDob: ['', Validators.required],
    legalDob: ['', Validators.required],
    carAvailable: ['no', Validators.required],
    carType: [''],
    salaryExpectation: ['', Validators.required],
    positionsInterestedIn: new FormControl<string[]>([], { validators: arrayNotEmpty, nonNullable: true }),
    yearsExperienceSaudi: ['', Validators.required],
    lastSalarySar: ['', Validators.required],
    languagesKnown: new FormControl<string[]>([], { validators: arrayNotEmpty, nonNullable: true }),
    iqamaPhoto: [null as File | null],
    cv: [null as File | null],
    gender: ['', Validators.required],
  });

  // ─── Photo / file state ──────────────────────────────────────────────────────
  photoFile: File | null = null;
  photoPreview: string | null = null;
  iqamaPhotoFile: File | null = null;
  iqamaPhotoName = '';
  iqamaPhotoPreview: string | ArrayBuffer | null = null;
  cvName = '';
  cvFile: File | null = null;
  cvwarning = true;
  humanVerImg: File | null = null;
  humanVerImgPreview: string | ArrayBuffer | null = null;
  humanVerificationOpen = false;
  humanVerificationError = '';
  cvPreviewUrl: string | null = null;

  // ─── Dropdown / search state ─────────────────────────────────────────────────
  countries: CountryDto[] = [];
  states: StateDto[] = [];
  languages: LanguageDto[] = [];
  positions: string[] = [];

  selectedPositions: string[] = [];
  selectedLanguages: string[] = [];
  positionSearch = '';
  languageSearch = '';
  countrySearch = '';
  stateSearch: string | undefined;
  whatsappSource: 'phone1' | 'phone2' | '' = '';
  toastType: 'error' | 'success' | 'info' = 'error';

  // Loading flags
  loadingCountries = false;
  loadingStates = false;
  loadingLanguages = false;
  loadingPositions = false;


  cameraOpened = false;
  stream: MediaStream | null = null;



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

    this.form.get('phone1')!.valueChanges.subscribe(() => this.syncWhatsappNumber());
    this.form.get('phone2')!.valueChanges.subscribe(() => this.syncWhatsappNumber());
  }

  ngOnDestroy(): void {
    this.stopCamera();
    document.body.classList.remove('overflow-hidden');
  }

  // ─── API loaders ─────────────────────────────────────────────────────────────

  loadCountries(): void {
    this.loadingCountries = true;
    this.careersService.getCountries().subscribe({
      next: data => { this.countries = data; this.loadingCountries = false; },
      error: () => { this.loadingCountries = false; }
    });
  }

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

  get carClass(): string {
    return this.styles['green'].bg;
  }

  get carNoClass(): string {
    return this.styles['amber'].bg;
  }

  private readonly footerVariants = [
    'purple',
    'blue',
    'green',
    'amber',
    'pink',
  ] as const;

  get footerBgClass(): string {
    const index = this.showingSummary
      ? 2 // green on submit page
      : this.currentIndex % this.footerVariants.length;

    return this.styles[this.footerVariants[index]].bg;
  }

  get footerGlowClass(): string {
    const index = this.showingSummary
      ? 2
      : this.currentIndex % this.footerVariants.length;

    return this.styles[this.footerVariants[index]].glow;
  }

  tabGlowClass(tabId: string): string {
    const color = tabId === 'lookup' ? 'green' : tabId === 'approval' ? 'blue' : 'purple';
    const s = this.styles[color];
    return `bg-gradient-to-br ${s.bg} ${s.glow}`;
  }

  scrollTo(elementId: string): void {
    const element = document.getElementById(elementId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  loadStates(countryId: number): void {
    this.loadingStates = true;
    this.careersService.getStates(countryId).subscribe({
      next: data => {
        this.states = data;
        this.loadingStates = false;
        this.cdr.detectChanges();
      },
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

  async initMediaPipe(): Promise<void> {
    if (this.faceLandmarkerReady) return;
    try {
      this.livenessStatus = 'Loading AI models...';
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
      );

      this.faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task`,
          delegate: "GPU"
        },
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
        numFaces: 1,
        runningMode: "VIDEO"
      });
      this.faceLandmarkerReady = true;
      this.livenessStatus = 'Center your face';
    } catch (e: any) {
      console.error('Failed to init MediaPipe:', e);
      this.humanVerificationError = 'Failed to load face verification AI. Please refresh.';
    }
  }
  async openHumanVerification(): Promise<void> {
    document.body.classList.add('overflow-hidden');
    this.humanVerificationOpen = true;
    this.humanVerificationError = '';
    this.scrollTo('submitButton');
    // Force Angular to render the *ngIf block so the #video element exists
    this.cdr.detectChanges();
    // Wait one tick for the DOM to fully settle, then start the camera
    setTimeout(() => void this.openCamera(), 100);
  }

  async openCamera(): Promise<void> {
    try {
      this.stopCamera();

      // Init MediaPipe
      await this.initMediaPipe();

      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' }
      });

      // Fallback if ViewChild isn't ready
      const videoEl = this.video?.nativeElement || document.querySelector('video');
      if (videoEl) {
        videoEl.srcObject = this.stream;
        // Wait for video to be ready before enabling capture
        videoEl.onloadedmetadata = () => {
          this.cameraOpened = true;
          this.livenessStep = 1;
          this.autoCaptureCountdown = -1;
          this.detectFace();
          this.cdr.detectChanges();
        };
      } else {
        throw new Error('Video element not found');
      }
    } catch (e: any) {
      console.error('Camera error:', e);
      this.cameraOpened = false;
      this.humanVerificationError = e.message || 'Camera access failed. Please allow camera permission and try again.';
      this.cdr.detectChanges();
    }
  }

  detectFace(): void {
    if (!this.cameraOpened || !this.faceLandmarkerReady || !this.video?.nativeElement) return;
    const video = this.video.nativeElement;

    if (video.currentTime > 0) {
      const result = this.faceLandmarker.detectForVideo(video, performance.now());

      this.oneFace = result.faceLandmarks.length === 1;

      if (result.faceLandmarks.length === 0) {
        this.livenessStatus = 'No face detected';
        this.faceCentered = false;
      } else if (result.faceLandmarks.length > 1) {
        this.livenessStatus = 'Only one person allowed';
        this.faceCentered = false;
      } else {
        const landmarks = result.faceLandmarks[0];
        const xs = landmarks.map(p => p.x);
        const ys = landmarks.map(p => p.y);
        const width = Math.max(...xs) - Math.min(...xs);

        const nose = landmarks[1];
        this.faceCentered = Math.abs(nose.x - 0.5) <= 0.12 && Math.abs(nose.y - 0.5) <= 0.12;
        const faceLargeEnough = width >= 0.25;

        if (!faceLargeEnough) {
          this.livenessStatus = 'Move closer';
        } else if (!this.faceCentered) {
          this.livenessStatus = 'Center your face';
        } else {
          // Liveness challenges
          const blendshapes = result.faceBlendshapes[0]?.categories || [];
          const getBlend = (name: string) => blendshapes.find(b => b.categoryName === name)?.score || 0;

          const lookLeft = getBlend('eyeLookOutLeft') > 0.4 || getBlend('eyeLookInRight') > 0.4;
          const lookForward = !lookLeft && getBlend('eyeLookUpLeft') < 0.2 && getBlend('eyeLookDownLeft') < 0.2;
          this.lookingForward = lookForward;

          const blinkLeft = getBlend('eyeBlinkLeft');
          const blinkRight = getBlend('eyeBlinkRight');
          const isBlinking = blinkLeft > 0.5 && blinkRight > 0.5;

          if (isBlinking && !this.lastBlinkState) {
            this.blinkCount++;
          }
          this.lastBlinkState = isBlinking;

          const smile = Math.max(getBlend('mouthSmileLeft'), getBlend('mouthSmileRight'));
          const isSmiling = smile > 0.5;

          // Challenge State Machine
          if (this.livenessStep === 1) {
            this.livenessStatus = 'Turn your head left';
            if (lookLeft) {
              this.livenessStep = 2;
              this.blinkCount = 0;
            }
          } else if (this.livenessStep === 2) {
            this.livenessStatus = 'Blink twice';
            if (this.blinkCount >= 2) {
              this.livenessStep = 3;
            }
          } else if (this.livenessStep === 3) {
            this.livenessStatus = 'Smile';
            if (isSmiling) {
              this.livenessStep = 4;
              this.livenessStatus = 'Verified! Hold still...';
              this.startAutoCapture();
            }
          } else {
            if (this.autoCaptureCountdown > 0) {
              this.livenessStatus = `Capturing in ${this.autoCaptureCountdown}`;
            } else {
              this.livenessStatus = 'Capturing...';
            }
          }
        }
      }
      this.cdr.detectChanges();
    }

    if (this.cameraOpened) {
      this.animationFrameId = requestAnimationFrame(() => this.detectFace());
    }
  }

  startAutoCapture(): void {
    if (this.autoCaptureCountdown > 0) return;
    this.autoCaptureCountdown = 3;

    const tick = setInterval(() => {
      this.autoCaptureCountdown--;
      this.cdr.detectChanges();
      if (this.autoCaptureCountdown <= 0) {
        clearInterval(tick);
        if (this.cameraOpened) {
          this.capturePhoto();
        }
      }
    }, 1000);
  }

  capturePhoto(): void {
    const videoEl = this.video?.nativeElement || document.querySelector('video');
    if (!videoEl || !this.cameraOpened) {
      this.humanVerificationError = 'Open the camera before capturing your selfie.';
      this.cdr.detectChanges();
      return;
    }

    const width = videoEl.videoWidth || 720;
    const height = videoEl.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      this.humanVerificationError = 'Unable to capture selfie. Please try again.';
      return;
    }

    ctx.drawImage(videoEl, 0, 0, width, height);
    canvas.toBlob(blob => {
      if (!blob) {
        this.humanVerificationError = 'Unable to capture selfie. Please try again.';
        return;
      }

      this.humanVerImg = new File([blob], `human-verification-${Date.now()}.jpg`, {
        type: 'image/jpeg',
      });
      this.humanVerImgPreview = URL.createObjectURL(blob);
      this.humanVerificationError = '';
      this.stopCamera();
      this.humanVerificationOpen = false;
      this.showToast('Human verification completed.', 'success');
      this.cdr.detectChanges();
    }, 'image/jpeg', 0.92);
  }

  retakeHumanVerification(): void {
    if (typeof this.humanVerImgPreview === 'string') {
      URL.revokeObjectURL(this.humanVerImgPreview);
    }
    this.humanVerImg = null;
    this.humanVerImgPreview = null;
    void this.openHumanVerification();
  }

  closeHumanVerification(): void {
    document.body.classList.remove('overflow-hidden');
    this.humanVerificationOpen = false;
    this.stopCamera();
  }

  private stopCamera(): void {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.cameraOpened = false;
    if (this.video?.nativeElement) {
      this.video.nativeElement.srcObject = null;
    }
  }

  onPhoneInput(event: Event, controlName: string): void {
    const input = event.target as HTMLInputElement;

    let value = input.value;

    // Keep only digits and +
    value = value.replace(/[^\d+]/g, '');

    // Only allow + at the beginning
    value = value.replace(/(?!^)\+/g, '');

    // Limit to one +
    if (value.startsWith('+')) {
      value = '+' + value.substring(1).replace(/\+/g, '');
    } else {
      value = value.replace(/\+/g, '');
    }

    input.value = value;
    this.form.get(controlName)?.setValue(value, { emitEvent: false });
  }

  // ─── File handlers ───────────────────────────────────────────────────────────

  onPhotoSelected(event: any): void {
    const file: File = event.target.files[0];
    if (!file) return;

    if (file.type.startsWith('image/')) {
      this.convertToWebPFile(file, 400).then(webpFile => {
        if (webpFile.size > 2 * 1024 * 1024) {
          this.showToast('Photo is too large or format not supported. Max 2MB.', 'error');
          return;
        }
        this.photoFile = webpFile;
        const reader = new FileReader();
        reader.onload = () => { this.photoPreview = reader.result as string; };
        reader.readAsDataURL(webpFile);
        this.cdr.detectChanges();
      });
    } else {
      if (file.size > 2 * 1024 * 1024) {
        this.showToast('Photo is too large. Max 2MB.', 'error');
        return;
      }
      this.photoFile = file;
      const reader = new FileReader();
      reader.onload = () => { this.photoPreview = reader.result as string; };
      reader.readAsDataURL(file);
      this.cdr.detectChanges();
    }
    this.cdr.detectChanges();

  }

  onCvSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        this.showToast('CV file size exceeds 5MB. Please upload a smaller file.', 'error');
        input.value = '';
        return;
      }
    }
    this.cvFile = file;
    this.cvName = file?.name ?? '';
    this.form.patchValue({ cv: file });
    if (file) {
      this.cvPreviewUrl = URL.createObjectURL(file);
    }
    this.cdr.detectChanges();
  }
  removeCv(): void {
    if (this.cvPreviewUrl) {
      URL.revokeObjectURL(this.cvPreviewUrl);
    }

    this.cvPreviewUrl = null;
    this.cvName = '';
    this.cvFile = null;
  }
  openCvPreview(): void {
    if (!this.cvPreviewUrl) return;

    window.open(this.cvPreviewUrl, '_blank', 'noopener,noreferrer');
  }

  onIqamaPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const file = input.files[0];

    const processFile = (processedFile: File) => {
      if (processedFile.size > 2 * 1024 * 1024) {
        this.showToast('Iqama photo is too large or format not supported. Max 2MB.', 'error');
        return;
      }
      this.iqamaPhotoFile = processedFile;
      this.iqamaPhotoName = processedFile.name;
      this.form.patchValue({ iqamaPhoto: processedFile });
      this.form.get('iqamaPhoto')?.markAsDirty();
      this.form.get('iqamaPhoto')?.updateValueAndValidity();
      const reader = new FileReader();
      reader.onload = () => { this.iqamaPhotoPreview = reader.result; };
      reader.readAsDataURL(processedFile);
          this.cdr.detectChanges();
    };

    if (file.type.startsWith('image/')) {
      this.convertToWebPFile(file, 800).then(webpFile => processFile(webpFile));
    } else {
      processFile(file);
    }
    this.cdr.detectChanges();

  }

  private convertToWebPFile(file: File, maxWidth: number): Promise<File> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d')!;

          let scale = 1;
          if (img.width > maxWidth) {
            scale = maxWidth / img.width;
          }

          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          canvas.toBlob((blob) => {
            if (blob) {
              const newFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".webp", { type: 'image/webp' });
              resolve(newFile);
            } else {
              resolve(file); // fallback to original file if blob fails
            }
          }, 'image/webp', 0.8);
        };
        img.onerror = () => resolve(file); // fallback
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(file); // fallback
      reader.readAsDataURL(file);
    });
  }

  removeIqamaPhoto(): void {
    this.iqamaPhotoFile = null;
    this.iqamaPhotoName = '';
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
    if (q.key === 'fullName') return ['fullName', 'email'];
    if (q.key === 'phone1') return ['phone1', 'phone2', 'whatsapp'];
    if (q.key === 'realDob') return ['realDob', 'legalDob'];
    if (q.key === 'salaryExpectation') return ['salaryExpectation', 'lastSalarySar'];
    if (q.type === 'car') {
      return this.form.get('carAvailable')?.value === 'yes'
        ? ['carAvailable']
        : ['carAvailable'];
    }

    return [q.key];
  }
  // { key: 'photo', type: 'photo', label: 'Add a profile photo', sub: 'Optional \u2014 helps us put a face to your name.', section: 'Personal information' },

  nextQuestion(): void {
    const controls = this.controlsFor(this.currentQuestion);
    let allValid = true;

    if (this.currentQuestion.key === 'photo' && !this.photoFile) {
      allValid = false;
    }
    else if (this.currentQuestion.key === 'cv' && !this.cvFile && this.cvwarning) {
      allValid = false;
      this.cvwarning = false;
      this.showToast(`CV not uploaded. It's optional, but helps us get to know you better.`, 'info');
      return;
    }
    else {
      controls.forEach(name => {
        const control = this.form.get(name);
        control?.updateValueAndValidity();
        if (control && control.invalid) {
          control.markAsTouched();
          allValid = false;
        }
      });
    }

    if (!allValid) {
      this.showToast('Please answer this question to continue.', 'error');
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

  selectWhatsappNumber(source: 'phone1' | 'phone2'): void {
    this.whatsappSource = source;
    this.syncWhatsappNumber();
    this.form.get('whatsapp')?.markAsDirty();
  }

  private syncWhatsappNumber(): void {
    if (!this.whatsappSource) return;
    const value = this.form.get(this.whatsappSource)?.value ?? '';
    this.form.get('whatsapp')?.setValue(value, { emitEvent: false });
    this.form.get('whatsapp')?.updateValueAndValidity({ emitEvent: false });
  }

  private showToast(message: string, type: 'error' | 'success' | 'info'): void {
    this.toastMessage = message;
    this.toastType = type;
 
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastMessage = '';
      this.toastTimer = null;
    }, 3000);
  }

  // ─── Form submission ─────────────────────────────────────────────────────────

  submitForm(): void {
    if (this.isSubmitting) return;

    if (!this.photoFile) {
      this.submitError = 'Please upload a profile photo before submitting.';
      this.showToast('Please upload a profile photo before submitting.', 'error');
      return;
    }

    if (!this.humanVerImg) {
      this.submitError = 'Please complete human verification before submitting.';
      this.showToast('Please complete human verification before submitting.', 'error');
      return;
    }

    this.isSubmitting = true;
    this.submitError = '';

    const v = this.form.value;

    const data = {
      fullName: v.fullName,
      email: v.email,
      phone1: v.phone1,
      phone2: v.phone2,
      whatsapp: v.whatsapp,
      currentLocation: v.currentLocation,
      country: v.country,
      state: v.state,
      realDob: v.realDob,
      legalDob: v.legalDob,
      salaryExpectation: v.salaryExpectation ? Number(v.salaryExpectation) : null,
      lastSalarySar: v.lastSalarySar ? Number(v.lastSalarySar) : null,
      yearsExperienceSaudi: v.yearsExperienceSaudi ? Number(v.yearsExperienceSaudi) : null,
      carAvailable: v.carAvailable,
      carType: v.carType,
      gender: v.gender,
      positionsInterestedIn: this.selectedPositions,
      languagesKnown: this.selectedLanguages,
    };

    const formData = new FormData();
    formData.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }));

    if (this.photoFile) formData.append('photo', this.photoFile, this.photoFile.name);
    if (this.iqamaPhotoFile) formData.append('iqamaPhoto', this.iqamaPhotoFile, this.iqamaPhotoFile.name);
    if (this.cvFile) formData.append('cv', this.cvFile, this.cvFile.name);
    if (this.humanVerImg) formData.append('humanVerImg', this.humanVerImg, this.humanVerImg.name);

    this.openModal(
      'loading',
      'Submitting Application',
      'Please wait while we submit your application...'
    );

    this.careersService.submitApplication(formData).subscribe({
      next: _res => {
        this.isSubmitting = false;
        this.openModal(
          'success',
          'Application Submitted',
          'Your application has been submitted successfully.'
        );
      },
      error: err => {
        this.isSubmitting = false;
        this.submitError = err?.error?.message ?? 'Submission failed. Please try again.';
        this.openModal('error', 'Submission Failed', this.submitError);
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
    const search = (this.stateSearch || '').toLowerCase();

    return this.states.filter(state =>
      state.name.toLowerCase().includes(search)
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

  openModal(
    type: ModalType,
    title: string,
    message: string
  ) {
    this.modalType = type;
    this.modalTitle = title;
    this.modalMessage = message;
    this.showModal = true;
    this.cdr.detectChanges();
  }

  closeModal() {
    this.showModal = false;
    this.cdr.detectChanges();
  }


  goHome() {
    this.router.navigate(['/landing']);
  }

  retrySubmission() {
    this.isSubmitting = false;
    this.showModal = false;
  }
}
