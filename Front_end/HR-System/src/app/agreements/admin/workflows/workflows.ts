import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environment/environment';

@Component({
  selector: 'app-workflows',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './workflows.html',
  styleUrl: './workflows.css',
})
export class Workflows implements OnInit {
  workflows: any[] = [];
  filtered: any[] = [];
  search = '';
  isLoading = true;
  showModal = false;
  editingWorkflow: any = null;
  form: any = { name: '', description: '', active: true, stages: [] };
  apiUrl = environment.apiUrl;
  cdr = inject(ChangeDetectorRef);

  constructor(private http: HttpClient) {}

  ngOnInit() { this.loadWorkflows(); }

  loadWorkflows() {
    this.isLoading = true;
    this.http.get<any[]>(`${this.apiUrl}/admin/agreements/workflows`).subscribe({
      next: data => { this.workflows = data; this.applyFilter(); this.isLoading = false; 
        this.cdr.detectChanges();
      },
      error: () => {
        this.workflows = [
          { id: 1, name: 'Standard Employee Approval', active: true, stages: [{ name: 'HR Review', stageOrder: 1 }, { name: 'CEO Approval', stageOrder: 2 }] },
          { id: 2, name: 'Fast Track Agreement', active: true, stages: [{ name: 'Manager Sign-off', stageOrder: 1 }] },
        ];
        this.applyFilter(); this.isLoading = false;
      }
    });
  }

  applyFilter() {
    const q = this.search.toLowerCase();
    this.filtered = this.workflows.filter(w => w.name?.toLowerCase().includes(q));
  }

  openModal(workflow?: any) {
    this.editingWorkflow = workflow || null;
    this.form = workflow
      ? { name: workflow.name, description: workflow.description, active: workflow.active, stages: workflow.stages ? [...workflow.stages] : [] }
      : { name: '', description: '', active: true, stages: [] };
    this.showModal = true;
  }

  addStage() {
    this.form.stages.push({ name: '', stageOrder: this.form.stages.length + 1, permissionRequired: '', canApprove: true, canReject: true, canReturn: false });
  }

  removeStage(i: number) { this.form.stages.splice(i, 1); }

  closeModal() { this.showModal = false; }

  save() {
    const req = this.editingWorkflow
      ? this.http.put(`${this.apiUrl}/admin/agreements/workflows/${this.editingWorkflow.id}`, this.form)
      : this.http.post(`${this.apiUrl}/admin/agreements/workflows`, this.form);
    req.subscribe({ next: () => { this.closeModal(); this.loadWorkflows(); }, error: err => console.error(err) });
  }
}
