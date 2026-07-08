import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { environment } from '../../../environment/environment';
import { FormsModule } from '@angular/forms';
import { AgreementService } from '../../../services/agreement.service';
import { forkJoin } from 'rxjs';

export interface AgreementTemplate {
  id: number;
  name: string;
  category?: string;
  description?: string;
  active: boolean;
  currentVersionId?: number;
}

@Component({
  selector: 'app-create-agreement',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './create.html',
  styleUrl: './create.css',
})
export class CreateAgreement implements OnInit {
  templates: AgreementTemplate[] = [];
  categories: any[] = [];
  isLoading = true;
  creatingTemplateId: number | null = null;
  errorMessage = '';
  apiUrl = environment.apiUrl;

  private cdr = inject(ChangeDetectorRef);
  private agreementService = inject(AgreementService);
  categoryFilter: string | null = null;

  constructor(private http: HttpClient, private router: Router, private route: ActivatedRoute) {}

  ngOnInit() {
    this.categoryFilter = this.route.snapshot.queryParams['category'] || null;
    this.loadCategories();
    this.loadTemplates();
  }

  loadCategories() {
    forkJoin({
      all: this.agreementService.getAgreementCategory(),
      accessible: this.agreementService.getMyAccessibleCategoryIds()
    }).subscribe({
      next: (result) => {
        const accessibleSet = new Set(result.accessible);
        this.categories = result.all.filter((c: any) => c.active && accessibleSet.has(c.id));
        this.cdr.detectChanges(); // ← added
      },
      error: () => { this.cdr.detectChanges(); }
    });
  }

  onCategoryChange() {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { category: this.categoryFilter || null },
      queryParamsHandling: 'merge',
    });
    this.loadTemplates();
  }

  loadTemplates() {
    this.isLoading = true;
    this.errorMessage = '';

    let url = `${this.apiUrl}/agreements/templates/available`;
    if (this.categoryFilter) {
      url += `?category=${encodeURIComponent(this.categoryFilter)}`;
    }

    this.http.get<AgreementTemplate[]>(url).subscribe({
      next: data => {
        this.templates = data.filter(t => t.active);
        this.isLoading = false;
        this.cdr.detectChanges(); // ← was already here, now isLoading=true first so it actually matters
      },
      error: err => {
        this.errorMessage = err?.error?.message || err?.error?.error || 'Unable to load templates.';
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  createDocument(template: AgreementTemplate) {
    if (!template.currentVersionId) {
      this.errorMessage = 'Upload a DOCX file for this template before creating a document.';
      return;
    }
    this.creatingTemplateId = template.id;
    this.errorMessage = '';
    this.http.post<any>(`${this.apiUrl}/agreements`, { templateVersionId: template.currentVersionId }).subscribe({
      next: agreement => {
        this.creatingTemplateId = null;
        this.router.navigate(['/agreements/fill', agreement.id]);
      },
      error: err => {
        this.creatingTemplateId = null;
        this.errorMessage = err?.error?.message || err?.error?.error || 'Unable to create document.';
        this.cdr.detectChanges();
      }
    });
  }

  usableTemplates() { return this.templates.filter(t => t.currentVersionId); }
  setupTemplates() { return this.templates.filter(t => !t.currentVersionId); }
}
