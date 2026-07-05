import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { AgreementService } from '../../services/agreement.service';

@Component({
  selector: 'app-agreement.category',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './agreement.category.html',
  styleUrl: './agreement.category.css',
})
export class AgreementCategory implements OnInit {
  categoryForm: FormGroup;
  isSaving = false;
  isLoading = true;
  categories: any[] = [];
  selectedCategoryId: number | null = null;
  private agreementService = inject(AgreementService);
  private cdr = inject(ChangeDetectorRef); // ← was missing entirely

  constructor(private fb: FormBuilder) {
    this.categoryForm = this.fb.group({
      name: ['', Validators.required],
      code: ['', Validators.required],
      description: [''],
      displayOrder: [1],
      active: [true]
    });
  }

  ngOnInit() { this.loadCategories(); }

  loadCategories() {
    this.isLoading = true;
    this.agreementService.getAgreementCategory().subscribe({
      next: (data) => {
        this.categories = data;
        this.isLoading = false;
        this.cdr.detectChanges(); // ← now INSIDE the callback
      },
      error: (err) => {
        console.error(err);
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  save() {
    if (this.categoryForm.invalid) {
      this.categoryForm.markAllAsTouched();
      return;
    }
    this.isSaving = true;
    if (this.selectedCategoryId) {
      this.agreementService.updateCategory(this.selectedCategoryId, this.categoryForm.value).subscribe({
        next: () => { this.isSaving = false; this.reset(); this.loadCategories(); },
        error: (err) => { console.error(err); this.isSaving = false; this.cdr.detectChanges(); }
      });
    } else {
      this.agreementService.createCategory(this.categoryForm.value).subscribe({
        next: () => { this.isSaving = false; this.reset(); this.loadCategories(); },
        error: (err) => { console.error(err); this.isSaving = false; this.cdr.detectChanges(); }
      });
    }
  }

  reset() {
    this.selectedCategoryId = null;
    this.categoryForm.reset({ displayOrder: 1, active: true });
  }

  editCategory(category: any) {
    this.selectedCategoryId = category.id;
    this.categoryForm.patchValue({
      name: category.name, code: category.code,
      description: category.description,
      displayOrder: category.displayOrder, active: category.active
    });
  }

  deleteCategory(id: number) {
    if (confirm('Are you sure you want to delete this category?')) {
      this.agreementService.deleteCategory(id).subscribe({
        next: () => this.loadCategories(),
        error: (err) => console.error(err)
      });
    }
  }

  toggleActive(category: any) {
    const action = category.active
      ? this.agreementService.deactivateCategory(category.id)
      : this.agreementService.activateCategory(category.id);
    action.subscribe({
      next: () => this.loadCategories(),
      error: (err) => console.error(err)
    });
  }
}
