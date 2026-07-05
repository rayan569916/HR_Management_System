import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { GlassCardComponent } from '../../shared/components/glass-card/glass-card.component';
import { AgreementService } from '../../services/agreement.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, GlassCardComponent],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private agreementService = inject(AgreementService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  categories: any[] = [];
  accessibleCategoryIds: Set<number> = new Set();
  isLoading = true;

  ngOnInit() {
    forkJoin({
      categories: this.agreementService.getAgreementCategory(),
      accessibleIds: this.agreementService.getMyAccessibleCategoryIds()
    }).subscribe({
      next: (result) => {
        this.categories = result.categories.filter((c: any) => c.active);
        this.accessibleCategoryIds = new Set(result.accessibleIds);
        this.isLoading = false;
        this.cdr.detectChanges(); // ← already existed; isLoading=true before call now matters
      },
      error: (err) => {
        console.error('Error loading dashboard data:', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  navigateToCreate(category: any) {
    if (this.accessibleCategoryIds.has(category.id)) {
      this.router.navigate(['/agreements/create'], { queryParams: { category: category.name } });
    }
  }
}
