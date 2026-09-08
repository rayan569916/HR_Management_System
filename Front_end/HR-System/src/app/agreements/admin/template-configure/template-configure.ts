import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { environment } from '../../../environment/environment';
import { AgreementService } from '../../../services/agreement.service';
import { ServiceRequestService } from '../../../services/service-request.service';
import { toSignal } from '@angular/core/rxjs-interop';

export type ConfigureTab = 'basic' | 'document' | 'fields' | 'sections' | 'workflow' | 'access';

@Component({
  selector: 'app-template-configure',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DragDropModule],
  templateUrl: './template-configure.html',
  styleUrl: './template-configure.css',
})
export class TemplateConfigure implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private agreementService = inject(AgreementService);
  private requestService = inject(ServiceRequestService);

  apiUrl = environment.apiUrl;
  templateId = 0;
  isLoading = true;
  isSaving = false;
  loadError = '';
  saveMessage: { type: 'success' | 'error'; text: string } | null = null;
  activeTab: ConfigureTab = 'basic';

  template: any = null;
  fields: any[] = [];
  sections: any[] = [];
  workflow: any = null;
  workflows: any[] = [];
  lookupGroups: any[] = [];
  categories: any[] = [];
  users: any[] = [];
  accessList: any[] = [];

  basicForm = { name: '', category: '', description: '', active: true };
  uploadMessage: { type: 'success' | 'error'; text: string } | null = null;
  isUploading = false;

  showFieldDrawer = false;
  editingField: any = null;
  fieldMenuId: number | null = null;
  fieldForm: any = this.emptyFieldForm();

  showSectionDrawer = false;
  editingSection: any = null;
  sectionForm: any = this.emptySectionForm();

  showStageDrawer = false;
  editingStageIndex: number | null = null;
  stageForm: any = this.emptyStageForm();
  selectedWorkflowId: number | null = null;

  showAccessDrawer = false;
  selectedUserId: number | null = null;
  accessError: string | null = null;

  inputTypes = ['TEXT', 'NUMBER', 'DATE', 'EMAIL', 'BOOLEAN', 'LOOKUP', 'CURRENCY', 'FILE_UPLOAD', 'SIGNATURE_PAD'];
  permissions = [
    { value: '', label: 'None (inherit)' },
    { value: 'AGREEMENT_EDIT_USER_SECTION', label: 'HR / User section' },
    { value: 'AGREEMENT_EDIT_ADMIN_SECTION', label: 'Admin section' },
    { value: 'AGREEMENT_EDIT_CEO_SECTION', label: 'CEO / Manager' },
  ];

  tabs: { id: ConfigureTab; label: string; step: string }[] = [
    { id: 'basic', label: 'Basic', step: '1' },
    { id: 'document', label: 'Document', step: '2' },
    { id: 'sections', label: 'Sections', step: '3' },
    { id: 'fields', label: 'Fields', step: '4' },
    { id: 'workflow', label: 'Workflow', step: '5' },
    { id: 'access', label: 'Access', step: '6' },
  ];

  categoryOptions = toSignal(this.agreementService.getAgreementCategory(), { initialValue: [] as any[] });

  ngOnInit() {
    this.templateId = Number(this.route.snapshot.paramMap.get('id'));
    const tab = this.route.snapshot.queryParamMap.get('tab') as ConfigureTab | null;
    if (tab && this.tabs.some(t => t.id === tab)) {
      this.activeTab = tab;
    }
    this.loadConfiguration();
  }

  get categoryRecord(): any {
    const name = this.template?.category;
    return (this.categories || []).find((c: any) => c.name === name) || null;
  }

  get categoryAccess(): any[] {
    const cat = this.categoryRecord;
    if (!cat) return [];
    return this.accessList.filter(a => a.categoryId === cat.id);
  }

  get isLookup(): boolean {
    return this.fieldForm.inputType === 'LOOKUP';
  }

  get sortedStages(): any[] {
    return [...(this.workflow?.stages || [])].sort((a, b) => (a.stageOrder || 0) - (b.stageOrder || 0));
  }

  get publishBlockers(): string[] {
    const blockers: string[] = [];
    if (!this.basicForm.name?.trim()) blockers.push('Template name is required');
    if (!this.basicForm.category) blockers.push('Category is required');
    if (!this.template?.currentVersionId) blockers.push('Upload a DOCX document');
    if (!this.fields.length) blockers.push('Add at least one field');
    if (!this.sections.length) blockers.push('Add at least one section');
    if (!this.workflow?.id || !this.sortedStages.length) blockers.push('Configure a workflow with at least one stage');
    if (!this.categoryAccess.length) blockers.push('Grant at least one user category access');
    return blockers;
  }

  get canPublish(): boolean {
    return this.publishBlockers.length === 0;
  }

  get completionPercent(): number {
    const checks = [
      !!this.basicForm.name && !!this.basicForm.category,
      !!this.template?.currentVersionId,
      this.fields.length > 0,
      this.sections.length > 0,
      !!(this.workflow?.id && this.sortedStages.length),
      this.categoryAccess.length > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }

  tabStatus(tab: ConfigureTab): 'done' | 'warn' | 'todo' {
    switch (tab) {
      case 'basic':
        return this.basicForm.name && this.basicForm.category ? 'done' : 'todo';
      case 'document':
        return this.template?.currentVersionId ? 'done' : 'warn';
      case 'fields':
        return this.fields.length ? 'done' : 'todo';
      case 'sections':
        return this.sections.length ? 'done' : 'todo';
      case 'workflow':
        return this.workflow?.id && this.sortedStages.length ? 'done' : 'warn';
      case 'access':
        return this.categoryAccess.length ? 'done' : 'warn';
    }
  }

  fieldCountForSection(section: any): number {
    return this.fields.filter(f => (f.sectionIds || []).includes(section.id) || (f.sectionIds || []).map(Number).includes(Number(section.id))).length;
  }

  sectionNameForField(field: any): string {
    return field.sectionNames?.length ? field.sectionNames.join(', ') : 'Unassigned';
  }

  inputTypeBadgeClass(inputType: string): string {
    const map: Record<string, string> = {
      TEXT: 'bg-blue-50 text-blue-700',
      NUMBER: 'bg-green-50 text-green-700',
      DATE: 'bg-orange-50 text-orange-700',
      EMAIL: 'bg-yellow-50 text-yellow-700',
      BOOLEAN: 'bg-purple-50 text-purple-700',
      LOOKUP: 'bg-pink-50 text-pink-700',
      CURRENCY: 'bg-teal-50 text-teal-700',
      FILE_UPLOAD: 'bg-cyan-50 text-cyan-700',
      SIGNATURE_PAD: 'bg-amber-50 text-amber-700',
    };
    return map[inputType] || 'bg-gray-50 text-gray-700';
  }

  loadConfiguration() {
    this.isLoading = true;
    this.loadError = '';

    const fallback$ = forkJoin({
      template: this.http.get<any>(`${this.apiUrl}/admin/agreements/templates/${this.templateId}`),
      fields: this.http.get<any[]>(`${this.apiUrl}/admin/agreements/templates/${this.templateId}/placeholders`).pipe(catchError(() => of([]))),
      sections: this.http.get<any[]>(`${this.apiUrl}/admin/agreements/templates/${this.templateId}/sections`).pipe(catchError(() => of([]))),
      workflows: this.http.get<any[]>(`${this.apiUrl}/admin/agreements/workflows`).pipe(catchError(() => of([]))),
      lookups: this.http.get<any[]>(`${this.apiUrl}/admin/agreements/lookups`).pipe(catchError(() => of([]))),
      categories: this.agreementService.getAgreementCategory().pipe(catchError(() => of([]))),
      users: this.requestService.getAllUsers().pipe(catchError(() => of([]))),
      access: this.agreementService.getAllCategoryAccess().pipe(catchError(() => of([]))),
    }).pipe(
      switchMap(data => {
        const workflowId = data.template?.workflowId;
        if (!workflowId) return of({ ...data, workflow: null });
        return this.http.get<any>(`${this.apiUrl}/admin/agreements/workflows/${workflowId}`).pipe(
          catchError(() => of(null)),
          map(workflow => ({ ...data, workflow }))
        );
      })
    );

    this.http.get<any>(`${this.apiUrl}/admin/agreements/templates/${this.templateId}/configuration`).pipe(
      catchError(() => of(null)),
      switchMap(config => {
        if (config?.template) {
          return forkJoin({
            template: of(config.template),
            fields: of(config.fields || []),
            sections: of(config.sections || []),
            workflows: this.http.get<any[]>(`${this.apiUrl}/admin/agreements/workflows`).pipe(catchError(() => of([]))),
            lookups: this.http.get<any[]>(`${this.apiUrl}/admin/agreements/lookups`).pipe(catchError(() => of([]))),
            categories: this.agreementService.getAgreementCategory().pipe(catchError(() => of([]))),
            users: this.requestService.getAllUsers().pipe(catchError(() => of([]))),
            access: this.agreementService.getAllCategoryAccess().pipe(catchError(() => of([]))),
            workflow: of(config.workflow || null),
          });
        }
        return fallback$;
      })
    ).subscribe({
      next: data => {
        this.applyLoadedData(data);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loadError = 'Unable to load this template.';
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private applyLoadedData(data: any) {
    this.template = data.template;
    this.fields = [...(data.fields || [])].sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    this.sections = [...(data.sections || [])].sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
    this.workflows = data.workflows || [];
    this.lookupGroups = data.lookups || [];
    this.categories = data.categories || [];
    this.users = data.users || [];
    this.accessList = data.access || [];
    this.workflow = data.workflow || this.workflows.find((w: any) => w.id === data.template?.workflowId) || null;
    this.selectedWorkflowId = this.workflow?.id ?? null;
    this.basicForm = {
      name: this.template?.name || '',
      category: this.template?.category || '',
      description: this.template?.description || '',
      active: this.template?.active ?? true,
    };
  }

  setTab(tab: ConfigureTab) {
    this.activeTab = tab;
    this.fieldMenuId = null;
    this.saveMessage = null;
  }

  flash(type: 'success' | 'error', text: string) {
    this.saveMessage = { type, text };
    this.cdr.detectChanges();
  }

  saveDraft(publish = false) {
    if (publish && !this.canPublish) {
      this.flash('error', this.publishBlockers[0]);
      return;
    }
    this.isSaving = true;
    const body = {
      ...this.basicForm,
      active: publish ? true : this.basicForm.active,
      workflowId: this.workflow?.id ?? this.selectedWorkflowId,
    };
    this.http.put<any>(`${this.apiUrl}/admin/agreements/templates/${this.templateId}`, body).subscribe({
      next: template => {
        this.template = { ...this.template, ...template };
        this.basicForm.active = this.template.active;
        this.isSaving = false;
        this.flash('success', publish ? 'Template published.' : 'Draft saved.');
        this.cdr.detectChanges();
      },
      error: err => {
        this.isSaving = false;
        this.flash('error', err?.error?.message || 'Save failed.');
        this.cdr.detectChanges();
      }
    });
  }

  publish() {
    this.saveDraft(true);
  }

  uploadDocx(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.docx')) {
      this.uploadMessage = { type: 'error', text: 'Only .docx files are supported.' };
      input.value = '';
      return;
    }
    const body = new FormData();
    body.append('file', file);
    this.isUploading = true;
    this.uploadMessage = { type: 'success', text: 'Uploading...' };
    this.http.post<any>(`${this.apiUrl}/admin/agreements/templates/${this.templateId}/docx`, body).subscribe({
      next: response => {
        this.isUploading = false;
        this.uploadMessage = { type: 'success', text: response?.message || 'Document uploaded.' };
        input.value = '';
        this.loadConfiguration();
      },
      error: err => {
        this.isUploading = false;
        this.uploadMessage = { type: 'error', text: err?.error?.message || err?.error?.error || 'Upload failed.' };
        input.value = '';
        this.cdr.detectChanges();
      }
    });
  }

  downloadDocx() {
    this.http.get(`${this.apiUrl}/admin/agreements/templates/${this.templateId}/docx`, { responseType: 'blob' }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${this.template?.name || 'agreement-template'}.docx`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: () => {
        this.uploadMessage = { type: 'error', text: 'Download failed.' };
        this.cdr.detectChanges();
      }
    });
  }

  emptyFieldForm() {
    return {
      name: '',
      displayName: '',
      description: '',
      dataType: 'TEXT',
      inputType: 'TEXT',
      lookupGroupCode: '',
      required: true,
      permissionRequired: '',
      sectionIds: [] as number[],
      templateId: this.templateId,
      displayOrder: 0,
      active: true,
    };
  }

  onInputTypeChange() {
    const map: Record<string, string> = {
      TEXT: 'TEXT', NUMBER: 'NUMBER', DATE: 'DATE', EMAIL: 'EMAIL', BOOLEAN: 'BOOLEAN',
      LOOKUP: 'TEXT', CURRENCY: 'CURRENCY', FILE_UPLOAD: 'IMAGE', SIGNATURE_PAD: 'SIGNATURE',
    };
    this.fieldForm.dataType = map[this.fieldForm.inputType] || 'TEXT';
    if (this.fieldForm.inputType !== 'LOOKUP') this.fieldForm.lookupGroupCode = '';
  }

  openFieldDrawer(field?: any) {
    this.editingField = field || null;
    this.fieldMenuId = null;
    this.fieldForm = field
      ? {
          ...field,
          sectionIds: (field.sectionIds || []).map((id: any) => Number(id)),
          templateId: this.templateId,
        }
      : { ...this.emptyFieldForm(), displayOrder: this.fields.length + 1, templateId: this.templateId };
    this.showFieldDrawer = true;
  }

  closeFieldDrawer() {
    this.showFieldDrawer = false;
    this.editingField = null;
  }

  saveField() {
    if (!this.fieldForm.name?.trim() || !this.fieldForm.displayName?.trim()) {
      this.flash('error', 'Field name and display name are required.');
      return;
    }
    if (this.isLookup && !this.fieldForm.lookupGroupCode) {
      this.flash('error', 'Select a lookup group for lookup fields.');
      return;
    }
    const payload = { ...this.fieldForm, templateId: this.templateId };
    const req = this.editingField
      ? this.http.put(`${this.apiUrl}/admin/agreements/placeholders/${this.editingField.id}`, payload)
      : this.http.post(`${this.apiUrl}/admin/agreements/placeholders`, payload);
    req.subscribe({
      next: () => {
        this.closeFieldDrawer();
        this.loadConfiguration();
      },
      error: err => this.flash('error', err?.error?.message || 'Could not save field.'),
    });
  }

  deleteField(field: any) {
    if (!confirm(`Remove field "${field.displayName || field.name}"?`)) return;
    this.http.delete(`${this.apiUrl}/admin/agreements/placeholders/${field.id}/deactivate`).subscribe({
      next: () => this.loadConfiguration(),
      error: err => this.flash('error', err?.error?.message || 'Could not remove field.'),
    });
  }

  dropField(event: CdkDragDrop<any[]>) {
    moveItemInArray(this.fields, event.previousIndex, event.currentIndex);
    this.persistFieldOrder();
  }

  persistFieldOrder() {
    const updates = this.fields.map((field, index) =>
      this.http.put(`${this.apiUrl}/admin/agreements/placeholders/${field.id}`, {
        ...field,
        displayOrder: index + 1,
        templateId: this.templateId,
        sectionIds: field.sectionIds || [],
      })
    );
    if (!updates.length) return;
    forkJoin(updates).subscribe({
      next: () => this.loadConfiguration(),
      error: () => this.flash('error', 'Could not reorder fields.'),
    });
  }

  emptySectionForm() {
    return { name: '', description: '', displayOrder: 0, permissionRequired: '', visible: true, editable: true, templateId: this.templateId };
  }

  openSectionDrawer(section?: any) {
    this.editingSection = section || null;
    this.sectionForm = section
      ? { ...section, templateId: this.templateId }
      : { ...this.emptySectionForm(), displayOrder: this.sections.length + 1 };
    this.showSectionDrawer = true;
  }

  closeSectionDrawer() {
    this.showSectionDrawer = false;
    this.editingSection = null;
  }

  saveSection() {
    if (!this.sectionForm.name?.trim()) {
      this.flash('error', 'Section name is required.');
      return;
    }
    const payload = { ...this.sectionForm, templateId: this.templateId };
    const req = this.editingSection
      ? this.http.put(`${this.apiUrl}/admin/agreements/sections/${this.editingSection.id}`, payload)
      : this.http.post(`${this.apiUrl}/admin/agreements/sections`, payload);
    req.subscribe({
      next: () => {
        this.closeSectionDrawer();
        this.loadConfiguration();
      },
      error: err => this.flash('error', err?.error?.message || 'Could not save section. Names must be unique within this template.'),
    });
  }

  deleteSection(section: any) {
    if (!confirm(`Delete section "${section.name}"?`)) return;
    this.http.delete(`${this.apiUrl}/admin/agreements/sections/${section.id}`).subscribe({
      next: () => this.loadConfiguration(),
      error: err => this.flash('error', err?.error?.message || 'Could not delete section.'),
    });
  }

  dropSection(event: CdkDragDrop<any[]>) {
    moveItemInArray(this.sections, event.previousIndex, event.currentIndex);
    const updates = this.sections.map((section, index) =>
      this.http.put(`${this.apiUrl}/admin/agreements/sections/${section.id}`, {
        ...section,
        displayOrder: index + 1,
        templateId: this.templateId,
      })
    );
    forkJoin(updates).subscribe({
      next: () => this.loadConfiguration(),
      error: () => this.flash('error', 'Could not reorder sections.'),
    });
  }

  emptyStageForm() {
    return { name: '', permissionRequired: 'AGREEMENT_EDIT_ADMIN_SECTION', canApprove: true, canReject: true, canReturn: false };
  }

  attachWorkflow() {
    if (!this.selectedWorkflowId) {
      this.createWorkflowForTemplate();
      return;
    }
    const selected = this.workflows.find(w => w.id === Number(this.selectedWorkflowId));
    this.workflow = selected || this.workflow;
    this.saveDraft();
    this.loadConfiguration();
  }

  createWorkflowForTemplate() {
    const body = {
      name: `${this.basicForm.name || this.template?.name || 'Template'} Workflow`,
      description: `Approval flow for ${this.basicForm.name || 'this template'}`,
      active: true,
      stages: [
        { name: 'HR Review', stageOrder: 1, permissionRequired: 'AGREEMENT_EDIT_ADMIN_SECTION', canApprove: true, canReject: false, canReturn: true },
        { name: 'Manager Approval', stageOrder: 2, permissionRequired: 'AGREEMENT_EDIT_CEO_SECTION', canApprove: true, canReject: true, canReturn: false },
      ],
    };
    this.http.post<any>(`${this.apiUrl}/admin/agreements/workflows`, body).subscribe({
      next: created => {
        this.workflow = created;
        this.selectedWorkflowId = created.id;
        this.saveDraft();
        this.loadConfiguration();
      },
      error: err => this.flash('error', err?.error?.message || 'Could not create workflow.'),
    });
  }

  openStageDrawer(stage?: any, index?: number) {
    this.editingStageIndex = index ?? null;
    this.stageForm = stage ? { ...stage } : this.emptyStageForm();
    this.showStageDrawer = true;
  }

  closeStageDrawer() {
    this.showStageDrawer = false;
    this.editingStageIndex = null;
  }

  saveStage() {
    if (!this.stageForm.name?.trim()) {
      this.flash('error', 'Stage name is required.');
      return;
    }
    const stages = [...this.sortedStages];
    if (this.editingStageIndex != null) {
      stages[this.editingStageIndex] = { ...stages[this.editingStageIndex], ...this.stageForm };
    } else {
      stages.push({ ...this.stageForm, stageOrder: stages.length + 1 });
    }
    this.persistWorkflow(stages);
  }

  removeStage(index: number) {
    const stages = this.sortedStages.filter((_, i) => i !== index);
    this.persistWorkflow(stages);
  }

  persistWorkflow(stages: any[]) {
    const normalized = stages.map((s, i) => ({
      name: s.name,
      stageOrder: i + 1,
      permissionRequired: s.permissionRequired,
      canApprove: !!s.canApprove,
      canReject: !!s.canReject,
      canReturn: !!s.canReturn,
    }));
    const body = {
      name: this.workflow?.name || `${this.basicForm.name} Workflow`,
      description: this.workflow?.description || '',
      active: true,
      stages: normalized,
    };
    const req = this.workflow?.id
      ? this.http.put<any>(`${this.apiUrl}/admin/agreements/workflows/${this.workflow.id}`, body)
      : this.http.post<any>(`${this.apiUrl}/admin/agreements/workflows`, body);
    req.subscribe({
      next: saved => {
        this.workflow = saved;
        this.selectedWorkflowId = saved.id;
        this.closeStageDrawer();
        this.saveDraft();
        this.cdr.detectChanges();
      },
      error: err => this.flash('error', err?.error?.message || 'Could not save workflow.'),
    });
  }

  grantAccess() {
    const cat = this.categoryRecord;
    if (!this.selectedUserId || !cat) {
      this.accessError = 'Select a user. The template must also have a category.';
      return;
    }
    const already = this.categoryAccess.some(a => a.userId === this.selectedUserId);
    if (already) {
      this.accessError = 'This user already has access.';
      return;
    }
    this.agreementService.grantCategoryAccess(this.selectedUserId, cat.id).subscribe({
      next: () => {
        this.selectedUserId = null;
        this.accessError = null;
        this.agreementService.getAllCategoryAccess().subscribe(list => {
          this.accessList = list;
          this.cdr.detectChanges();
        });
      },
      error: err => {
        this.accessError = err?.error?.message || 'Failed to grant access.';
        this.cdr.detectChanges();
      }
    });
  }

  revokeAccess(access: any) {
    if (!confirm(`Remove ${access.userName}'s access?`)) return;
    this.agreementService.revokeCategoryAccess(access.categoryId, access.userId).subscribe({
      next: () => {
        this.agreementService.getAllCategoryAccess().subscribe(list => {
          this.accessList = list;
          this.cdr.detectChanges();
        });
      }
    });
  }

  backToTemplates() {
    this.router.navigate(['/agreements/admin/templates']);
  }

  deleteTemplate() {
    if (!confirm(`Permanently delete "${this.template?.name}"? This cannot be undone.`)) return;
    this.isSaving = true;
    this.http.delete(`${this.apiUrl}/admin/agreements/templates/${this.templateId}`).subscribe({
      next: () => this.backToTemplates(),
      error: err => {
        this.isSaving = false;
        this.flash('error', err?.error?.message || err?.error?.error || 'Could not delete template.');
        this.cdr.detectChanges();
      }
    });
  }
}
