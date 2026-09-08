import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environment/environment';

@Component({
  selector: 'app-sections',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './sections.html',
  styleUrl: './sections.css',
})
export class Sections implements OnInit {
  sections: any[] = [];
  filtered: any[] = [];
  search = '';
  isLoading = true;
  showModal = false;
  editingSection: any = null;
  templates: any[] = [];
  form = { name: '', description: '', displayOrder: 0, permissionRequired: '', visible: true, editable: true, templateId: null as number | null };
  apiUrl = environment.apiUrl;
  filterTemplateId: any = null;
  private cdr = inject(ChangeDetectorRef);
  private route = inject(ActivatedRoute);

  constructor(private http: HttpClient) {}

  ngOnInit() { 
    this.loadTemplates();
    this.route.queryParams.subscribe(params => {
      if (params['templateId']) {
        this.filterTemplateId = Number(params['templateId']);
      } else {
        this.filterTemplateId = null;
      }
      this.loadSections(); 
    });
  }

  loadTemplates() {
    this.http.get<any[]>(`${this.apiUrl}/admin/agreements/templates`).subscribe({
      next: data => { this.templates = data; this.cdr.detectChanges(); },
      error: () => {}
    });
  }

  onTemplateFilterChange() {
    this.loadSections();
  }

  loadSections() {
    this.isLoading = true;
    const url = this.filterTemplateId
      ? `${this.apiUrl}/admin/agreements/templates/${this.filterTemplateId}/sections`
      : `${this.apiUrl}/admin/agreements/sections`;
    this.http.get<any[]>(url).subscribe({
      next: data => { this.sections = data; this.applyFilter(); this.isLoading = false; 
        this.cdr.detectChanges();
      },
      error: () => {
        this.sections = [
          { id: 1, name: 'Employee Information', displayOrder: 1, permissionRequired: null, visible: true, editable: true },
          { id: 2, name: 'Compensation Details', displayOrder: 2, permissionRequired: 'AGREEMENT_EDIT_ADMIN_SECTION', visible: true, editable: false },
        ];
        this.applyFilter(); this.isLoading = false;
      }
    });
  }

  applyFilter() {
    const q = this.search.toLowerCase();
    this.filtered = this.sections.filter(s => s.name?.toLowerCase().includes(q));
  }

  openModal(section?: any) {
    this.editingSection = section || null;
    this.form = section
      ? { ...section, templateId: section.templateId ?? this.filterTemplateId }
      : { name: '', description: '', displayOrder: 0, permissionRequired: '', visible: true, editable: true, templateId: this.filterTemplateId };
    this.showModal = true;
  }

  closeModal() { this.showModal = false; }

  save() {
    const payload = { ...this.form, templateId: this.form.templateId ?? this.filterTemplateId };
    const req = this.editingSection
      ? this.http.put(`${this.apiUrl}/admin/agreements/sections/${this.editingSection.id}`, payload)
      : this.http.post(`${this.apiUrl}/admin/agreements/sections`, payload);
    req.subscribe({ next: () => { this.closeModal(); this.loadSections(); }, error: err => console.error(err) });
  }

  delete(section: any) {
    if (!confirm(`Delete section "${section.name}"?`)) return;
    this.http.delete(`${this.apiUrl}/admin/agreements/sections/${section.id}`)
      .subscribe({ next: () => this.loadSections(), error: err => console.error(err) });
  }
}
