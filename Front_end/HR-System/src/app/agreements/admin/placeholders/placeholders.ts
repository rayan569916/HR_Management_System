import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environment/environment';

@Component({
  selector: 'app-placeholders',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './placeholders.html',
  styleUrl: './placeholders.css',
})
export class Placeholders implements OnInit {
  placeholders: any[] = [];
  sections: any[] = [];
  templates: any[] = [];
  lookupGroups: any[] = [];
  filtered: any[] = [];
  search = '';
  filterTemplateId: any = null;
  isLoading = true;
  showModal = false;
  editingPlaceholder: any = null;
  private cdr = inject(ChangeDetectorRef);
  private route = inject(ActivatedRoute);

  form: any = {
    name: '', displayName: '', description: '',
    dataType: 'TEXT', inputType: 'TEXT', lookupGroupCode: '',
    required: false, permissionRequired: '', sectionIds: [],
    templateId: null, displayOrder: 0
  };

  dataTypes = ['TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'EMAIL', 'CURRENCY', 'IMAGE', 'SIGNATURE'];
  inputTypes = ['TEXT', 'NUMBER', 'DATE', 'EMAIL', 'BOOLEAN', 'LOOKUP', 'CURRENCY', 'FILE_UPLOAD', 'SIGNATURE_PAD'];

  apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  ngOnInit() { 
    this.route.queryParams.subscribe(params => {
      if (params['templateId']) {
        this.filterTemplateId = Number(params['templateId']);
      } else {
        this.filterTemplateId = null;
      }
      this.loadAll(); 
    });
  }

  loadAll() {
    this.isLoading = true;

    this.http.get<any[]>(`${this.apiUrl}/admin/agreements/lookups`)
      .subscribe({
        next: data => { this.lookupGroups = data; this.cdr.detectChanges(); },
        error: () => {}
      });

    this.loadSections();

    this.http.get<any[]>(`${this.apiUrl}/admin/agreements/templates`)
      .subscribe({
        next: data => { this.templates = data; this.cdr.detectChanges(); },
        error: () => {}
      });

    this.loadPlaceholders();
  }

  loadPlaceholders() {
    const url = this.filterTemplateId
      ? `${this.apiUrl}/admin/agreements/templates/${this.filterTemplateId}/placeholders`
      : `${this.apiUrl}/admin/agreements/placeholders`;

    this.http.get<any[]>(url).subscribe({
      next: data => {
        this.placeholders = data;
        this.applyFilter();
        this.isLoading = false;
        this.cdr.detectChanges(); // ← now INSIDE the callback, after data is set
      },
      error: () => {
        this.placeholders = [
          { id: 1, name: 'CatagoryIqama', displayName: 'Iqama Category', dataType: 'TEXT', inputType: 'LOOKUP', lookupGroupCode: 'IQAMA_CATEGORY', required: true, sectionNames: ['Employee Info'], templateName: 'Iqama Agreement' },
          { id: 2, name: 'nationality', displayName: 'Nationality', dataType: 'TEXT', inputType: 'LOOKUP', lookupGroupCode: 'NATIONALITY', required: true, sectionNames: ['Employee Info'], templateName: 'Iqama Agreement' },
        ];
        this.applyFilter();
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  onTemplateFilterChange() {
    this.loadSections();
    this.loadPlaceholders();
  }

  loadSections() {
    const url = this.filterTemplateId
      ? `${this.apiUrl}/admin/agreements/templates/${this.filterTemplateId}/sections`
      : `${this.apiUrl}/admin/agreements/sections`;
    this.http.get<any[]>(url).subscribe({
      next: data => { this.sections = data; this.cdr.detectChanges(); },
      error: () => { this.sections = []; }
    });
  }

  applyFilter() {
    const q = this.search.toLowerCase();
    this.filtered = this.placeholders.filter(p =>
      p.name?.toLowerCase().includes(q) ||
      p.displayName?.toLowerCase().includes(q) ||
      p.lookupGroupCode?.toLowerCase().includes(q)
    );
  }

  get isLookup(): boolean { return this.form.inputType === 'LOOKUP'; }
  get isMedia(): boolean { return this.form.inputType === 'FILE_UPLOAD' || this.form.inputType === 'SIGNATURE_PAD'; }

  openModal(ph?: any) {
    this.editingPlaceholder = ph || null;
    this.form = ph ? { ...ph, sectionIds: ph.sectionIds || (ph.section?.id ? [ph.section.id] : []) } : {
      name: '', displayName: '', description: '',
      dataType: 'TEXT', inputType: 'TEXT', lookupGroupCode: '',
      required: false, permissionRequired: '', sectionIds: [],
      templateId: this.filterTemplateId, displayOrder: 0
    };
    this.showModal = true;
  }

  closeModal() { this.showModal = false; }

  save() {
    const req = this.editingPlaceholder
      ? this.http.put(`${this.apiUrl}/admin/agreements/placeholders/${this.editingPlaceholder.id}`, this.form)
      : this.http.post(`${this.apiUrl}/admin/agreements/placeholders`, this.form);
    req.subscribe({
      next: () => { this.closeModal(); this.loadPlaceholders(); },
      error: err => console.error(err)
    });
  }

  inputTypeBadgeClass(inputType: string): string {
    const map: Record<string, string> = {
      TEXT: 'bg-blue-50 text-blue-700 border-blue-100',
      NUMBER: 'bg-green-50 text-green-700 border-green-100',
      DATE: 'bg-orange-50 text-orange-700 border-orange-100',
      EMAIL: 'bg-yellow-50 text-yellow-700 border-yellow-100',
      BOOLEAN: 'bg-purple-50 text-purple-700 border-purple-100',
      LOOKUP: 'bg-pink-50 text-pink-700 border-pink-100',
      CURRENCY: 'bg-teal-50 text-teal-700 border-teal-100',
      FILE_UPLOAD: 'bg-cyan-50 text-cyan-700 border-cyan-100',
      SIGNATURE_PAD: 'bg-amber-50 text-amber-700 border-amber-100',
    };
    return map[inputType] || 'bg-gray-50 text-gray-700 border-gray-100';
  }
}
